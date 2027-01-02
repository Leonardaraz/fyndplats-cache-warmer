// Varernes tekst og tal, som kunden ser dem (gennemgangen 2027-01-02).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { maalTegn, rensMaal, rensNavn, rensTekst } from "./rens.ts";
import { daTekst, erKort } from "./tekst.ts";

const N = "\u00a0";

describe("mål skrives på samme måde overalt", () => {
  it("et x mellem tal i en størrelse er et gangetegn", () => {
    assert.equal(maalTegn("457x305x356 mm"), "457 × 305 × 356 mm");
    assert.equal(maalTegn("90x200 og 140x200 cm"), "90 × 200 og 140 × 200 cm");
    assert.equal(maalTegn("185cm x 94cm x 150cm"), "185 × 94 × 150 cm");
    assert.equal(maalTegn("91x36x41, 91x43x46 og 152x61x61 cm"), "91 × 36 × 41, 91 × 43 × 46 og 152 × 61 × 61 cm");
  });
  it("men ikke i et navn på noget", () => {
    for (const t of ["4x4", "Passer til skudrigel i 2x4-format", "3x3 og 3x4 m til haven".replace("3x3 og 3x4 m", "2x2")]) assert.equal(maalTegn(t), t);
    assert.equal(maalTegn("Pavillon 3x3 og 3x4 m"), "Pavillon 3 × 3 og 3 × 4 m");
  });
});

describe("amerikanske mål i parentes hører ikke hjemme på en dansk side", () => {
  it("pund, gallon og Fahrenheit tages væk, når det danske tal står foran", () => {
    assert.equal(rensMaal("17,8 kg (39,2 lbs)"), "17,8 kg");
    assert.equal(rensMaal("900 kg (2000 lbs)"), "900 kg");
    assert.equal(rensMaal("8 l (2,1 gallon)"), "8 l");
    assert.equal(rensMaal("−30 °C til 110 °C (−22 °F til 230 °F)"), "−30 °C til 110 °C");
    assert.equal(rensMaal("−40 til 125 °C (−40 til 257 °F)"), "−40 til 125 °C");
  });
  it("tommer tages væk, når de bare er omregnede centimeter", () => {
    assert.equal(rensMaal("400 × 400 × 1600 mm (15,7 × 15,7 × 63,0 tommer)"), "400 × 400 × 1600 mm");
    assert.equal(rensMaal("3 porte på 40 mm (1,57 tommer) hver"), "3 porte på 40 mm hver");
    assert.equal(rensMaal("180 cm (6 fod)"), "180 cm");
  });
  it("men et rør, en slange og en bolt købes i tommer", () => {
    assert.equal(rensMaal("9,5 × 15,8 mm (3/8 tommer)"), "9,5 × 15,8 mm (3/8 tomme)");
    assert.equal(rensMaal("25,4 mm (1 tommer), maks. 60 kg"), "25,4 mm (1 tomme), maks. 60 kg");
    assert.equal(rensMaal("50,8 mm × 6,1 m (2 tommer × 20 fod)"), "50,8 mm × 6,1 m (2 tommer)");
    assert.equal(rensMaal("203 mm (8 tommer)"), "203 mm (8 tommer)");
  });
  it("og uden et dansk tal ved siden af regnes det om (lib/dk/enheder.ts)", () => {
    assert.equal(rensMaal("6000 lbs"), "2.722 kg");
    assert.equal(rensMaal("Trækkraft (4500 lbs)"), "Trækkraft (2.041 kg)");
    assert.equal(rensMaal("Ø 42 × 50–64 cm (fod × højde)"), "Ø 42 × 50–64 cm (fod × højde)");
  });
  it("navnet og størrelserne har de samme tal som teksten", () => {
    assert.equal(rensNavn("Platformsvogn, 1 140 kg, 122x61 cm"), "Platformsvogn, 1.140 kg, 122 × 61 cm");
    assert.equal(rensNavn("52 × 34,3 × 7,3 tommer / 1320 × 870 × 185 mm"), "1320 × 870 × 185 mm");
  });
  it("en lang tankestreg bliver kort", () => {
    assert.equal(rensMaal("Ingen — leveres færdig"), "Ingen – leveres færdig");
  });
});

describe("et tal og dets enhed deles ikke mellem to linjer", () => {
  it("danske enheder, datoer og forkortelser", () => {
    assert.equal(daTekst("handlet for 1.500 kr. på et år"), `handlet for 1.500${N}kr. på et år`);
    assert.equal(daTekst("normalt 3–6 hverdage"), `normalt 3–\u20606${N}hverdage`);
    assert.equal(daTekst("2 stk., 72 cm"), `2${N}stk., 72${N}cm`);
    assert.equal(daTekst("9. december 2026"), `9.${N}december 2026`);
    assert.equal(daTekst("den 24. december eller 5. juni"), `den 24.${N}december eller 5.${N}juni`);
    assert.equal(daTekst("inden for 2 måneder"), `inden for 2${N}måneder`);
    assert.equal(daTekst("Momsnr. SE000000000001"), `Momsnr.${N}SE000000000001`);
  });
  it("(L × D × H) står samlet, og en lang forklaring må deles", () => {
    assert.equal(daTekst("100 × 30 × 91 cm (L × D × H)"), `100${N}×${N}30${N}×${N}91${N}cm (L${N}×${N}D${N}×${N}H)`);
    assert.match(daTekst("80 × 30 cm (bredde × dybde × højde)"), /\(bredde × dybde × højde\)$/);
  });
  it("ordene er de samme, kun mellemrummene er hårde", () => {
    const t = "Bordet er 100 cm bredt og tåler 15 kg. Skriv inden 14 dage til +46 73 663 09 90.";
    assert.equal(daTekst(t).replace(/\u00a0/g, " ").replace(/\u2060/g, ""), t);
  });
});

describe("korte afsnit vises som en liste", () => {
  it("når hvert afsnit er en enkelt kort sætning", () => {
    assert.equal(erKort([["Hør", "Lyset bliver varmt."], ["Sikrere glas", "Film på bagsiden."]]), true);
    assert.equal(erKort([["Kanten", "Pladen er 96 × 30 cm og har en 8 cm høj kant, så nøgler og pynt bliver liggende."]]), false);
    assert.equal(erKort([]), false);
  });
});

it("teksten renses ét sted, så siden, flødet og svarene til Google siger det samme", () => {
  const t = rensTekst({ intro: "Vejer 5 kg (11 lbs).", stycken: [["A", "B — C"]], punkter: ["90x200 cm"], mal: [["Vægt", "5 kg (11 lbs)"]], skotsel: "Tør af.", fragor: [["Hvor stor?", "40x40x160 cm"]], sakerhet: ["Maks. 10 kg (22 lbs)"] });
  assert.deepEqual(t, { intro: "Vejer 5 kg.", stycken: [["A", "B – C"]], punkter: ["90 × 200 cm"], mal: [["Vægt", "5 kg"]], skotsel: "Tør af.", fragor: [["Hvor stor?", "40 × 40 × 160 cm"]], sakerhet: ["Maks. 10 kg"] });
});
