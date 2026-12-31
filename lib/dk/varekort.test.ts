// Det danske varekort ser ud som det svenske (Leonard 2026-12-30, kort nummer 1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { delaNamn } from "../kort-namn.ts";

const dansk = readFileSync("components/dk/varekort.tsx", "utf8");
const svensk = readFileSync("components/productcard.tsx", "utf8");

test("navnet står i de samme to dele i begge butikker, med samme komponent", () => {
  for (const kort of [dansk, svensk]) assert.match(kort, /<KortNamn namn=\{\w\.\w+\} \/>/);
  assert.doesNotMatch(dansk, /<div className="pname">/);
});

test("danske navne deles samme steder som svenske: komma, tankestreg og med", () => {
  assert.deepEqual(delaNamn("Drivhus i aluminium, 190 x 120 cm"), { rubrik: "Drivhus i aluminium", skilje: ", ", detalj: "190 x 120 cm" });
  assert.deepEqual(delaNamn("Kontorstol i fløjl – højderyg og hjul"), { rubrik: "Kontorstol i fløjl", skilje: " – ", detalj: "højderyg og hjul" });
  assert.deepEqual(delaNamn("Havebord i træ med hul til parasol"), { rubrik: "Havebord i træ", skilje: " ", detalj: "med hul til parasol" });
});

test("gratis levering står på kortet, når varen er på lager: det gælder alle varer i Danmark", () => {
  assert.match(dansk, /\{k\.iLager && <span className="pfrakt fri">Gratis levering<\/span>\}/);
});

test("mærket viser kun tallet på den smalleste telefon, som i Sverige", () => {
  assert.match(dansk, /<span className="kvar-endast">Kun <\/span>\{k\.kvar\} tilbage/);
});

test("billedet er lige så bredt som rammen på en computer: 247 punkter", () => {
  assert.match(dansk, /const BREDD = "\(min-width: 1000px\) 247px, /);
});
