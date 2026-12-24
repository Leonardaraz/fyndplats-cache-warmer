// lib/leveransdatum.test.ts
//
// Run with: `pnpm test` (node --test --experimental-strip-types).
//
// Vaktar leveransintervallet som produktsidan och varukorgen visar
// (lib/leveransdatum.ts). Fraktregeln (fraktKr) testas i lib/shipping.test.ts.
import test from "node:test";
import assert from "node:assert/strict";
import { addBusinessDays, leveransIntervall, leveransIntervallForDag } from "./leveransdatum.ts";

test("arbetsdagar hoppar över helgen", () => {
  // fredag 9 oktober 2026 + 1 arbetsdag = måndag 12 oktober
  const fre = new Date(2026, 9, 9, 12);
  assert.equal(addBusinessDays(fre, 1).getDate(), 12);
  // torsdag + 3 arbetsdagar = tisdag
  const tor = new Date(2026, 9, 8, 12);
  const d = addBusinessDays(tor, 3);
  assert.equal(d.getDay(), 2);
  assert.equal(d.getDate(), 13);
});

test("intervallet räknas med de dagar som skickas in", () => {
  // Natten mot fredag 9 oktober 2026, som när varukorgen byggdes om.
  const nu = new Date(2026, 9, 9, 1);
  const forsta = addBusinessDays(nu, 3);
  const sista = addBusinessDays(nu, 6);
  const text = leveransIntervall(nu, 3, 6);
  assert.match(text, new RegExp(`^\\S+ ${forsta.getDate()} – \\S+ ${sista.getDate()} oktober$`));
  assert.ok(!text.includes("."), "veckodagen ska inte bära punkt");
});

test("intervallet över ett månadsskifte skriver båda månaderna", () => {
  const nu = new Date(2026, 9, 26, 12); // måndag 26 oktober: +3 = 29 oktober, +6 = 2 november
  const text = leveransIntervall(nu, 3, 6);
  assert.match(text, /oktober – .* november$/);
});

test("en given dag ger samma intervall som produktsidan räknar den dagen", () => {
  // Fredag 9 oktober 2026: +3 = onsdag 14, +6 = måndag 19.
  assert.equal(leveransIntervallForDag("2026-10-09", 3, 6), leveransIntervall(new Date(2026, 9, 9, 12), 3, 6));
  assert.match(leveransIntervallForDag("2026-10-09", 3, 6) ?? "", /^ons 14 – mån 19 oktober$/);
  // Lördag och söndag ger samma intervall som fredagen: ingen arbetsdag går åt.
  assert.equal(leveransIntervallForDag("2026-10-10", 3, 6), leveransIntervallForDag("2026-10-09", 3, 6));
  assert.equal(leveransIntervallForDag("2026-10-11", 3, 6), leveransIntervallForDag("2026-10-09", 3, 6));
  // Måndag 12 oktober flyttar intervallet en arbetsdag.
  assert.match(leveransIntervallForDag("2026-10-12", 3, 6) ?? "", /^tors? 15 – tis 20 oktober$/);
});

test("en dag som inte går att läsa ger null, aldrig ett gissat datum", () => {
  assert.equal(leveransIntervallForDag("", 3, 6), null);
  assert.equal(leveransIntervallForDag("9 oktober", 3, 6), null);
  assert.equal(leveransIntervallForDag("2026-02-31", 3, 6), null);
  assert.equal(leveransIntervallForDag("2026-10-09T12:00:00Z", 3, 6), null);
});

test("jul och nyår räknas inte som arbetsdagar", () => {
  // Beställt tisdag 22 december 2026. Arbetsdagar: 23, 28, 29, 30 december, 4 och 5 januari.
  // Förut räknades 24, 25 och 31 december och 1 januari med, och kunden såg "fre 25 – ons 30 december".
  assert.match(leveransIntervallForDag("2026-12-22", 3, 6) ?? "", /^tis 29 december – tis 5 januari$/);
  // Beställt dagen före julafton: trettondagen 6 januari är också röd.
  assert.match(leveransIntervallForDag("2026-12-23", 3, 6) ?? "", /^ons 30 december – tors? 7 januari$/);
});

test("en beställning under helgen ger samma intervall som dagen före helgen", () => {
  for (const dag of ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]) {
    assert.equal(leveransIntervallForDag(dag, 3, 6), leveransIntervallForDag("2026-12-23", 3, 6), dag);
  }
});

test("påsken, Kristi himmelsfärd och midsommarafton räknas ut för varje år", () => {
  const nasta = (iso: string) => {
    const [a, m, d] = iso.split("-").map(Number);
    const r = addBusinessDays(new Date(a, m - 1, d, 12), 1);
    return `${r.getFullYear()}-${String(r.getMonth() + 1).padStart(2, "0")}-${String(r.getDate()).padStart(2, "0")}`;
  };
  // Påskdagen: 28 mars 2027, 16 april 2028, 1 april 2029.
  assert.equal(nasta("2027-03-25"), "2027-03-30"); // skärtorsdag → tisdag efter annandagen
  assert.equal(nasta("2028-04-13"), "2028-04-18");
  assert.equal(nasta("2029-03-29"), "2029-04-03");
  // Kristi himmelsfärdsdag: torsdag 6 maj 2027 och 25 maj 2028.
  assert.equal(nasta("2027-05-05"), "2027-05-07");
  assert.equal(nasta("2028-05-24"), "2028-05-26");
  // Midsommarafton: fredag 25 juni 2027 och 23 juni 2028.
  assert.equal(nasta("2027-06-24"), "2027-06-28");
  assert.equal(nasta("2028-06-22"), "2028-06-26");
});

test("första maj, nationaldagen, nyårsdagen och trettondagen hoppas över, vanliga vardagar inte", () => {
  const dagar = (a: number, m: number, d: number, n: number) => addBusinessDays(new Date(a, m - 1, d, 12), n);
  assert.equal(dagar(2028, 4, 28, 1).getDate(), 2); // fredag 28 april → måndag 1 maj är röd → tisdag 2 maj
  assert.equal(dagar(2028, 6, 5, 1).getDate(), 7); // måndag 5 juni → tisdag 6 juni är röd → onsdag 7 juni
  assert.equal(dagar(2027, 1, 5, 1).getDate(), 7); // tisdag 5 januari → trettondagen → torsdag 7 januari
  assert.equal(dagar(2027, 6, 17, 1).getDate(), 18); // fredagen veckan före midsommar är en vanlig arbetsdag
  assert.equal(dagar(2027, 3, 22, 3).getDate(), 25); // måndag till torsdag i stilla veckan
});

test("varukorgens låda får korta månadsnamn, så att raden ryms på en rad på mobilen", () => {
  const nu = new Date(2026, 11, 23, 14);
  assert.match(leveransIntervall(nu, 3, 6, "short"), /^ons 30 dec – tors? 7 jan$/);
  assert.match(leveransIntervall(nu, 3, 6), /^ons 30 december – tors? 7 januari$/);
  // Inom en månad står månaden en gång, också den kort och utan punkt.
  assert.match(leveransIntervall(new Date(2026, 8, 7, 12), 3, 6, "short"), /^tors? 10 – tis 15 sept?$/);
});
