// Mäter den danska sökningen (lib/dk/sok.ts) mot en hel varulista. Varulistan checkas
// aldrig in: ge sökvägen till en fil med fälten `varor` och `kategorier`.
//
//   node --experimental-strip-types tools/sok-matning/dk-matning.mjs <varulista.json> [visa]
//
// 1. Varje kategoris namn och sökord: hur många av de sex första varorna är ur kategorin?
//    Under 0,5 skrivs de `visa` sämsta ut. Läs dem: ofta är varorna rätt men ur en annan
//    kategori, och ibland är det en regel som är fel.
// 2. Varje varas eget namn, och bara dess början: hittas varan? Ska vara 100 %.
import { readFileSync } from "node:fs";
import { byggSokindex, sok } from "../../lib/dk/sok.ts";

const [, , fil, visa = "20"] = process.argv;
const { varor, kategorier } = JSON.parse(readFileSync(fil, "utf8"));
const aktiva = varor.filter((v) => v.aktiv !== false);
const namn = new Map(aktiva.map((v) => [v._id, v.namn]));
const katAv = new Map(aktiva.map((v) => [v._id, v.kategori]));
const poster = aktiva.map((v) => ({
  id: v._id, namn: v.namn, kategori: v.kategori, iLager: true,
  val: [...(v.farver ?? []), ...(v.val ?? []).flatMap((x) => x.varden.map((w) => w.namn))],
  omtalt: v.karakter?.snit >= 4 ? v.karakter.antal : 0,
}));
const kat = kategorier.filter((k) => k.avdelning !== "tema").map((k) => ({ id: k._id, namn: k.namn, sokord: k.sokord ?? [], avdelning: k.avdelning ?? null }));
const antal = Map.groupBy(aktiva, (v) => v.kategori);

let a = performance.now();
const index = byggSokindex(poster, kat);
console.log(`${poster.length} varor, registret byggt på ${Math.round(performance.now() - a)} ms`);

let summa = 0, n = 0, forsta = 0, tomma = 0;
const daliga = [];
for (const k of kat) {
  const max = Math.min(6, k.avdelning ? (antal.get(k.id)?.length ?? 0) : 0);
  if (max < 2) continue;
  for (const q of new Set([k.namn, ...k.sokord])) {
    const t = sok(index, q);
    const r = t.slice(0, max).filter((id) => katAv.get(id) === k.id).length / max;
    n++;
    summa += r;
    if (t.length === 0) tomma++;
    if (katAv.get(t[0]) === k.id) forsta++;
    if (r < 0.5) daliga.push([r, `${q} (${k.namn}): ${t.length} → ${t.slice(0, 3).map((id) => namn.get(id)).join(" | ")}`]);
  }
}
console.log(`kategoriernas ord: ${n} frågor, ${((100 * summa) / n).toFixed(1)} % av de sex första är ur kategorin, första varan i ${((100 * forsta) / n).toFixed(1)} %, tomma ${tomma}`);

a = performance.now();
let hittade = 0, m = 0;
const borta = [];
for (const p of poster) {
  for (const q of [p.namn, p.namn.split(/ (?:med|til|af|i|på|som|der|fra) |, |\(/)[0]]) {
    m++;
    if (sok(index, q).includes(p.id)) hittade++;
    else borta.push(q);
  }
}
console.log(`varornas namn: ${m} frågor, varan med i ${((100 * hittade) / m).toFixed(2)} %, ${((performance.now() - a) / m).toFixed(2)} ms per fråga`);
if (borta.length) console.log("saknas:\n" + borta.slice(0, 15).join("\n"));
daliga.sort((x, y) => x[0] - y[0]);
for (const [r, t] of daliga.slice(0, Number(visa))) console.log(r.toFixed(2), t);
