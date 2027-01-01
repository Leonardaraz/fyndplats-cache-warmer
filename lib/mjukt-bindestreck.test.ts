// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Mjuka bindestreck i menyns långa kategorinamn (2026-11-15). Se
// lib/mjukt-bindestreck.ts för varför: två namn bröts mitt i ordet i datorns meny.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EFTERLEDER, MINSTA_FORLED, MINSTA_ORD, MJUKT_BINDESTRECK, mjukaBindestreck } from "./mjukt-bindestreck.ts";

/** "|" står för det mjuka bindestrecket, så att provet går att läsa. */
const med = (s: string) => s.replaceAll("|", MJUKT_BINDESTRECK);
const utan = (s: string) => s.replaceAll(MJUKT_BINDESTRECK, "");

// Orden om minst 16 tecken i menyns kategorinamn, och var fogen ska sitta. De två första
// bröts mitt i ordet i 960–1440 px.
const MENYNS_LANGA_ORD: Record<string, string> = {
  Trädgårdsanläggning: "Trädgårds|anläggning",
  Verkstadsutrustning: "Verkstads|utrustning",
  Uppresningsfåtöljer: "Uppresnings|fåtöljer",
  Hushållsapparater: "Hushålls|apparater",
  Badrumsrenovering: "Badrums|renovering",
  Öronlappsfåtöljer: "Öronlapps|fåtöljer",
  Trädgårdsmaskiner: "Trädgårds|maskiner",
  Verkstadsmaskiner: "Verkstads|maskiner",
  Verktygstillbehör: "Verktygs|tillbehör",
  Kontorstillbehör: "Kontors|tillbehör",
  Serveringsvagnar: "Serverings|vagnar",
  köksorganisering: "köks|organisering",
  Trädgårdsskötsel: "Trädgårds|skötsel",
};

// Ord om 13–15 tecken får plats på en egen rad i spalten. Med en fog i dem bröts
// "Kropp & Välbefinnande" som "Kropp & Väl-" / "befinnande" (granskningen 2027-01-01).
const FAR_PLATS = ["Garageinredning", "Träningskläder", "Trädgårdsdekor", "Terrassvärmare", "Boxningssäckar", "Träningsbänkar", "Elbilsladdning", "Verktygsvagnar", "Badrumsspeglar", "Projektordukar", "Snurrfåtöljer", "verktygslådor", "Kontorsstolar", "Välbefinnande", "Redskapsbodar", "Hörnskrivbord", "Juldekoration", "marsvinsburar", "Massagebänkar", "Motionscyklar", "Massagestolar"];

test("varje långt ord i menyn får sin fog vid den sista leden", () => {
  for (const [ord, vantat] of Object.entries(MENYNS_LANGA_ORD)) {
    assert.equal(mjukaBindestreck(ord), med(vantat), ord);
  }
});

test("ett ord som får plats på en rad delas aldrig", () => {
  for (const ord of FAR_PLATS) assert.equal(mjukaBindestreck(ord), ord);
  assert.equal(mjukaBindestreck("Kropp & Välbefinnande"), "Kropp & Välbefinnande");
});

test("hela namn: bara de långa orden ändras, mellanrum och & står kvar", () => {
  assert.equal(mjukaBindestreck("Trädgårdsanläggning & konstgräs"), med("Trädgårds|anläggning & konstgräs"));
  assert.equal(mjukaBindestreck("Mat & vattenskålar"), "Mat & vattenskålar");
  assert.equal(mjukaBindestreck("Öronlappsfåtöljer och Trädgårdsmaskiner"), med("Öronlapps|fåtöljer och Trädgårds|maskiner"));
  assert.equal(mjukaBindestreck(""), "");
});

test("korta ord, ord utan känd efterled och för kort förled lämnas orörda", () => {
  // 12 tecken: får plats i spalten.
  assert.equal(mjukaBindestreck("Arbetskläder"), "Arbetskläder");
  // Ingen efterled i listan.
  assert.equal(mjukaBindestreck("Trädgårdsarbete"), "Trädgårdsarbete");
  // "organisering" passar, men förleden "Om" är kortare än tre tecken.
  assert.equal(mjukaBindestreck("Omorganisering"), "Omorganisering");
});

