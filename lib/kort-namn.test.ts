// Run: node --test --experimental-strip-types lib/kort-namn.test.ts
//
// Produktkortets namn i två delar (Leonard 2026-12-30): vad varan ÄR står fett,
// måtten och detaljerna i grått under. Varans namn i butiken ändras inte.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { delaNamn, harLangtOrd, radDelar } from "./kort-namn.ts";

const delar = (namn: string) => {
  const d = delaNamn(namn);
  return [d.rubrik, d.detalj];
};

describe("namnet delas där beskrivningen slutar och detaljerna börjar", () => {
  it("vid första tankstrecket eller kommatecknet", () => {
    assert.deepEqual(delar("Bäddfåtölj med armstöd i gummiträ – fem ryggvinklar, liggyta 185 × 60 cm"), ["Bäddfåtölj med armstöd i gummiträ", "fem ryggvinklar, liggyta 185 × 60 cm"]);
    assert.deepEqual(delar("Bokhylla 158 cm med 9 fack och låda, vit"), ["Bokhylla 158 cm med 9 fack och låda", "vit"]);
    assert.deepEqual(delar("Elgokart för barn 24 V med driftfunktion, 13 km/h — rosa"), ["Elgokart för barn 24 V med driftfunktion", "13 km/h — rosa"]);
    assert.deepEqual(delar("Parasollfot 18 kg, Ø 45 cm – fylld med betong"), ["Parasollfot 18 kg", "Ø 45 cm – fylld med betong"]);
  });

  it("ett decimaltal och ett spann är inga skiljetecken", () => {
    assert.deepEqual(delar("Vakuumkammare 56,8 liter med härdat glaslock, mätare och slang"), ["Vakuumkammare 56,8 liter med härdat glaslock", "mätare och slang"]);
    assert.deepEqual(delar("Takspänt klösträd 220–265 cm i fem plan, bär 30 kg"), ["Takspänt klösträd 220–265 cm i fem plan", "bär 30 kg"]);
  });

  // "Viltvagn" ensamt säger för lite: första delen är minst tolv tecken.
  it("första delen är aldrig bara ett kort ord", () => {
    assert.deepEqual(delar("Viltvagn, hopfällbar, för upp till 136 kg"), ["Viltvagn, hopfällbar", "för upp till 136 kg"]);
    assert.deepEqual(delar("Bilramper, två st, låg profil, lyfthöjd 65 mm"), ["Bilramper, två st", "låg profil, lyfthöjd 65 mm"]);
  });

  // 2 277 av 15 354 namn saknar skiljetecken (mätt 2026-12-30). 1 929 av dem
  // säger vad varan är före "med" och vad den har efter.
  it("utan skiljetecken delas namnet vid ordet med", () => {
    assert.deepEqual(delar("Klösträd 53 cm i trädstamsform med håla och jutestam"), ["Klösträd 53 cm i trädstamsform", "med håla och jutestam"]);
    assert.deepEqual(delar("Skjutgrindssats med 4 spårhjul i nylon och kraftigt stålfäste"), ["Skjutgrindssats", "med 4 spårhjul i nylon och kraftigt stålfäste"]);
  });

  it("ett skiljetecken går före ordet med", () => {
    assert.deepEqual(delar("Smalt skoskåp 47 cm med tre tippfack, vitt"), ["Smalt skoskåp 47 cm med tre tippfack", "vitt"]);
  });

  // Fem namn delades mitt i en parentes när regeln provades på hela butiken.
  it("inget delas inne i en parentes", () => {
    assert.deepEqual(delar("Plyobox i trä med tre höjder (30, 35 och 40 cm), viktkapacitet 204 kg"), ["Plyobox i trä med tre höjder (30, 35 och 40 cm)", "viktkapacitet 204 kg"]);
    assert.deepEqual(delar("Torpedvattenpass, set med 3 delar (225, 400 och 600 mm), magnetiska"), ["Torpedvattenpass", "set med 3 delar (225, 400 och 600 mm), magnetiska"]);
    assert.deepEqual(delar("Sprutpistol med 3 munstycken (1,3, 1,4 och 1,7 mm)"), ["Sprutpistol med 3 munstycken (1,3, 1,4 och 1,7 mm)", ""]);
  });

  it("ett namn som inte går att dela står helt i första delen", () => {
    for (const n of ["Reservtak till carport 3,6 x 6 m i PE", "Julgran med ljus", "Medicinboll 5 kg", ""]) assert.deepEqual(delar(n), [n, ""], n);
  });
});

