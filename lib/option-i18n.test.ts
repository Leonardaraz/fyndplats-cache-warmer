// Tum → cm i valnamnen (lib/option-i18n). Trädgårdsspaljén (order 10383,
// 2026-12-07): VEVOR skriver "4 st - H71 x B20 tum", dimensionsvakten såg inget
// "N x N" (bokstaven står emellan), och bara det sista måttet fick en cm-siffra.
// Butiken visade "51 cm" för fem olika förpackningar på 649 till 1 419 kr.
import test from "node:test";
import assert from "node:assert/strict";
import { appendCmToInch, swedishChoiceValue } from "./option-i18n.ts";
import { visaValnamn } from "./variant-lage.ts";

const SPALJEN = [
  "1 st - H60 x B15 tum",
  "2 st - H60 x B15 tum",
  "2 st - H71 x B20 tum",
  "2 st - H87 x B20 tum",
  "4 st - H71 x B20 tum",
  "4 st - H87 x B20 tum",
  "6 st - H71 x B20 tum",
];

test("mått med bokstavsprefix: varje tal blir cm och texten före följer med", () => {
  assert.equal(appendCmToInch("4 st - H71 x B20 tum"), "4 st · H180 × B51 cm");
  assert.equal(appendCmToInch("1 st - H60 x B15 tum"), "1 st · H152 × B38 cm");
  assert.equal(appendCmToInch("H71 x B20 tum"), "H180 × B51 cm");
  assert.equal(appendCmToInch("L22 x B22 x H14 tum"), "L56 × B56 × H36 cm");
  assert.equal(appendCmToInch("B16,93 x D15,75 x H44,49 tum"), "B43 × D40 × H113 cm");
  assert.equal(appendCmToInch("W12.44 x H9.69 in"), "W32 × H25 cm");
  assert.equal(appendCmToInch("Öppning B30 x H20 tum"), "Öppning · B76 × H51 cm");
  assert.equal(appendCmToInch("H71 x B20 tum 4 st"), "H180 × B51 cm · 4 st");
});

test("spaljén: sju förpackningar ger sju olika val på sidan", () => {
  const visade = SPALJEN.map((n) => visaValnamn(swedishChoiceValue(n)));
  assert.deepEqual(visade, [
    "1 st · H152 × B38 cm",
    "2 st · H152 × B38 cm",
    "2 st · H180 × B51 cm",
    "2 st · H221 × B51 cm",
    "4 st · H180 × B51 cm",
    "4 st · H221 × B51 cm",
    "6 st · H180 × B51 cm",
  ]);
  assert.equal(new Set(visade).size, SPALJEN.length);
});

test("ett enda tal med text före behåller texten (förut blev '4 st - 20 tum' bara '51 cm')", () => {
  assert.equal(visaValnamn(swedishChoiceValue("4 st - 20 tum")), "4 st · 51 cm");
  assert.equal(visaValnamn(swedishChoiceValue("2 st - 20 tum")), "2 st · 51 cm");
  assert.equal(visaValnamn(swedishChoiceValue("Svart 20 tum")), "Svart · 51 cm");
});

test("vanliga mått rörs som förut", () => {
  assert.equal(appendCmToInch("62 tum"), "62 tum (157 cm)");
  assert.equal(appendCmToInch("62-65 tum"), "62-65 tum (157-165 cm)");
  assert.equal(appendCmToInch("10 inch"), "10 inch (25 cm)");
  assert.equal(visaValnamn(swedishChoiceValue("62 tum")), "157 cm");
  assert.equal(visaValnamn(swedishChoiceValue("62-65 tum")), "157-165 cm");
});

test("dimensioner utan bokstav lämnas orörda, som förut", () => {
  for (const s of ["18x12 tum", "18 x 12 tum", "4 st - 18 x 12 tum", "2 st - 2 x 4 tum", '10" x 12"']) {
    assert.equal(appendCmToInch(s), s, s);
  }
});

test("redan cm, 'in' som antal och 'tumme' lämnas orörda", () => {
  for (const s of ["205 cm", "H180 × B51 cm", "42x42 tum (≈107 × 107 cm)", "4 in 1", "4 in 1 tum", "Tumme", "15 tumme", "H2 x B4 in 1"]) {
    assert.equal(appendCmToInch(s), s, s);
  }
});

test("idempotent: ett konverterat mått konverteras inte igen", () => {
  for (const s of SPALJEN) {
    const en = appendCmToInch(s);
    assert.equal(appendCmToInch(en), en, s);
  }
});

test("en versal inuti ett ord är inget mått-prefix", () => {
  assert.equal(appendCmToInch("4 ST 20 tum"), "4 ST 20 tum (51 cm)");
});

// Riktiga valnamn ur katalogen (skanning 2026-12-07 av 19 192 produkter): två
// synliga sidor och fyra dolda utkast fick fel etikett.

test("trädgårdsbänken: material och mått visas, så att 'Metall 50 tum' och 'Trä 50 tum' inte blir lika", () => {
  const namn = ["Metall 46 tum", "Metall 40 tum", "Metall 50 tum", "Trä 48 tum", "Trä 50 tum", "Trä 63 tum"];
  const visade = namn.map((n) => visaValnamn(swedishChoiceValue(n)));
  assert.deepEqual(visade, [
    "Metall · 117 cm",
    "Metall · 102 cm",
    "Metall · 127 cm",
    "Trä · 122 cm",
    "Trä · 127 cm",
    "Trä · 160 cm",
  ]);
  assert.equal(new Set(visade).size, namn.length);
});

test("intervall inom parentes och bokstavsmått i utkasten", () => {
  assert.equal(appendCmToInch("(15-16) x 40 tum"), "(38-41) × 102 cm");
  assert.equal(appendCmToInch("(15-16) x 48 tum"), "(38-41) × 122 cm");
  assert.equal(visaValnamn(swedishChoiceValue("(15-16) x 40 tum")), "(38-41) × 102 cm");
  assert.equal(visaValnamn(swedishChoiceValue("L12 x B12 x H2 tum")), "L30 × B30 × H5 cm");
  assert.equal(visaValnamn(swedishChoiceValue("L48 x B24 x H2 tum")), "L122 × B61 × H5 cm");
  assert.equal(visaValnamn(swedishChoiceValue("Rotunditet-20 tum")), "Rotunditet · 51 cm");
  assert.equal(visaValnamn(swedishChoiceValue("Kvadrat-25 tum")), "Kvadrat · 64 cm");
  assert.equal(visaValnamn(swedishChoiceValue("25cc-12 tum")), "25cc · 30 cm");
  assert.equal(visaValnamn(swedishChoiceValue("40cc-14 tum")), "40cc · 36 cm");
});
