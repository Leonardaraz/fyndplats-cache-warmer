import { test } from "node:test";
import assert from "node:assert/strict";
import { mejlForslag, provKunde, spaerretOmraade } from "./felter.ts";

const ok = { fornavn: "Mette", efternavn: "Hansen", adresse: "Nørregade 12, 2. tv.", adresse2: "", postnr: "8000", by: "Aarhus C", mejl: "Mette@Eksempel.dk ", telefon: "20 30 40 50" };

test("en hel adress går igenom, städad", () => {
  const r = provKunde(ok);
  assert.ok(r.ok);
  assert.deepEqual(r.kunde, { fornavn: "Mette", efternavn: "Hansen", adresse: "Nørregade 12, 2. tv.", adresse2: "", postnr: "8000", by: "Aarhus C", mejl: "mette@eksempel.dk", telefon: "+4520304050" });
});

test("☠️ Bornholm, Grönland och Färöerna stoppas, med ett skäl", () => {
  for (const postnr of ["3700", "3720", "3740", "3751", "3790"]) assert.equal(spaerretOmraade(postnr, "Rønne"), "Bornholm", postnr);
  for (const postnr of ["3900", "3905", "3992"]) assert.equal(spaerretOmraade(postnr, "Nuuk"), "Grønland", postnr);
  for (const p of ["FO-100", "fo 700", "FO970"]) assert.equal(spaerretOmraade(p, ""), "Færøerne", p);
  // Tre siffror utan FO: kan vara ett skrivfel. Det går ändå inte vidare.
  assert.equal(spaerretOmraade("100", "By"), null);
  assert.equal(provKunde({ ...ok, postnr: "100", by: "By" }).ok, false);
  assert.equal(spaerretOmraade("8000", "Tórshavn"), "Færøerne", "fel postnummer men rätt ort");
  assert.equal(spaerretOmraade("8000", "Nuuk"), "Grønland");
  assert.equal(spaerretOmraade("8000", "Rønne"), "Bornholm");
  for (const postnr of ["3699", "3800", "1000", "4000", "9990", "2100"]) assert.equal(spaerretOmraade(postnr, "By"), null, postnr);
  const r = provKunde({ ...ok, postnr: "3700", by: "Rønne" });
  assert.ok(!r.ok);
  assert.match(r.fejl.postnr!, /Bornholm/);
});

test("varje fel säger vad som ska rättas, vid rätt fält", () => {
  const r = provKunde({ fornavn: "", efternavn: " ", adresse: "Nørregade", postnr: "80", by: "", mejl: "x@y", telefon: "123" });
  assert.ok(!r.ok);
  assert.deepEqual(Object.keys(r.fejl).sort(), ["adresse", "by", "efternavn", "fornavn", "mejl", "postnr", "telefon"]);
  assert.match(r.fejl.postnr!, /fire cifre/);
  assert.match(r.fejl.adresse!, /husnummer/);
});

test("telefonnummer: danska åtta siffror, med eller utan +45, och utländska med landskod", () => {
  const tel = (t: string) => {
    const r = provKunde({ ...ok, telefon: t });
    return r.ok ? r.kunde.telefon : null;
  };
  assert.equal(tel("+45 20 30 40 50"), "+4520304050");
  assert.equal(tel("0045 20304050"), "+4520304050");
  assert.equal(tel("+46 70 174 06 05"), "+46701740605");
  for (const t of ["2030405", "203040506", "+45 2030405", "abc", "10304050"]) assert.equal(tel(t), null, t);
});

test("☠️ skräp och för långa fält blir fel, aldrig ett undantag", () => {
  for (const x of [null, undefined, 1, "x", [], { ...ok, fornavn: 1 }, { ...ok, mejl: {} }]) assert.equal(provKunde(x).ok, false);
  assert.equal(provKunde({ ...ok, fornavn: "a".repeat(200) }).ok, false);
  assert.equal(provKunde({ ...ok, adresse: "<script>1" }).ok, false);
});

test("felstavade mejladresser får ett förslag", () => {
  assert.equal(mejlForslag("mette@gmial.com"), "mette@gmail.com");
  assert.equal(mejlForslag("mette@hotmail.con"), "mette@hotmail.com");
  assert.equal(mejlForslag("mette@live.d"), "mette@live.dk");
  for (const m of ["mette@gmail.com", "mette@firma.dk", "mette", "mette@live.dk"]) assert.equal(mejlForslag(m), null, m);
});
