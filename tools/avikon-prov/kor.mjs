// tools/avikon-prov/kor.mjs
//
// Provet av avikön (/api/cron/avier) mot en låtsad Wix och Resend: inget
// riktigt anrop går ut, och ingen riktig kund kan få ett mejl.
//
//   npx next build
//   node tools/avikon-prov/kor.mjs
//
// Startar det färdiga bygget tre gånger med mock-natet.mjs förladdat:
//   1. skarpt lokalt (AVI_SKARP=1): hela flödet, scenario för scenario
//   2. som förhandsbygge (VERCEL_ENV=preview): kön läses torrt
//   3. som produktion: utan CRON_SECRET stänger rutten, med den släpps cronen in
// Körs från butikens rot. Slutar med "N OK, M FEL" och felkod 1 vid fel.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const MOCK = fileURLToPath(new URL("./mock-natet.mjs", import.meta.url));
const FIL = join(mkdtempSync(join(tmpdir(), "avikon-prov-")), "tillstand.json");
const PORT = Number(process.env.AVI_PROV_PORT || 3313);
const BAS = `http://localhost:${PORT}`;

let ok = 0;
let fel = 0;
const k = (v, t) => {
  if (v) ok++;
  else fel++;
  console.log(`${v ? "OK  " : "FEL "} ${t}`);
};

// ── Servern ────────────────────────────────────────────────────────────────

/** Miljön utan riktiga nycklar: allt nät är låtsat ändå, men inget ska kunna läcka in. */
function miljo(extra) {
  const ut = { ...process.env };
  for (const n of Object.keys(ut)) {
    if (/^(CRON_SECRET|VERCEL_ENV|AVI_SKARP|OPS_ALERT_EMAIL|RESEND_|WIX_|REVIEW_TOKEN)/.test(n)) delete ut[n];
  }
  return {
    ...ut,
    NEXT_TELEMETRY_DISABLED: "1",
    AVI_MOCK_STATE: FIL,
    NODE_OPTIONS: `--import ${MOCK}`,
    WIX_API_KEY: "mock-nyckel",
    WIX_SITE_ID: "mock-sajt",
    RESEND_API_KEY: "mock-resend",
    REVIEW_TOKEN_SECRET: "mock-hemlighet",
    ...extra,
  };
}

async function medServer(namn, extra, fn) {
  writeFileSync(FIL, JSON.stringify({ avierFinns: false, data: {} }));
  const barn = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    env: miljo(extra),
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logg = "";
  barn.stdout.on("data", (d) => (logg += d));
  barn.stderr.on("data", (d) => (logg += d));
  for (let i = 0; i < 150 && !/Ready in/.test(logg); i++) await new Promise((r) => setTimeout(r, 200));
  if (!/Ready in/.test(logg)) {
    barn.kill("SIGTERM");
    throw new Error(`servern (${namn}) startade inte:\n${logg}`);
  }
  console.log(`\n═══ ${namn}`);
  try {
    await fn();
  } finally {
    await new Promise((r) => {
      barn.once("exit", r);
      barn.kill("SIGTERM");
    });
  }
  return logg;
}

// ── Data ───────────────────────────────────────────────────────────────────