// Mätt 2026-12-30: 113 av 15 354 namn har ett ord som är bredare än kortets text
// på en iPhone (153 px), och 329 på en liten Android (138 px). De avstavas. Alla
// andra namn bryts bara mellan ord: "Manchester-fåtölj" är sämre än en rad till.
describe("bara ett riktigt långt ord avstavas", () => {
  it("sjutton tecken eller fler", () => {
    for (const n of ["Avgränsningsstolpar i stål", "Diamantkärnborrmaskin 230 mm", "Kraftig högtryckstvättspump"]) assert.equal(harLangtOrd(n), true, n);
    for (const n of ["Manchesterfåtölj med fotpall och vingrygg", "Bäddfåtölj med armstöd i gummiträ", "Mercedes-Benz-elbil", ""]) assert.equal(harLangtOrd(n), false, n);
  });
});

// Webbläsaren får bryta efter varje bindestreck. På en telefon delades 153 namn
// till "2-i-" på en rad och "1" på nästa (mätt 2026-12-30).
describe("ett tal med bindestreck står på en rad", () => {
  it("varannan del är talet, och resten är texten runt om", () => {
    assert.deepEqual(radDelar("Gåbil Land Rover Discovery 2-i-1 med skjutstång"), ["Gåbil Land Rover Discovery ", "2-i-1", " med skjutstång"]);
    assert.deepEqual(radDelar("4-pack stolar och 3-sits soffa"), ["", "4-pack", " stolar och ", "3-sits", " soffa"]);
    assert.deepEqual(radDelar("rosa, 3-delad, 5-stegsstege"), ["rosa, ", "3-delad,", " ", "5-stegsstege", ""]);
  });

  it("all annan text är en enda del", () => {
    for (const t of ["Bäddfåtölj med armstöd i gummiträ", "höj- och sänkbar sits 42–50 cm", "Halloween-clown", "CO2-mätare", ""]) assert.deepEqual(radDelar(t), [t], t);
  });

  it("☠️ delarna är texten, tecken för tecken", () => {
    for (const t of ["2-i-1", " 2-i-1 ", "a  2-i-1  b", "1-2 3-4 5-6", "Provdocka höjd 130-168 cm"]) assert.equal(radDelar(t).join(""), t, JSON.stringify(t));
  });

  // Kortet körs i kundens webbläsare. Safari före 16.4 kan inte lookbehind, och
  // ett sådant uttryck hade stoppat hela sidan, inte bara namnet.
  it("☠️ inget uttryck i filen använder lookbehind", () => {
    const kod = readFileSync(new URL("./kort-namn.ts", import.meta.url), "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    assert.doesNotMatch(kod, /\(\?<[=!]/);
  });
});

// ☠️ Hjärtat läser varans namn ur kortet (components/wishlist.tsx), och länkens
// text är det Google läser om varan. Delarna måste därför vara namnet, tecken
// för tecken, också när namnet är konstigt skrivet.
describe("☠️ delarna är namnet, tecken för tecken", () => {
  it("inget tecken försvinner och inget läggs till", () => {
    const udda = ["Stolsdyna i linne –", "Stolsdyna i linne, ", ", vit", " – ", "  Matta 160 × 230 cm ,  grå", "Matta 160 × 230 cm,\u00a0grå", "Fåtölj i sammet - grön - 77 cm", "A med B med C med D", "Bord i ek med", "Gungstol i trä med  dyna"];
    for (const n of udda) {
      const d = delaNamn(n);
      assert.equal(d.rubrik + d.skilje + d.detalj, n, JSON.stringify(n));
      assert.ok(d.rubrik.length > 0 || n === "", JSON.stringify(n));
      // Antingen finns båda delarna, eller bara den första: aldrig ett löst skiljetecken.
      assert.equal(d.skilje === "", d.detalj === "", JSON.stringify(n));
    }
  });
});