test("den längsta efterleden vinner: skrivbord före bord", () => {
  assert.ok(EFTERLEDER.includes("bord") && EFTERLEDER.includes("skrivbord"));
  assert.equal(mjukaBindestreck("Kontorsskrivbord"), med("Kontors|skrivbord"));
  assert.equal(mjukaBindestreck("Restaurangbänkbord"), med("Restaurangbänk|bord"));
});

test("stora bokstäver, och två körningar ger samma sak som en", () => {
  assert.equal(mjukaBindestreck("VERKSTADSUTRUSTNING"), med("VERKSTADS|UTRUSTNING"));
  for (const ord of Object.keys(MENYNS_LANGA_ORD)) {
    const en = mjukaBindestreck(ord);
    assert.equal(mjukaBindestreck(en), en, ord);
  }
});

test("bindestrecket tar inget bort och sitter aldrig först, sist eller för nära kanten", () => {
  for (const ord of [...Object.keys(MENYNS_LANGA_ORD), "Omorganisering", "Trädgårdsarbete", "Tält"]) {
    const ut = mjukaBindestreck(ord);
    assert.equal(utan(ut), ord, ord);
    const delar = ut.split(MJUKT_BINDESTRECK);
    assert.ok(delar.length <= 2, `högst en fog: ${ord}`);
    if (delar.length === 2) {
      assert.ok(ord.length >= MINSTA_ORD, ord);
      assert.ok(delar[0].length >= MINSTA_FORLED, ord);
      assert.ok(EFTERLEDER.includes(delar[1].toLowerCase()), ord);
    }
  }
});

test("efterlederna är gemener, unika och minst fyra tecken", () => {
  assert.equal(new Set(EFTERLEDER).size, EFTERLEDER.length);
  for (const led of EFTERLEDER) {
    assert.equal(led, led.toLowerCase(), led);
    assert.ok(led.length >= 4, led);
  }
});

test("menyerna sätter fogen i den synliga texten men aldrig i aria-label", () => {
  const dator = readFileSync(new URL("../components/meganav.tsx", import.meta.url), "utf8");
  const mobil = readFileSync(new URL("../components/mobilenav.tsx", import.meta.url), "utf8");
  assert.match(dator, /<span className="meganav-sub-name">\s*\{mjukaBindestreck\(s\.name\)\}/);
  assert.match(mobil, /<span className="mm-sub-namn">\{mjukaBindestreck\(s\.name\)\}<\/span>/);
  assert.equal(mobil.match(/<span className="mm-avd-namn">\{mjukaBindestreck\(m\.name\)\}<\/span>/g)?.length, 2);
  for (const src of [dator, mobil]) {
    assert.doesNotMatch(src, /aria-label=\{[^}]*mjukaBindestreck/);
    assert.doesNotMatch(src, /href=\{[^}]*mjukaBindestreck/);
  }
});

test("modulen går till webbläsaren och har inga bakåtblickande uttryck", () => {
  const src = readFileSync(new URL("./mjukt-bindestreck.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /\(\?<[=!]/);
});

test("bindestrecket står som escape i koden, aldrig som ett osynligt tecken", () => {
  // Ett osynligt U+00AD i källkoden syns inte för den som läser och kan raderas
  // av misstag. Verktyg gör ibland om escape-sekvensen till själva tecknet.
  const src = readFileSync(new URL("./mjukt-bindestreck.ts", import.meta.url), "utf8");
  assert.equal(MJUKT_BINDESTRECK, String.fromCharCode(0xad));
  assert.ok(!src.includes(String.fromCharCode(0xad)), "osynligt mjukt bindestreck i lib/mjukt-bindestreck.ts");
  assert.ok(src.includes("\\u00AD"), "escape-sekvensen saknas");
  for (const fil of ["../components/meganav.tsx", "../components/mobilenav.tsx"]) {
    assert.ok(!readFileSync(new URL(fil, import.meta.url), "utf8").includes(String.fromCharCode(0xad)), fil);
  }
});
