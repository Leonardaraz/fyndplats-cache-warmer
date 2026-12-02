// Run: node --test --experimental-strip-types lib/kassa/telefon.test.ts
//
// ☠️ Mobilnumret i kassan (Leonard 2026-12-02). En kund skrev ett mobilnummer
// med en siffra för lite, och kassan tog emot det: ordern fick +46 och åtta
// siffror, och transportören kunde inte avisera till det. Ett svenskt
// mobilnummer har alltid tio siffror (nio efter +46). Numren här är påhittade.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { faltGiltigt, kontaktUrKropp, normalTelefon, provaKassa, snyggtTelefon, telefonFelText, tolkaTelefon, KASSA_TEXT } from "./formular.ts";
import { PLANBOK_TEXT } from "./snabbkassa.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", "..", ...delar), "utf8");
const MOBIL_FORM = "Ett mobilnummer har tio siffror, som 070 123 45 67.";

test("ett mobilnummer med tio siffror tas emot i alla vanliga former", () => {
  for (const v of ["0701234567", "070-123 45 67", "070 123 45 67", "+46 70 123 45 67", "+46701234567", "0046 70 123 45 67", "+46 (0)70 123 45 67", "+46 070 123 45 67"]) {
    assert.equal(normalTelefon(v), "+46701234567", v);
  }
  for (const prefix of ["070", "072", "073", "076", "079"]) {
    assert.equal(normalTelefon(`${prefix} 123 45 67`), `+46${prefix.slice(1)}1234567`, prefix);
  }
});

test("ett mobilnummer med en siffra för lite nekas, i alla former (kundens fall)", () => {
  for (const v of ["070 123 45 6", "070123456", "+46 70 123 45 6", "+4670123456", "0046 70 123 45 6", "+46 (0)70 123 45 6"]) {
    assert.deepEqual(tolkaTelefon(v), { ok: false, skal: "kort", antal: 1 }, v);
    assert.equal(normalTelefon(v), null, v);
    assert.equal(faltGiltigt("telefon", v), false, v);
    assert.equal(telefonFelText(v), `Det fattas en siffra. ${MOBIL_FORM}`, v);
  }
});

test("fel antal siffror säger hur många som fattas eller är för många", () => {
  assert.equal(telefonFelText("070 123 45"), `Det fattas två siffror. ${MOBIL_FORM}`);
  assert.equal(telefonFelText("070 123 4"), `Det fattas tre siffror. ${MOBIL_FORM}`);
  assert.equal(telefonFelText("070 12"), `Numret är för kort. ${MOBIL_FORM}`);
  assert.equal(telefonFelText("070 123 45 678"), `Det är en siffra för mycket. ${MOBIL_FORM}`);
  assert.equal(telefonFelText("070 123 45 6789"), `Det är två siffror för mycket. ${MOBIL_FORM}`);
  assert.equal(telefonFelText("+46 70 123 45 67 89 01"), `Numret är för långt. ${MOBIL_FORM}`);
});

test("ett mobilnummer utan nollan får nollan, och skrivs som kunden känner igen det", () => {
  assert.equal(normalTelefon("70 123 45 67"), "+46701234567");
  assert.equal(normalTelefon("701234567"), "+46701234567");
  assert.equal(snyggtTelefon("70 123 45 67"), "070 123 45 67");
  // Utan nollan och med en siffra för lite: samma fel som med nollan.
  assert.equal(telefonFelText("70 123 45 6"), `Det fattas en siffra. ${MOBIL_FORM}`);
});

