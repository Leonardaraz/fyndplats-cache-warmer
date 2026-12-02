// tools/avikon-prov/mock-natet.mjs
//
// Förladdas i det lokala Next-bygget (NODE_OPTIONS=--import) av kor.mjs. Ersätter
// Wix Data, Wix eCom och Resend med en tillståndsfil (AVI_MOCK_STATE) och
// stänger allt annat nät, så att provet av /api/cron/avier aldrig når en riktig
// tjänst eller en riktig kund.
import { readFileSync, writeFileSync } from "node:fs";

const FIL = process.env.AVI_MOCK_STATE;
if (!FIL) throw new Error("AVI_MOCK_STATE saknas");

const las = () => JSON.parse(readFileSync(FIL, "utf8"));
const skriv = (s) => writeFileSync(FIL, JSON.stringify(s, null, 2));
const svar = (status, kropp) => new Response(JSON.stringify(kropp), { status, headers: { "content-type": "application/json" } });
const wixFel = (status, kod, text) => svar(status, { message: `${kod}: ${text}`, details: { applicationError: { code: kod, description: text } } });

function matchar(rad, filter) {
  for (const [falt, villkor] of Object.entries(filter ?? {})) {
    const v = rad[falt];
    if (villkor && typeof villkor === "object" && !Array.isArray(villkor)) {
      for (const [op, x] of Object.entries(villkor)) {
        if (op === "$exists") { if ((falt in rad) !== x) return false; }
        else if (op === "$lt") { if (!(falt in rad) || v === null || !(v < x)) return false; }
        else if (op === "$in") { if (!x.includes(v)) return false; }
        else if (op === "$eq") { if (v !== x) return false; }
        else throw new Error(`mock: okänd operator ${op}`);
      }
    } else if (v !== villkor) return false;
  }
  return true;
}

function kollektion(s, namn) {
  if (namn === "FyndplatsAvier" && s.avierFinns === false) return null;
  s.data[namn] ??= {};
  return s.data[namn];
}

async function wixData(s, url, init) {
  const u = new URL(url);
  const vag = u.pathname.replace(/^\/data\/v2/, "");
  const kropp = init?.body ? JSON.parse(init.body) : {};
  const metod = (init?.method ?? "GET").toUpperCase();
  const namn = kropp.dataCollectionId ?? u.searchParams.get("dataCollectionId");
  const k = kollektion(s, namn);
  if (!k) return wixFel(404, "WDE0025", `The ${namn} collection does not exist.`);

  if (metod === "POST" && vag === "/items/query") {
    const q = kropp.query ?? {};
    let rader = Object.values(k).filter((r) => matchar(r, q.filter));
    for (const so of [...(q.sort ?? [])].reverse()) {
      rader.sort((a, b) => (a[so.fieldName] < b[so.fieldName] ? -1 : a[so.fieldName] > b[so.fieldName] ? 1 : 0) * (so.order === "DESC" ? -1 : 1));
    }
    rader = rader.slice(0, q.cursorPaging?.limit ?? 50);
    return svar(200, { dataItems: rader.map((r) => ({ id: r._id, data: r })) });
  }
  const id = decodeURIComponent(vag.replace(/^\/items\/?/, ""));
  if (metod === "GET") {
    const r = k[id];
    return r ? svar(200, { dataItem: { id, data: r } }) : wixFel(404, "WDE0073", "Item not found");
  }
  if (metod === "POST" && vag === "/items") {
    const d = kropp.dataItem;
    if (k[d.id]) return wixFel(409, "WDE0074", "Item already exists");
    k[d.id] = { ...d.data, _id: d.id, _createdDate: new Date().toISOString() };
    return svar(200, { dataItem: { id: d.id, data: k[d.id] } });
  }
  if (metod === "PATCH") {
    const r = k[id];
    if (!r) return wixFel(404, "WDE0073", "Item not found");
    if (s.fel?.patchHandledAt && kropp.patch.fieldModifications.some((m) => m.fieldPath === "handledAt" && m.action === "SET_FIELD")) {
      s.fel.patchHandledAt--;
      if (s.fel.patchHandledAt <= 0) delete s.fel.patchHandledAt;
      return wixFel(500, "WDE0000", "mock: tillfälligt fel");
    }
    if (kropp.condition && !matchar(r, kropp.condition.filter)) return wixFel(428, "WDE0193", "Condition not met");
    for (const m of kropp.patch.fieldModifications) {
      if (m.action === "SET_FIELD") r[m.fieldPath] = m.setFieldOptions.value;
      else if (m.action === "REMOVE_FIELD") delete r[m.fieldPath];
    }
    return svar(200, { dataItem: { id, data: r } });
  }
  if (metod === "DELETE") {
    if (!k[id]) return wixFel(404, "WDE0073", "Item not found");
    delete k[id];
    return svar(200, {});
  }
  return wixFel(400, "WDE0001", `mock: okänt anrop ${metod} ${vag}`);
}

const verkligFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (url.startsWith("http://localhost") || url.startsWith("http://127.0.0.1")) return verkligFetch(input, init);
  const s = las();
  s.anrop ??= [];
  s.anrop.push(`${(init?.method ?? "GET").toUpperCase()} ${url.replace(/\?.*$/, "")}`);
  let r;
  {
    if (url.startsWith("https://www.wixapis.com/data/v2/")) r = await wixData(s, url, init);
    else if (url.startsWith("https://www.wixapis.com/ecom/v1/orders/")) {
      const id = decodeURIComponent(new URL(url).pathname.split("/").pop());
      const o = s.ordrar?.[id];
      r = o ? svar(200, { order: o }) : svar(404, { message: "order not found" });
    } else if (url.startsWith("https://api.resend.com/emails")) {
      const m = JSON.parse(init.body);
      if (s.fel?.resend && m.to !== "info@fyndplats.com") {
        s.fel.resend--;
        r = svar(422, { name: "validation_error", statusCode: 422, message: "mock: Resend säger nej" });
      } else {
        s.mejl ??= [];
        s.mejl.push({ to: m.to, from: m.from, replyTo: m.reply_to ?? m.replyTo, subject: m.subject, text: m.text, html: m.html });
        r = svar(200, { id: `mock-${s.mejl.length}` });
      }
    } else {
      s.blockerat ??= [];
      s.blockerat.push(url.replace(/\?.*$/, ""));
      skriv(s);
      throw new TypeError(`mock: nätet är stängt (${new URL(url).host})`);
    }
  }
  skriv(s);
  return r;
};