const ORDER_ID = "3f9c2a1e-7b4d-4e8a-9c21-5d6f7a8b9c0d";
const order = {
  id: ORDER_ID,
  number: "10001",
  buyerInfo: { email: "kund@exempel.se" },
  billingInfo: { contactDetails: { firstName: "Kim", lastName: "Kund" } },
  lineItems: [{ productName: { original: "Elkamin Nordlys" }, quantity: 1, price: { amount: "999" }, image: { url: "https://static.wixstatic.com/media/x.jpg" } }],
  priceSummary: { subtotal: { amount: "999" }, shipping: { amount: "0" }, total: { amount: "999" } },
};
const sparningRad = (nr, over = {}) => ({
  _id: nr,
  trackingNumber: nr,
  trackingNumberUpper: nr,
  orderId: ORDER_ID,
  customerEmail: "kund@exempel.se",
  customerName: "Kim Kund",
  status: "in_transit",
  ...over,
});
let n = 0;
const avi = (nr, over = {}) => ({
  _id: `avi-${++n}`,
  _createdDate: new Date(Date.UTC(2026, 11, 2, 7, 0, n)).toISOString(),
  trackingNumber: nr,
  orderNumber: "10001",
  status: "available_for_pickup",
  pickupLocation: "ICA Nära Hållplatsen, Storgatan 4",
  pickupCode: "4821",
  pickupUrl: "https://l.postnord.com/AbC123xyz",
  carrier: "PostNord",
  ...over,
});
const sedan = (ms) => new Date(Date.now() - ms).toISOString();
/** Dagens datum i Sverige flyttat `dagar` dagar, som ÅÅÅÅ-MM-DD (samma som lib/avi-ko.ts). */
const svenskDagOm = (dagar) => {
  const idag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit" }).format(Date.now());
  const [a, m, d] = idag.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dagar)).toISOString().slice(0, 10);
};
/** "fredag 11 december" ur webbläsarens svenska kalender, att jämföra med mallens egen. */
const svensktDatum = (iso) => new Intl.DateTimeFormat("sv-SE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
/** Mejlets synliga text: utan taggar och utan länkarnas adresser. */
const synligt = (html) => (html ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#xA0;/g, " ").replace(/\s+/g, " ");
const antal = (text, re) => (text.match(re) ?? []).length;
/** Dedup-anspråkets id, exakt som lib/wix-lager.ts räknar det (sammansatt → wixNyckel). */
const wixNyckel = (nyckel) =>
  /^[A-Za-z0-9._@:+\-]{1,128}$/.test(nyckel) && !nyckel.startsWith("h:")
    ? nyckel
    : `h:${createHash("sha256").update(nyckel, "utf8").digest("hex")}`;
const ansprakId = (nr) => wixNyckel(`${nr}__available_for_pickup`);

function tillstand({ avier = [], sparning = [], notiser = [], avierFinns = true, felInj = {} } = {}) {
  return {
    avierFinns,
    fel: felInj,
    ordrar: { [ORDER_ID]: order },
    data: {
      FyndplatsAvier: Object.fromEntries(avier.map((r) => [r._id, r])),
      FyndplatsSparning: Object.fromEntries(sparning.map((r) => [r._id, r])),
      FyndplatsLeveransnotiser: Object.fromEntries(notiser.map((r) => [r._id, r])),
    },
  };
}

async function kor(namn, s, rubriker = {}) {
  if (s) writeFileSync(FIL, JSON.stringify(s, null, 2));
  const r = await fetch(`${BAS}/api/cron/avier`, { cache: "no-store", headers: rubriker });
  const j = await r.json().catch(() => null);
  const ut = JSON.parse(readFileSync(FIL, "utf8"));
  console.log(`── ${namn}: HTTP ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  return {
    status: r.status,
    j,
    s: ut,
    rader: ut.data?.FyndplatsAvier ?? {},
    mejl: ut.mejl ?? [],
    notiser: Object.keys(ut.data?.FyndplatsLeveransnotiser ?? {}).length,
  };
}
const kundmejl = (m) => m.filter((x) => x.to !== "info@fyndplats.com");
const larmmejl = (m) => m.filter((x) => x.to === "info@fyndplats.com");

// ── 1. Skarpt lokalt ───────────────────────────────────────────────────────

const skarpLogg = await medServer("skarpt lokalt (AVI_SKARP=1)", { AVI_SKARP: "1" }, async () => {
  {
    const r = await kor("A saknad kollektion", tillstand({ avierFinns: false }));
    k(r.status === 200 && r.j?.ok === true && r.j?.kollektionSaknas === true, "A: 200 ok med kollektionSaknas");
    k(r.mejl.length === 0 && !(r.s.blockerat ?? []).length, "A: inga mejl, inget annat nät");
  }
  {
    const r = await kor("B tom kö", tillstand());
    k(r.status === 200 && r.j?.ok === true && r.j?.vantande === 0 && r.j?.utfall?.length === 0, "B: 200 ok, vantande 0");
    k(!("larmat" in (r.j ?? {})) && r.mejl.length === 0, "B: inget larm, inga mejl");
    k((r.s.anrop ?? []).length === 1, `B: ett enda anrop till Wix (${(r.s.anrop ?? []).length})`);
  }
  {
    const nr = "01200000000017";
    const a = avi(nr, { customerEmail: "annan@exempel.se", to: "annan@exempel.se" });
    const r = await kor("C en hel avi", tillstand({ avier: [a], sparning: [sparningRad(nr)] }));
    const km = kundmejl(r.mejl);
    const m = km[0] ?? {};
    k(km.length === 1 && m.to === "kund@exempel.se", `C: ett mejl till kunden i spårningen (${km.map((x) => x.to).join(", ")})`);
    k(m.from === "Fyndplats <orders@fyndplats.se>" && m.replyTo === "info@fyndplats.com", "C: avsändare och svarsadress");
    k(m.subject === "Ditt paket kan hämtas – kod 4821", `C: kort ämne med koden: "${m.subject}"`);
    k(/l\.postnord\.com\/AbC123xyz/.test(m.html ?? "") && /4821/.test(m.html ?? "") && /10001/.test(m.html ?? ""), "C: mejlet bär länken, koden och ordernumret");
    const t = synligt(m.html);
    k(/Ditt paket kan hämtas/.test(t) && /Det väntar på dig hos ICA Nära Hållplatsen, Storgatan 4\. Ta med legitimation/.test(t), "C: rubriken och ombudet i texten under");
    k(antal(t, /Visa hos PostNord/g) === 1 && !/Spåra ditt paket|Hämta ditt paket/.test(t), "C: en enda knapp, Visa hos PostNord");
    k(antal(t, /PostNord/g) === 1 && !/Transportör:/.test(t), `C: transportören står en gång (${antal(t, /PostNord/g)})`);
    k(antal(t, /ICA Nära Hållplatsen/g) === 2 && !/Hämtas vid/.test(t), "C: ombudet i förhandstexten och texten, inte en gång till i kortet");
    k(!/Hämta senast/.test(t), "C: utan datum ingen rad om sista hämtdagen");
    k(!/annan@exempel|vevor|aosom/i.test(m.html ?? ""), "C: ingen främmande adress eller leverantör i mejlet");
    const rad = r.rader[a._id];
    k(Boolean(rad?.doneAt) && /^skickad \(01200000000017, resendId=mock-1\)$/.test(rad?.result ?? "") && rad?.resendId === "mock-1", `C: raden avslutad: ${rad?.result}`);
    const ansprak = r.s.data.FyndplatsLeveransnotiser[ansprakId(nr)];
    k(ansprak?.channel === `avi-mejl:${a._id}`, `C: anspråkets kanal bär radens id (${ansprak?.channel})`);
    k(larmmejl(r.mejl).length === 0 && !(r.s.blockerat ?? []).length, "C: inget larm, inget annat nät");
  }
  {
    const nr = "01200000000024";
    const a = avi(nr);
    const b = avi(nr);
    const r = await kor("D samma avi två gånger", tillstand({ avier: [a, b], sparning: [sparningRad(nr)] }));
    k(kundmejl(r.mejl).length === 1 && r.rader[b._id]?.result === "redan skickad", `D: ett mejl, andra raden: ${r.rader[b._id]?.result}`);
    k(larmmejl(r.mejl).length === 0, "D: inget larm");
  }
  {
    const nr = "01200000000086";
    const e = avi(nr, { pickupUrl: "https://evil.example/hamta" });
    const f = avi("00999999999999");
    const g = avi(nr, { orderNumber: "10002" });
    const r = await kor("E/F/G nekade", tillstand({ avier: [e, f, g], sparning: [sparningRad(nr)] }));
    k(kundmejl(r.mejl).length === 0 && r.notiser === 0, "EFG: inget kundmejl, inget anspråk kvar");
    k(r.rader[e._id]?.result === "nekad: länken går inte till en känd transportör", `E: ${r.rader[e._id]?.result}`);
    k(r.rader[f._id]?.result === "nekad: spårningsnumret finns inte hos oss", `F: ${r.rader[f._id]?.result}`);
    k(r.rader[g._id]?.result === "nekad: ordernumret hör inte till spårningsnumret", `G: ${r.rader[g._id]?.result}`);
    const l = larmmejl(r.mejl);
    k(l.length === 1 && l[0].subject === "Avikön: 3 avier nådde inte kunden" && r.j?.larmat === true, `EFG: ett larm: "${l[0]?.subject}"`);
    k(/order 10001, spårning 00999999999999: nekad: spårningsnumret finns inte hos oss/.test(l[0]?.text ?? "") && !/kund@exempel/.test(l[0]?.text ?? ""), "EFG: larmet säger vilken avi och varför, utan kundens adress");
  }
  {
    const nr = "01200000000093";
    const r = await kor("M delat nummer", tillstand({ avier: [avi(nr)], sparning: [sparningRad(nr, { status: "ambiguous" })] }));
    const rad = Object.values(r.rader)[0];
    k(rad?.result === "nekad: spårningsnumret delas av två kunder" && kundmejl(r.mejl).length === 0 && larmmejl(r.mejl).length === 1, `M: ${rad?.result}, larmat`);
  }
  {
    const nr = "01200000000031";
    const a = avi(nr);
    let r = await kor("H1 Resend nej", tillstand({ avier: [a], sparning: [sparningRad(nr)], felInj: { resend: 1 } }));
    let rad = r.rader[a._id];
    k(!rad?.handledAt && !rad?.doneAt && rad?.attempts === 1 && r.notiser === 0, `H1: raden tillbaka i kön (attempts ${rad?.attempts}), anspråket släppt`);
    k(larmmejl(r.mejl).length === 0, "H1: inget larm");
    r = await kor("H2 nästa körning");
    rad = r.rader[a._id];
    k(kundmejl(r.mejl).length === 1 && /^skickad/.test(rad?.result ?? ""), `H2: ${rad?.result}`);
  }
  {
    const nr = "01200000000048";
    const a = avi(nr);
    let r = await kor("I1", tillstand({ avier: [a], sparning: [sparningRad(nr)], felInj: { resend: 3 } }));
    r = await kor("I2");
    k(r.rader[a._id]?.attempts === 2 && !r.rader[a._id]?.doneAt, `I2: attempts ${r.rader[a._id]?.attempts}`);
    r = await kor("I3");
    const rad = r.rader[a._id];
    k(/^fel efter 3 försök: Resend svarade fel/.test(rad?.result ?? "") && Boolean(rad?.doneAt), `I3: ${rad?.result}`);
    k(kundmejl(r.mejl).length === 0 && r.notiser === 0 && larmmejl(r.mejl).length === 1, "I3: inget kundmejl, inget anspråk kvar, larmat en gång");
  }
  {
    const nr = "01200000000055";
    const overgiven = avi(nr, { handledAt: sedan(11 * 60_000) });
    const pagar = avi("00888888888888", { handledAt: sedan(60_000) });
    const r = await kor("J övergiven och pågående", tillstand({ avier: [overgiven, pagar], sparning: [sparningRad(nr)] }));
    const o = r.rader[overgiven._id];
    k(/^skickad/.test(o?.result ?? "") && o?.attempts === 1 && kundmejl(r.mejl).length === 1, `J: den övergivna skickad, attempts ${o?.attempts}`);
    const p = r.rader[pagar._id];
    k(p?.handledAt === pagar.handledAt && !p?.doneAt && !("attempts" in p), "J: den pågående orörd");
  }
  {
    const nr = "01200000000062";
    const a = avi(nr, { handledAt: sedan(20 * 60_000), attempts: 2 });
    const r = await kor("K övergiven tredje gången", tillstand({ avier: [a], sparning: [sparningRad(nr)] }));
    const rad = r.rader[a._id];
    k(rad?.result === "fel efter 3 försök: körningen avbröts med raden tagen" && rad?.attempts === 3, `K: ${rad?.result}`);
    k(kundmejl(r.mejl).length === 0 && larmmejl(r.mejl).length === 1, "K: inget kundmejl, ett larm");
  }
  {
    const nr = "01200000000079";
    const a = avi(nr);
    let r = await kor("L1 Wix fel på tagningen", tillstand({ avier: [a], sparning: [sparningRad(nr)], felInj: { patchHandledAt: 1 } }));
    k(!r.rader[a._id]?.handledAt && kundmejl(r.mejl).length === 0, "L1: raden inte tagen, inget mejl");
    r = await kor("L2 nästa körning");
    k(/^skickad/.test(r.rader[a._id]?.result ?? ""), `L2: ${r.rader[a._id]?.result}`);
  }
  {
    // Körningen dog efter sitt eget anspråk: kunden kan ha fått avin eller inte.
    const nr = "01200000000103";
    const a = avi(nr, { handledAt: sedan(11 * 60_000) });
    const notis = { _id: ansprakId(nr), trackingNumber: nr, status: "available_for_pickup", channel: `avi-mejl:${a._id}` };
    const r = await kor("N dog efter eget anspråk", tillstand({ avier: [a], sparning: [sparningRad(nr)], notiser: [notis] }));
    const rad = r.rader[a._id];
    k(/^fel: ett tidigare försök blev aldrig klart, oklart om avin gick iväg/.test(rad?.result ?? ""), `N: ${rad?.result}`);
    k(kundmejl(r.mejl).length === 0 && larmmejl(r.mejl).length === 1, "N: inget nytt kundmejl, ett larm");
  }
  {
    // Anspråket gick inte att släppa efter ett Resend-fel: raden är ny igen,
    // men anspråket är fortfarande dess eget. Inte tyst "redan skickad".
    const nr = "01200000000158";
    const a = avi(nr, { attempts: 1 });
    const notis = { _id: ansprakId(nr), trackingNumber: nr, status: "available_for_pickup", channel: `avi-mejl:${a._id}` };
    const r = await kor("N2 eget anspråk på en ny rad", tillstand({ avier: [a], sparning: [sparningRad(nr)], notiser: [notis] }));
    const rad = r.rader[a._id];
    k(/^fel: ett tidigare försök blev aldrig klart/.test(rad?.result ?? "") && larmmejl(r.mejl).length === 1 && kundmejl(r.mejl).length === 0, `N2: ${rad?.result}`);
  }
  {
    // Samma övergivna läge, men en annan rad med samma avi äger anspråket: den
    // raden skickade, så kunden har fått avin.
    const nr = "01200000000110";
    const a = avi(nr, { handledAt: sedan(11 * 60_000) });
    const notis = { _id: ansprakId(nr), trackingNumber: nr, status: "available_for_pickup", channel: "avi-mejl:en-annan-rad" };
    const r = await kor("O en annan rad hann före", tillstand({ avier: [a], sparning: [sparningRad(nr)], notiser: [notis] }));
    k(r.rader[a._id]?.result === "redan skickad" && r.mejl.length === 0, `O: ${r.rader[a._id]?.result}, inget mejl och inget larm`);
  }
  {
    const nr = "01200000000127";
    const a = avi(nr, { orderNumber: "#10001" });
    const r = await kor("P ordernummer med #", tillstand({ avier: [a], sparning: [sparningRad(nr)] }));
    k(/^skickad/.test(r.rader[a._id]?.result ?? "") && kundmejl(r.mejl).length === 1, `P: ${r.rader[a._id]?.result}`);
  }
  {
    // Sista hämtdagen om tre dagar: "Hämta senast <veckodag> <dag> <månad>".
    const nr = "01200000000165";
    const datum = svenskDagOm(3);
    const a = avi(nr, { lastPickupDate: datum });
    const r = await kor("Q sista hämtdag", tillstand({ avier: [a], sparning: [sparningRad(nr)] }));
    const m = kundmejl(r.mejl)[0] ?? {};
    const t = synligt(m.html);
    const vantat = svensktDatum(datum);
    k(new RegExp(`Hämta senast ${vantat}`).test(t), `Q: "Hämta senast ${vantat}" i mejlet`);
    k(new RegExp(`Hämta senast ${vantat} hos ICA Nära Hållplatsen, Storgatan 4`).test(t), "Q: datumet också i förhandstexten i inkorgen");
    k(/^skickad \(01200000000165, resendId=mock-\d+\)$/.test(r.rader[a._id]?.result ?? "") && larmmejl(r.mejl).length === 0, `Q: ${r.rader[a._id]?.result}`);
  }
  {
    // Sista hämtdagen har passerat: paketet ligger inte kvar, så avin nekas och larmas.
    const nr = "01200000000172";
    const datum = svenskDagOm(-2);
    const a = avi(nr, { lastPickupDate: datum });
    const r = await kor("R sista hämtdagen passerad", tillstand({ avier: [a], sparning: [sparningRad(nr)] }));
    k(r.rader[a._id]?.result === `nekad: sista hämtdagen (${datum}) har passerat` && kundmejl(r.mejl).length === 0 && r.notiser === 0, `R: ${r.rader[a._id]?.result}`);
    const l = larmmejl(r.mejl);
    k(l.length === 1 && new RegExp(`spårning ${nr}: nekad: sista hämtdagen \\(${datum}\\) har passerat`).test(l[0]?.text ?? ""), "R: larmet säger varför");
  }
  {
    // Ett datum som inte går att läsa stoppar inte avin: den går utan raden, och utfallet säger det.
    const nr = "01200000000189";
    const a = avi(nr, { lastPickupDate: "11/12" });
    const r = await kor("S oläsligt datum", tillstand({ avier: [a], sparning: [sparningRad(nr)] }));
    const t = synligt(kundmejl(r.mejl)[0]?.html);
    k(kundmejl(r.mejl).length === 1 && !/Hämta senast/.test(t) && larmmejl(r.mejl).length === 0, "S: avin skickad utan datum, inget larm");
    k(/^skickad \(01200000000189, resendId=mock-\d+\); utan sista hämtdag: datumet står inte som ÅÅÅÅ-MM-DD$/.test(r.rader[a._id]?.result ?? ""), `S: ${r.rader[a._id]?.result}`);
  }
  {
    // Ingen länk: Spåra-knappen står kvar, och transportören en gång under den.
    const nr = "01200000000196";
    const a = avi(nr, { pickupUrl: undefined, lastPickupDate: svenskDagOm(5) });
    const r = await kor("V utan länk", tillstand({ avier: [a], sparning: [sparningRad(nr)] }));
    const t = synligt(kundmejl(r.mejl)[0]?.html);
    k(antal(t, /Spåra ditt paket/g) === 1 && !/Visa hos/.test(t), "V: Spåra ditt paket, ingen Visa hos-knapp");
    // Provets nummer ser ut som DPD:s, så raden blir "DPD, delas ut av PostNord i Sverige" (lib/carrier-mask.ts).
    k(antal(t, /Transportör: /g) === 1 && antal(t, /PostNord/g) === 1, `V: transportören en gång (${(t.match(/Transportör: [^.]*?Sverige|Transportör: \S+/) ?? [""])[0]})`);
    k(/4821/.test(t) && /Hämta senast/.test(t), "V: koden och datumet i kortet");
  }
  {
    // Länken går till en annan transportör: knappen säger vems sida den öppnar.
    const nr = "01200000000202";
    const a = avi(nr, { pickupUrl: "https://track.instabox.se/AbC", carrier: undefined, pickupCode: undefined });
    const r = await kor("W Instabox utan kod", tillstand({ avier: [a], sparning: [sparningRad(nr)] }));
    const m = kundmejl(r.mejl)[0] ?? {};
    const t = synligt(m.html);
    k(m.subject === "Ditt paket kan hämtas" && antal(t, /Visa hos Instabox/g) === 1 && !/Spåra ditt paket|Hämtkod|Transportör:/.test(t), `W: "${m.subject}", Visa hos Instabox, inget kort och ingen spårning`);
  }
});
k(!/Error|TypeError/.test(skarpLogg.replace(/Wix Data patch FyndplatsAvier \(500 WDE0000\)[^\n]*/g, "")), "skarpt: inga oväntade fel i serverns logg");

// ── 2. Som förhandsbygge: torrt ────────────────────────────────────────────

await medServer("som förhandsbygge (VERCEL_ENV=preview)", { VERCEL_ENV: "preview" }, async () => {
  {
    const r = await kor("T1 saknad kollektion", tillstand({ avierFinns: false }));
    k(r.status === 200 && r.j?.kollektionSaknas === true, "T1: 200 med kollektionSaknas");
  }
  {
    const nr = "01200000000134";
    const ny = avi(nr);
    const nekad = avi(nr, { pickupUrl: "https://evil.example/x" });
    const overgiven = avi(nr, { handledAt: sedan(30 * 60_000) });
    const fore = tillstand({ avier: [ny, nekad, overgiven], sparning: [sparningRad(nr)] });
    const r = await kor("T2 torr kö", fore);
    k(r.status === 200 && r.j?.torr === true && r.j?.vantande === 3 && r.j?.godkanda === 2 && r.j?.nekade === 1, "T2: torr, 3 i kön, 2 godkända och 1 nekad");
    k(JSON.stringify(r.rader) === JSON.stringify(fore.data.FyndplatsAvier), "T2: ingen rad tagen eller skriven");
    k(r.mejl.length === 0 && r.notiser === 0, "T2: inga mejl, inga anspråk");
    k((r.s.anrop ?? []).length === 1, `T2: bara läsningen av kön (${(r.s.anrop ?? []).length} anrop)`);
  }
});

// ── 3. Som produktion: behörigheten ────────────────────────────────────────

await medServer("som produktion utan CRON_SECRET", { VERCEL_ENV: "production" }, async () => {
  const r = await kor("U1 utan hemlighet", tillstand({ avier: [avi("01200000000141")], sparning: [sparningRad("01200000000141")] }));
  k(r.status === 401 && (r.s.anrop ?? []).length === 0 && r.mejl.length === 0, "U1: 401, inget anrop, inget mejl");
});
await medServer("som produktion med CRON_SECRET", { VERCEL_ENV: "production", CRON_SECRET: "provhemlighet" }, async () => {
  let r = await kor("U2 fel hemlighet", tillstand({ avierFinns: false }), { authorization: "Bearer fel" });
  k(r.status === 401, "U2: fel hemlighet ger 401");
  r = await kor("U3 rätt hemlighet", tillstand({ avierFinns: false }), { authorization: "Bearer provhemlighet" });
  k(r.status === 200 && r.j?.kollektionSaknas === true, "U3: rätt hemlighet släpps in");
});

console.log(`\n${ok} OK, ${fel} FEL`);
process.exit(fel ? 1 : 0);