test("landsnumret utan plus, tankstreck och snedstreck tas emot (auditen 2026-12-02)", () => {
  // Förut nekades alla med "Skriv det som 070 123 45 67." fast numret säkert är rätt.
  const former = [
    "46 70 123 45 67",
    "46701234567",
    "46 (0)70 123 45 67",
    "070–123 45 67", // tankstreck, vanligt i ett nummer som klistras in ur ett dokument
    "070—123 45 67", // långt tankstreck
    "070‐123 45 67", // typografiskt bindestreck
    "070−123 45 67", // minustecken
    "070/123 45 67",
    "+46 70 123 45 67", // hårda mellanslag
  ];
  for (const v of former) {
    assert.equal(normalTelefon(v), "+46701234567", v);
    assert.equal(faltGiltigt("telefon", v), true, v);
  }
  assert.equal(snyggtTelefon("46701234567"), "070 123 45 67");
  assert.equal(normalTelefon("46 8 123 456 78"), "+46812345678");
  // Med en siffra för lite: samma fel som i de andra formerna.
  assert.equal(telefonFelText("46 70 123 45 6"), `Det fattas en siffra. ${MOBIL_FORM}`);
  assert.equal(telefonFelText("070–123 45 6"), `Det fattas en siffra. ${MOBIL_FORM}`);
  // 46 med för få siffror för ett helt nummer läses inte som +46.
  assert.equal(telefonFelText("46 12 34"), KASSA_TEXT.telefon.fel);
  assert.equal(normalTelefon("461234"), null);
});

test("fasta nummer och utländska nummer prövas som förut", () => {
  assert.equal(normalTelefon("08-12 34 56"), "+468123456");
  assert.equal(normalTelefon("08-123 456 78"), "+46812345678");
  assert.equal(normalTelefon("0910-123 456"), "+46910123456");
  assert.equal(normalTelefon("031-123 45 67"), "+46311234567");
  assert.equal(normalTelefon("+358 40 123 4567"), "+358401234567");
  assert.equal(normalTelefon("+47 912 34 567"), "+4791234567");
  assert.equal(normalTelefon("+45 12 34 56 78"), "+4512345678");
  // Det som inte går att läsa som ett nummer får formtexten.
  for (const v of ["12", "abc", "08-123", "+46 8 12"]) {
    assert.equal(normalTelefon(v), null, v);
    assert.equal(telefonFelText(v), KASSA_TEXT.telefon.fel, v);
  }
  // Tomt är "saknas", inte ett formfel.
  assert.equal(telefonFelText(""), null);
  assert.equal(telefonFelText("   "), null);
});

test("servern nekar samma sak: provaKassa ger texten med antalet", () => {
  const fullt = { epost: "anna@exempel.se", fornamn: "Anna", efternamn: "Andersson", telefon: "+46 70 123 45 6", gata: "Storgatan 1", postnr: "15244", ort: "Södertälje" };
  const r = provaKassa(fullt);
  assert.equal(r.ok, false);
  if (r.ok) return;
  assert.equal(r.fel.telefon, `Det fattas en siffra. ${MOBIL_FORM}`);
  assert.deepEqual(Object.keys(r.fel), ["telefon"]);
  const ratt = provaKassa({ ...fullt, telefon: "+46 70 123 45 67" });
  assert.equal(ratt.ok, true);
});

test("ett felaktigt nummer sparas inte på korgen (/api/kassa/kontakt)", () => {
  const korg = "12345678-1234-1234-1234-123456789abc";
  assert.equal(kontaktUrKropp({ cartId: korg, epost: "anna@exempel.se", telefon: "070 123 45 6" })?.telefon, null);
  assert.equal(kontaktUrKropp({ cartId: korg, epost: "anna@exempel.se", telefon: "070 123 45 67" })?.telefon, "+46701234567");
});

test("plånbokens text gäller både ett saknat och ett felaktigt nummer", () => {
  assert.match(PLANBOK_TEXT.telefon ?? "", /tio siffror/);
  assert.match(PLANBOK_TEXT.telefon ?? "", /Lägg till eller rätta det/);
});

test("kassan visar felet när kunden lämnar fältet, som e-posten", () => {
  const src = las("app", "kassa", "kassa.tsx");
  const lamna = src.slice(src.indexOf("const lamna = (f: FormFalt) => () => {"), src.indexOf("/** Uppgifterna sparas bara om kunden valt det"));
  assert.match(lamna, /if \(f === "telefon"\) \{[\s\S]*?const felText = telefonFelText\(varden\.telefon\);[\s\S]*?if \(felText\) setFel\(\(x\) => \(\{ \.\.\.x, telefon: felText \}\)\);/);
});
