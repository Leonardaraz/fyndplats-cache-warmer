// Run: node --test --experimental-strip-types lib/kort-namn.test.ts
//
// Produktkortets namn i två delar (Leonard 2026-12-30): vad varan ÄR står fett,
// måtten och detaljerna i grått under. Varans namn i butiken ändras inte.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { delaNamn, radDelar } from "./kort-namn.ts";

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

// Två sorters ord behöver hjälp när namnet bryts på flera rader:
//
// - "2-i-1" och "4-pack": webbläsaren får bryta efter varje bindestreck. På en
//   telefon delades 153 namn till "2-i-" på en rad och "1" på nästa.
// - Ett riktigt långt ord: 113 av 15 354 namn har ett som är bredare än kortets
//   text på en iPhone (153 px), och 329 på en liten Android (138 px). De ska
//   avstavas, men bara när ordet inte får plats på en egen rad. Med avstavning
//   på hela namnet blev "Ultraljudsrengörare" till "Ultraljudsren-görare" fast
//   det fick plats, för att raderna skulle bli jämna (mätt 2026-12-31).
describe("ord som behöver hjälp när namnet bryts", () => {
  const delar = (t: string) => radDelar(t).map((d) => (d.sort ? `[${d.sort}:${d.text}]` : d.text)).join("|");

  it("ett tal med bindestreck hålls ihop på en rad", () => {
    assert.equal(delar("Gåbil Land Rover Discovery 2-i-1 med skjutstång"), "Gåbil Land Rover Discovery |[ihop:2-i-1]| med skjutstång");
    assert.equal(delar("4-pack stolar och 3-sits soffa"), "[ihop:4-pack]| stolar och |[ihop:3-sits]| soffa");
    assert.equal(delar("rosa, 3-delad, 5-stegsstege"), "rosa, |[ihop:3-delad,]| |[ihop:5-stegsstege]");
  });

  it("ett ord på sjutton tecken eller fler får avstavas, och bara det ordet", () => {
    assert.equal(delar("Ultraljudsrengörare med värme"), "[avstava:Ultraljudsrengörare]| med värme");
    assert.equal(delar("Kraftig högtryckstvättspump för bil"), "Kraftig |[avstava:högtryckstvättspump]| för bil");
    assert.equal(delar("VVS-översvämningsbarriär i stål"), "VVS-|[avstava:översvämningsbarriär]| i stål");
  });

  it("☠️ ett mått bryts inte mellan talet och enheten", () => {
    // "Tresitssoffa 212 / cm i manchester", "Hörnbäddsoffa 205 / cm" (granskningen 2027-01-01).
    assert.equal(delar("Tresitssoffa 212 cm i manchester"), "Tresitssoffa |[ihop:212 cm]| i manchester");
    assert.equal(delar("Mekanikersats 25 delar med ljud"), "Mekanikersats |[ihop:25 delar]| med ljud");
    assert.equal(delar("höj- och sänkbar sits 42–50 cm"), "höj- och sänkbar sits |[ihop:42–50 cm]");
    assert.equal(delar("rygg i fem lägen, 62,5 cm, bär 220 kg"), "rygg i fem lägen, |[ihop:62,5 cm]|, bär |[ihop:220 kg]");
    assert.equal(delar("bord 72 × 60 cm"), "bord |[ihop:72 × 60 cm]");
    assert.equal(delar("Matbord (185 x 90 cm)"), "Matbord (|[ihop:185 x 90 cm]|)");
    assert.equal(delar("Elgokart 24 V, 13 km/h"), "Elgokart |[ihop:24 V]|, |[ihop:13 km/h]");
    assert.equal(delar("infraröd laser, 10 000 mm/s, autofokus"), "infraröd laser, |[ihop:10 000 mm/s]|, autofokus");
    assert.equal(delar("blad på 1/2 och 3/8 tum"), "blad på 1/2 och |[ihop:3/8 tum]");
    assert.equal(delar("lyfter 2 250 kg"), "lyfter |[ihop:2 250 kg]");
    assert.equal(delar("Gungställning för 3 med rutschkana"), "Gungställning för 3 med rutschkana");
  });

  it("ett långt mått får brytas, men inte före enheten", () => {
    assert.equal(delar("Tyggarderob 103 × 43 × 162,5 cm"), "Tyggarderob 103 × 43 × |[ihop:162,5 cm]");
  });

  it("all annan text är en enda del", () => {
    for (const t of ["Bäddfåtölj med armstöd i gummiträ", "Manchesterfåtölj med fotpall och vingrygg", "höj- och sänkbar sits", "Halloween-clown", "CO2-mätare"]) assert.deepEqual(radDelar(t), [{ text: t, sort: "" }], t);
  });

  it("ett kort förled står kvar hos sitt ord: X-rygg, GT-vinge, LED-list", () => {
    // På en smal telefon stod "X-" ensamt sist på raden.
    for (const ord of ["X-rygg", "GT-vinge", "TSA-lås", "LED-list", "L-form"]) assert.deepEqual(radDelar(`Stol med ${ord} i ek`), [{ text: "Stol med ", sort: "" }, { text: ord, sort: "ihop" }, { text: " i ek", sort: "" }], ord);
    // Ett långt ord får brytas: det kan vara bredare än kortet.
    assert.deepEqual(radDelar("LED-strålkastarramp"), [{ text: "LED-strålkastarramp", sort: "" }]);
  });

  it("☠️ delarna är texten, tecken för tecken", () => {
    for (const t of ["2-i-1", " 2-i-1 ", "a  2-i-1  b", "1-2 3-4 5-6", "Provdocka höjd 130-168 cm", "Tyggarderob 103 × 43 × 162,5 cm, vit", "Matbord (185 x 90 cm)", "Diamantkärnborrmaskin", "x-Diamantkärnborrmaskin-y", ""]) assert.equal(radDelar(t).map((d) => d.text).join(""), t, JSON.stringify(t));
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
