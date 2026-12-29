// Skriver koden som lägger rundans småfel i Wix (smafel.json): vanliga frågor på
// 13 växthus, fyra titlar, fyra beskrivningar och två namn.
//
//   node bygg_smafel.mjs torrt    läser och jämför, skriver ingenting
//   node bygg_smafel.mjs skarpt   skriver det som skiljer, läser om och jämför
//
// Klistra in utskriften i ExecuteWixAPI. Koden vägrar köra i synkfönstren, rör
// bara synliga varor vars gamla text är exakt den som står i planen, och kan
// köras om: det som redan är klart lämnas.
import { readFileSync } from "node:fs";

const lage = process.argv[2];
if (lage !== "torrt" && lage !== "skarpt") throw new Error("ange torrt eller skarpt");
const plan = JSON.parse(readFileSync(new URL("./smafel.json", import.meta.url), "utf8"));
const varor = {};
for (const [s, par] of Object.entries(plan.fragor)) varor[s] = { fragor: par };
for (const [falt, rader] of [["titel", plan.titlar], ["beskrivning", plan.beskrivningar], ["namn", plan.namn]]) {
  for (const [s, [fran, till]] of Object.entries(rader)) varor[s] = { ...(varor[s] || {}), [falt]: [fran, till] };
}

export const kod = (skriv) => `async function() {
  const nu = new Date();
  const m = nu.getUTCMinutes();
  const t = nu.getUTCHours();
  if ((m >= 44 && m <= 57) || (t % 3 === 0 && m >= 11 && m <= 29)) return { stopp: "synkfönster " + nu.toISOString() };
  const SKRIV = ${skriv};
  const PLAN = ${JSON.stringify(varor)};
  const vila = (ms) => new Promise((r) => (typeof setTimeout === "function" ? setTimeout(r, ms) : r()));
  const FET = '<span style="font-weight: 700">';
  const fragorHtml = (par) => "<h2>Vanliga frågor</h2>" + par.map((x) => "<p>" + FET + x[0] + "</span></p><p>" + x[1] + "</p>").join("");
  const slugs = Object.keys(PLAN);
  const las = async () => {
    const alla = {};
    for (let i = 0; i < slugs.length; i += 25) {
      const body = {
        query: {
          filter: { slug: { $in: slugs.slice(i, i + 25) } },
          cursorPaging: { limit: 100 }
        },
        fields: ["PLAIN_DESCRIPTION"]
      };
      const r = await wix.request({
        method: "POST",
        url: "https://www.wixapis.com/stores/v3/products/query",
        body
      });
      for (const p of r.data.products || []) alla[p.slug] = p;
    }
    return alla;
  };
  const tagg = (p, typ) => ((p.seoData || {}).tags || []).find((x) => (typ === "titel" ? x.type === "title" : x.type === "meta" && (x.props || {}).name === "description"));
  const lase = (p, typ) => {
    const x = tagg(p, typ);
    return x ? (typ === "titel" ? x.children : x.props.content) : undefined;
  };
  // Vad som skiljer mellan varan och planen. null när något inte är som planen säger.
  const andring = (p, v) => {
    const ut = {};
    if (v.fragor) {
      const text = p.plainDescription || "";
      const ny = fragorHtml(v.fragor);
      if (!text.endsWith(ny)) {
        if (/<h2[^>]*>\\s*Vanliga fr/i.test(text)) return { fel: "har redan andra frågor" };
        ut.plainDescription = text + ny;
      }
    }
    if (v.namn && p.name !== v.namn[1]) {
      if (p.name !== v.namn[0]) return { fel: "namnet är ett annat: " + p.name };
      ut.name = v.namn[1];
    }
    let tags = null;
    for (const typ of ["titel", "beskrivning"]) {
      if (!v[typ] || lase(p, typ) === v[typ][1]) continue;
      if (lase(p, typ) !== v[typ][0]) return { fel: typ + " är en annan: " + lase(p, typ) };
      const gammal = tagg(p, typ);
      const ny = typ === "titel" ? { ...gammal, children: v[typ][1] } : { ...gammal, props: { ...gammal.props, content: v[typ][1] } };
      tags = (tags || p.seoData.tags).map((x) => (x === gammal ? ny : x));
    }
    if (tags) ut.seoData = { ...p.seoData, tags };
    return ut;
  };
  const fore = await las();
  const logg = {};
  for (const s of slugs) {
    const p = fore[s];
    if (!p) { logg[s] = "hittades inte"; continue; }
    if (p.visible !== true) { logg[s] = "inte synlig"; continue; }
    const a = andring(p, PLAN[s]);
    if (a.fel) { logg[s] = "stopp: " + a.fel; continue; }
    const falt = Object.keys(a);
    if (!falt.length) { logg[s] = "redan klar"; continue; }
    if (!SKRIV) { logg[s] = "skulle skriva " + falt.join(" och "); continue; }
    const body = {
      product: { id: p.id, revision: p.revision, ...a },
      fieldMask: { paths: falt }
    };
    for (const paus of [0, 1000, 3000]) {
      if (paus) await vila(paus);
      try {
        await wix.request({
          method: "PATCH",
          url: "https://www.wixapis.com/stores/v3/products/" + p.id,
          body
        });
        logg[s] = "skriven: " + falt.join(" och ");
        break;
      } catch (e) {
        logg[s] = "fel: " + String((e && e.message) || e).slice(0, 80);
        if (!/429/.test(logg[s])) break;
      }
    }
    await vila(500);
  }
  if (!SKRIV) return { lage: "torrt", antal: slugs.length, logg };
  await vila(2500);
  const efter = await las();
  const kvar = slugs.filter((s) => !efter[s] || efter[s].visible !== true || efter[s].slug !== s || Object.keys(andring(efter[s], PLAN[s])).length > 0);
  return { lage: "skarpt", antal: slugs.length, klara: slugs.length - kvar.length, kvar, logg };
}`;
if (process.argv[1] === new URL(import.meta.url).pathname) console.log(kod(lage === "skarpt"));
