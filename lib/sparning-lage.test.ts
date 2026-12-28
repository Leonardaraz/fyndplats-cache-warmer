// lib/sparning-lage.test.ts
//
// Run with: `npm test` (node --test --experimental-strip-types).
//
// Märket och raden under spårningsnumret. "Spårningen är pausad" gäller bara
// Expired; ett paket på väg tillbaka och en avvikelse får egna ord.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LAGE_TEXT, beraknadLeverans, datumFranAliExpress, lageMarke, sparningsLage } from "./sparning-lage.ts";

test("levererat vinner över allt annat", () => {
  assert.equal(sparningsLage("Delivered", true), "levererad");
  assert.equal(sparningsLage("Exception", true, { status: "Returneras" }), "levererad");
  assert.deepEqual(lageMarke("levererad"), { text: "Levererad", klass: "done" });
});

test("ett paket på väg tillbaka känns igen på den senaste händelsen", () => {
  // 17TRACK ger returen status Exception, så den syns bara i händelsen.
  assert.equal(sparningsLage("Exception", false, { status: "Returneras", desc: "Paketet är på väg tillbaka till avsändaren." }), "retur");
  assert.equal(sparningsLage("Exception", false, { status: "Avvikelse", desc: "Paketet skickas tillbaka till avsändaren." }), "retur");
  assert.equal(sparningsLage("InTransit", false, { status: "Returnerad", desc: "Paketet har returnerats." }), "retur");
  assert.deepEqual(lageMarke("retur"), { text: "På väg tillbaka", klass: "warn" });
  assert.match(LAGE_TEXT.retur.fore, /på väg tillbaka till avsändaren/);
});

test("varje avvikande status får sin egen text", () => {
  assert.equal(sparningsLage("Expired", false, { status: "På väg", desc: "Paketet är på väg." }), "pausad");
  assert.equal(sparningsLage("DeliveryFailure", false), "misslyckad");
  assert.equal(sparningsLage("Undelivered", false), "misslyckad");
  assert.equal(sparningsLage("Exception", false, { status: "Avvikelse", desc: "Det har uppstått en avvikelse i leveransen." }), "avvikelse");
  assert.match(LAGE_TEXT.pausad.fore, /^Spårningen är pausad/);
  assert.doesNotMatch(LAGE_TEXT.avvikelse.fore, /pausad/);
  assert.doesNotMatch(LAGE_TEXT.misslyckad.fore, /pausad/);
  for (const lage of ["pausad", "misslyckad", "avvikelse"] as const) {
    assert.deepEqual(lageMarke(lage), { text: "Behöver kollas", klass: "warn" }, lage);
  }
});

test("ett paket på väg är på väg, även utan händelser", () => {
  assert.equal(sparningsLage("InTransit", false, { status: "På väg", desc: "Paketet är på väg." }), "pa-vag");
  assert.equal(sparningsLage("", false), "pa-vag");
  assert.equal(sparningsLage("InfoReceived", false, undefined), "pa-vag");
  assert.deepEqual(lageMarke("pa-vag"), { text: "På väg till dig", klass: "transit" });
});

test("beräknad leverans: källans datum, annars vår leveranstid", () => {
  assert.equal(beraknadLeverans({ eta: "30 december 2026" }, "3–6 arbetsdagar"), "30 december 2026");
  assert.equal(beraknadLeverans({ eta: null }, "3–6 arbetsdagar"), "3–6 arbetsdagar");
  assert.equal(beraknadLeverans({}, "3–6 arbetsdagar"), "3–6 arbetsdagar");
});

test("ett AliExpress-paket får ingen beräknad leverans (Leonard 2026-12-27)", () => {
  assert.equal(beraknadLeverans({ eta: null, utanDatum: true }, "3–6 arbetsdagar"), null);
  assert.equal(beraknadLeverans({ eta: "9 januari 2027", utanDatum: true }, "3–6 arbetsdagar"), null);
});

test("AliExpress eget fraktbolag i 17TRACK ger samma datum, de andra buden sina egna", () => {
  for (const namn of ["Cainiao", "Cainiao Global", "AliExpress Selection Standard", "aliexpress"]) assert.equal(datumFranAliExpress(namn), true, namn);
  for (const namn of ["PostNord Sweden", "DHL", "GLS", "PPL CZ", "Hellmann", "", null, undefined]) assert.equal(datumFranAliExpress(namn), false, String(namn));
});

test("AliExpress datum når aldrig sidan, och svaret säger inte varför", () => {
  const las = (fil: string) => readFileSync(new URL(`../${fil}`, import.meta.url), "utf8");
  const kalla = las("lib/ae-source.ts");
  assert.doesNotMatch(kalla, /etaTimestamp|\beta:/);
  const rutt = las("app/api/track/route.ts");
  const ae = rutt.slice(rutt.indexOf("function buildAeBody"), rutt.indexOf("function buildGlsBody"));
  assert.match(ae, /utanDatum: true/);
  assert.doesNotMatch(ae, /\beta\b:/);
  const sjutton = rutt.slice(rutt.indexOf("function buildResponse"), rutt.indexOf("export async function GET"));
  assert.match(sjutton, /\.some\(\(p\) => datumFranAliExpress\(p\.provider\?\.name\)\) \? \{ utanDatum: true \} : \{ eta \}/);
  const vy = las("components/tracking.tsx");
  assert.match(vy, /beraknadLeverans\(data, DELIVERY_TIME\)/);
  assert.doesNotMatch(vy, /data\.eta \|\| DELIVERY_TIME/);
});
