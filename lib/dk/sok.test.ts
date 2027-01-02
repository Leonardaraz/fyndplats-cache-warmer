import { test } from "node:test";
import assert from "node:assert/strict";
import { byggSokindex, ordI, sok, type Sokpost } from "./sok.ts";

const v = (id: string, namn: string, kategori: string, mer: Partial<Sokpost> = {}): Sokpost => ({ id, namn, kategori, val: [], iLager: true, omtalt: 0, ...mer });
const index = byggSokindex(
  [
    v("1", "Sengebord med to skuffer, hvid", "sengeborde", { val: ["Hvid"] }),
    v("2", "Højbed i zink, 180 × 90 cm", "hojbede"),
    v("3", "Badeværelsesskab, smalt", "badskabe", { iLager: false }),
    v("4", "Smalt skab til køkken", "kokskabe", { val: ["Grå", "Hvid"] }),
  ],
  [
    { id: "badevaerelse", namn: "Badeværelse", sokord: [], avdelning: null },
    { id: "sengeborde", namn: "Sengeborde", sokord: ["natbord", "sengebord hvid"], avdelning: "moebler" },
    { id: "hojbede", namn: "Højbede og drivbænke", sokord: ["højbed", "plantekasse"], avdelning: "have" },
    { id: "badskabe", namn: "Badeværelsesskabe", sokord: ["højskab"], avdelning: "badevaerelse" },
    { id: "kokskabe", namn: "Køkkenskabe", sokord: [], avdelning: "koekken" },
  ],
);
const s = (q: string) => sok(index, q);

test("hela ord, delar av ord och flera ord", () => {
  assert.deepEqual(s("sengebord"), ["1"]);
  assert.deepEqual(s("skab"), ["4", "3"], "ordet för sig före ordet inuti ett annat");
  assert.deepEqual(s("smalt skab"), ["4", "3"]);
  assert.deepEqual(s("skab hvid"), ["4"]);
});

test("kategoriens søgeord räknas, men efter namnet", () => {
  assert.deepEqual(s("natbord"), ["1"]);
  assert.deepEqual(s("plantekasse"), ["2"]);
});

test("æ, ø och å går att skriva på flera sätt", () => {
  for (const q of ["højbed", "hojbed", "hoejbed", "HØJBED"]) assert.deepEqual(s(q), ["2"], q);
  assert.deepEqual(s("koekken"), ["4"]);
});

test("ett skrivfel hittar ändå rätt", () => {
  assert.deepEqual(s("sengbord"), ["1"]);
  assert.deepEqual(s("badeværelseskab"), ["3"]);
});

test("tomt och nonsens ger ingenting", () => {
  for (const q of ["", "  ", "?", "xyzzyx"]) assert.deepEqual(s(q), [], q);
});

test("mått går att söka på", () => {
  assert.deepEqual(s("180 cm"), ["2"]);
});
test("2.000 kg er samme tal som 2000 kg, i varens navn og i det, kunden skriver", () => {
  assert.deepEqual(ordI("Donkraft, 2.000 kg"), ["donkraft", "2000", "kg"]);
  assert.deepEqual(ordI("2.000kg"), ordI("2000 kg"));
  assert.deepEqual(ordI("1.234.567"), ["1234567"]);
  // Et decimaltal, en dato og et modelnummer er ikke tusinder.
  assert.deepEqual(ordI("5.3 l, 1.5 m, 24.12.2026 og 1.2345"), ["5", "3", "l", "1", "5", "m", "24", "12", "2026", "og", "1", "2345"]);
});
