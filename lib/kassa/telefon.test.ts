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
  // Bara ett mobilnummer får landsnumret utan plus, och bara med minst åtta
  // siffror efter 46: "46 123 45 67" och "46 70 798 13" kan vara nummer i Lund
  // (046) utan nollan, och "46 8 …" ett fast nummer. Kassan gissar inte.
  assert.equal(normalTelefon("46 8 123 456 78"), null);
  assert.equal(normalTelefon("46-123 45 67"), null);
  assert.equal(normalTelefon("46 70 798 13"), null);
  // Med en siffra för lite: samma fel som i de andra formerna.
  assert.equal(telefonFelText("46 70 123 45 6"), `Det fattas en siffra. ${MOBIL_FORM}`);
  assert.equal(telefonFelText("070–123 45 6"), `Det fattas en siffra. ${MOBIL_FORM}`);
  // 46 med för få siffror för ett helt nummer läses inte som +46.
  assert.equal(telefonFelText("46 12 34"), KASSA_TEXT.telefon.fel);
  assert.equal(normalTelefon("461234"), null);
});

test("fasta nummer prövas mot riktnumrets längd, som i libphonenumber", () => {
  assert.equal(normalTelefon("08-12 34 56"), "+468123456");
  assert.equal(normalTelefon("08-123 456 78"), "+46812345678");
  assert.equal(normalTelefon("0910-123 456"), "+46910123456");
  assert.equal(normalTelefon("031-123 45 67"), "+46311234567");
  assert.equal(normalTelefon("046-12 34 56"), "+4646123456");
  assert.equal(normalTelefon("0498-12 34 56"), "+46498123456");
  assert.equal(normalTelefon("0980-123 45"), "+4698012345");
  // Fel antal siffror för riktnumret: Gotland och Kiruna har fem eller sex siffror efter riktnumret.
  for (const v of ["0498-123 45 67", "0980-12 34", "08-123 4"]) assert.equal(normalTelefon(v), null, v);
  // 010 och 020 (vanliga hos företag) och 077 tas emot. Betalnummer är inga kontaktnummer.
  assert.equal(normalTelefon("010-123 45 67"), "+46101234567");
  assert.equal(normalTelefon("020-12 34 56"), "+4620123456");
  assert.equal(normalTelefon("0771-23 45 67"), "+46771234567");
  assert.equal(normalTelefon("0900-123 45 67"), null);
});

test("utländska nummer: 7–15 siffror, och landets längd där en felskrivning annars gått igenom", () => {
  assert.equal(normalTelefon("+358 40 123 4567"), "+358401234567");
  assert.equal(normalTelefon("+47 912 34 567"), "+4791234567");
  assert.equal(normalTelefon("+47 22 12 34 56"), "+4722123456");
  assert.equal(normalTelefon("+45 32 12 34 56"), "+4532123456");
  assert.equal(normalTelefon("+7 495 123 45 67"), "+74951234567");
  assert.equal(normalTelefon("+1 212 555 0123"), "+12125550123");
  assert.equal(normalTelefon("+49 151 23456789"), "+4915123456789");
  assert.equal(normalTelefon("+44 7911 123456"), "+447911123456");
  // Felskrivningar av ett svenskt mobilnummer som förut blev ett utländskt nummer och gick igenom:
  // en nolla för mycket (00 är utlandsprefixet: +7 …), fel landsnummer, och en sexa som föll bort.
  for (const v of ["0070 123 45 67", "00 70 123 45 67", "0078 123 45 67", "+47 70 123 45 67", "+45 70 123 45 67", "+4 70 123 45 67", "+45 12 34 56 78"]) {
    assert.equal(normalTelefon(v), null, v);
    assert.equal(telefonFelText(v), KASSA_TEXT.telefon.fel, v);
  }
  // Ett plus framför en nolla är ett svenskt nummer: ingen landskod börjar på 0.
  assert.equal(normalTelefon("+070 123 45 67"), "+46701234567");
  assert.equal(normalTelefon("+0046 70 123 45 67"), "+46701234567");
  assert.equal(normalTelefon("+0 8-123 456 78"), "+46812345678");
});

