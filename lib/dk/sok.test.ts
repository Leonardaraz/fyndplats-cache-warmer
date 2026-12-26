import { test } from "node:test";
import assert from "node:assert/strict";
import { byggSokindex, sok } from "./sok.ts";

const poster = [
  { id: "1", namn: "Sengebord med to skuffer, hvid", kategori: "Sengeborde", sokord: ["natbord", "sengebord hvid"], val: ["Hvid"], iLager: true },
  { id: "2", namn: "Højbed i zink, 180 × 90 cm", kategori: "Højbede og drivbænke", sokord: ["højbed", "plantekasse"], val: [], iLager: true },
  { id: "3", namn: "Badeværelsesskab, smalt", kategori: "Badeværelsesskabe", sokord: ["højskab"], val: [], iLager: false },
  { id: "4", namn: "Smalt skab til køkken", kategori: "Køkkenskabe", sokord: [], val: ["Grå", "Hvid"], iLager: true },
];
const index = byggSokindex(poster);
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