test("078 är mobil: PTS har flyttat serien till mobiltelefoni (auditen 2026-12-02)", () => {
  assert.equal(normalTelefon("078 123 45 67"), "+46781234567");
  assert.equal(normalTelefon("+46 78 123 45 67"), "+46781234567");
  assert.equal(normalTelefon("78 123 45 67"), "+46781234567");
  assert.equal(normalTelefon("46 78 123 45 67"), "+46781234567");
  assert.equal(snyggtTelefon("0781234567"), "078 123 45 67");
  // Förut gick ett 078-nummer med fel antal siffror igenom som ett fast nummer.
  assert.equal(telefonFelText("078 123 45 6"), `Det fattas en siffra. ${MOBIL_FORM}`);
  assert.equal(telefonFelText("078 123 45 678"), `Det är en siffra för mycket. ${MOBIL_FORM}`);
});

test("andra 07-serier har också tio siffror, och 071 är inget telefonnummer", () => {
  assert.equal(normalTelefon("0740-12 34 56"), "+46740123456"); // personsökning
  assert.equal(normalTelefon("0751-23 45 67"), "+46751234567"); // personligt nummer
  assert.equal(normalTelefon("0771-23 45 67"), "+46771234567"); // delad kostnad
  // De skrivs inte om som ett mobilnummer: "0771-23 45 67" står kvar som kunden skrev det.
  assert.equal(snyggtTelefon("0771-23 45 67"), "0771-23 45 67");
  assert.equal(telefonFelText("0771-23 45 6"), `Det fattas en siffra. ${MOBIL_FORM}`);
  assert.equal(telefonFelText("0751-23 45 678"), `Det är en siffra för mycket. ${MOBIL_FORM}`);
  // 071 (maskiner) och lediga delar av 07-serien finns inte för en kund.
  for (const v of ["071 234 56 78", "0741-23 45 67", "0779-12 34 56"]) {
    assert.equal(normalTelefon(v), null, v);
    assert.equal(telefonFelText(v), KASSA_TEXT.telefon.fel, v);
  }
});

test("ett nummer som klistras in med osynliga tecken, andra siffror eller ord runt tas emot (auditen 2026-12-02)", () => {
  const former = [
    "\u202d070 123 45 67\u202c", // kopierat ur Kontakter på Mac
    "\u202d+46 70 123 45 67\u202c",
    "\u200e070 123 45 67", // vänster-till-höger-märke
    "\u2066070 123 45 67\u2069", // isolat
    "070 123 45 67\u200b", // nollbredd
    "\ufeff0701234567", // BOM
    "\u00ad070 123 45 67", // mjukt bindestreck
    "\u0660\u0667\u0660 \u0661\u0662\u0663 \u0664\u0665 \u0666\u0667", // arabiska siffror
    "\u06f0\u06f7\u06f0\u06f1\u06f2\u06f3\u06f4\u06f5\u06f6\u06f7", // persiska siffror
    "\uff10\uff17\uff10 \uff11\uff12\uff13 \uff14\uff15 \uff16\uff17", // breda siffror
    "\uff0b\uff14\uff16 70 123 45 67", // brett plus
    "tel:+46701234567",
    "Mobil: 070-123 45 67",
    "070 123 45 67 (mobil)",
    "070-123 45 67.",
  ];
  for (const v of former) {
    assert.equal(normalTelefon(v), "+46701234567", JSON.stringify(v));
    assert.equal(snyggtTelefon(v), "070 123 45 67", JSON.stringify(v));
  }
  // Med en siffra för lite: samma besked som annars.
  assert.equal(telefonFelText("\u202d070 123 45 6\u202c"), `Det fattas en siffra. ${MOBIL_FORM}`);
  assert.equal(telefonFelText("\u0660\u0667\u0660 \u0661\u0662\u0663 \u0664\u0665 \u0666"), `Det fattas en siffra. ${MOBIL_FORM}`);
  // Två nummer eller ord mitt i numret är inget nummer.
  for (const v of ["070 123 45 67 eller 08-123 456 78", "070 123 abc 45 67"]) assert.equal(normalTelefon(v), null, v);
});

test("det som inte går att läsa som ett nummer får formtexten, och tomt är \"saknas\"", () => {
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
