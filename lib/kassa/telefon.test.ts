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
import { faltGiltigt, kontaktUrKropp, normalTelefon, provaKassa, snyggtTelefon, telefonFelText, telefonFelUtanForm, telefonForslag, tolkaTelefon, KASSA_TEXT, TELEFON_HJALP } from "./formular.ts";
import { PLANBOK_TEXT } from "./snabbkassa.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", "..", ...delar), "utf8");
const MOBIL_FORM = "Ett mobilnummer har tio siffror, som 070 123 45 67.";
// Kassans besked, ett per fel (Baymard: adaptiva felmeddelanden).
const PREFIX = "Börja numret med 0 om det är svenskt, som 070 123 45 67, eller med landsnumret om det är utländskt, som +47 912 34 567.";
const NOLLA = "Numret börjar med en nolla för mycket: 00 betyder ett utländskt nummer. Ett mobilnummer skrivs som 070 123 45 67.";
const FEL_LANDSNUMMER = "Numret ser ut som ett svenskt mobilnummer med fel landsnummer. Ett svenskt mobilnummer skrivs som 070 123 45 67 eller +46 70 123 45 67.";
const EJ07 = "Ett mobilnummer börjar med 070, 072, 073, 076, 078 eller 079. Kontrollera numret.";
const TECKEN = "Numret får bara innehålla siffror. Skriv det som 070 123 45 67.";
const FAST = "Numret har fel antal siffror för ett svenskt nummer. Kontrollera riktnumret, eller börja med landsnumret om numret är utländskt, som +47 912 34 567.";
const BETAL = "Ett betalnummer går inte att använda här. Skriv ditt mobilnummer, som 070 123 45 67.";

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
  // 46 med för få siffror för ett helt nummer läses inte som +46: kunden får veta hur numret börjar.
  assert.equal(telefonFelText("46 12 34"), PREFIX);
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
  // Nu med besked om vad som är fel, och "Menade du …?" när siffrorna är ett svenskt mobilnummer.
  const fall: [string, string, string | null][] = [
    ["0070 123 45 67", NOLLA, "070 123 45 67"],
    ["00 70 123 45 67", NOLLA, "070 123 45 67"],
    ["0078 123 45 67", NOLLA, "078 123 45 67"],
    ["+47 70 123 45 67", FEL_LANDSNUMMER, "070 123 45 67"],
    ["+45 70 123 45 67", FEL_LANDSNUMMER, "070 123 45 67"],
    ["+4 70 123 45 67", FEL_LANDSNUMMER, "070 123 45 67"],
    ["+45 12 34 56 78", "Ett nummer i Danmark kan inte börja med 1 efter +45. Det skrivs som +45 32 12 34 56.", null],
  ];
  for (const [v, felText, forslag] of fall) {
    assert.equal(normalTelefon(v), null, v);
    assert.equal(telefonFelText(v), felText, v);
    assert.equal(telefonForslag(v), forslag, v);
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
    assert.equal(telefonFelText(v), EJ07, v);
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

test("det som inte går att läsa som ett nummer får veta varför, och tomt är \"saknas\"", () => {
  const fall: [string, string][] = [
    ["12", PREFIX],
    ["abc", TECKEN],
    ["08-123", FAST],
    ["+46 8 12", FAST],
    // Bara tecken utan siffror, eller en ensam nolla: formtexten.
    ["+", KASSA_TEXT.telefon.fel ?? ""],
    ["()", KASSA_TEXT.telefon.fel ?? ""],
    ["0", KASSA_TEXT.telefon.fel ?? ""],
  ];
  for (const [v, felText] of fall) {
    assert.equal(normalTelefon(v), null, v);
    assert.equal(telefonFelText(v), felText, v);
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

test("plånbokens reservtext (serverns nej, numret okänt) gäller både ett saknat och ett felaktigt nummer", () => {
  assert.match(PLANBOK_TEXT.telefon ?? "", /tio siffror/);
  assert.match(PLANBOK_TEXT.telefon ?? "", /Lägg till eller rätta det/);
});

test("kassan visar felet när kunden lämnar fältet, som e-posten", () => {
  const src = las("app", "kassa", "kassa.tsx");
  const lamna = src.slice(src.indexOf("const lamna = (f: FormFalt) => () => {"), src.indexOf("/** Uppgifterna sparas bara om kunden valt det"));
  assert.match(lamna, /if \(f === "telefon"\) \{[\s\S]*?const felText = telefonFelText\(varden\.telefon\);[\s\S]*?if \(felText\) setFel\(\(x\) => \(\{ \.\.\.x, telefon: felText \}\)\);/);
});

test("varje fel får sitt eget besked, och servern ger samma text (Leonard 2026-12-02: super tydligt)", () => {
  const fall: [string, string][] = [
    ["070 123 45 6", `Det fattas en siffra. ${MOBIL_FORM}`],
    ["070 123 45 678", `Det är en siffra för mycket. ${MOBIL_FORM}`],
    ["070 12", `Numret är för kort. ${MOBIL_FORM}`],
    // Bara början på ett mobilnummer: för kort, inte ett fel riktnummer.
    ["07", `Numret är för kort. ${MOBIL_FORM}`],
    ["+46", `Numret är för kort. ${MOBIL_FORM}`],
    ["0046", `Numret är för kort. ${MOBIL_FORM}`],
    ["070 123 45 67 ankn 12", TECKEN],
    ["071 234 56 78", EJ07],
    ["0900-123 45 67", BETAL],
    ["099-123 45", BETAL],
    ["0939-12 34 56", BETAL],
    ["08-123", FAST],
    ["46 12 34", PREFIX],
    ["0070 123 45 67", NOLLA],
    ["+47 70 123 45 67", FEL_LANDSNUMMER],
    // Ett utländskt nummer som inte kan finnas: landets längd och form, med landets namn.
    ["+47 912 34 56", "Ett nummer i Norge har åtta siffror efter +47, som +47 912 34 567. Kontrollera numret."],
    ["+47 1234 5678", "Ett nummer i Norge kan inte börja med 1 efter +47. Det skrivs som +47 912 34 567."],
    ["+45 3212 3456 7", "Ett nummer i Danmark har åtta siffror efter +45, som +45 32 12 34 56. Kontrollera numret."],
    ["+1 212 555 012", "Ett nummer i Nordamerika har tio siffror efter +1, som +1 212 555 0123. Kontrollera numret."],
    ["+1 0123456789", "Ett nummer i Nordamerika kan inte börja med 0 efter +1. Det skrivs som +1 212 555 0123."],
    ["+7 8 912 345 67 89", "Ett nummer i Ryssland och Kazakstan har tio siffror efter +7, som +7 912 345 67 89. Kontrollera numret."],
    ["+358 12", "Numret är för kort. Skriv hela numret med landsnumret först, som +47 912 34 567."],
    ["+49 1234567890123456", "Numret är för långt. Ett telefonnummer har högst 15 siffror, landsnumret medräknat."],
  ];
  const fullt = { epost: "anna@exempel.se", fornamn: "Anna", efternamn: "Andersson", gata: "Storgatan 1", postnr: "15244", ort: "Södertälje" };
  for (const [v, felText] of fall) {
    assert.equal(normalTelefon(v), null, v);
    assert.equal(telefonFelText(v), felText, v);
    const r = provaKassa({ ...fullt, telefon: v });
    assert.equal(r.ok, false, v);
    if (!r.ok) assert.equal(r.fel.telefon, felText, v);
  }
  // Beskeden upprepar aldrig kundens nummer, bara exemplen: siffror som inte står i något exempel syns inte.
  for (const v of ["073 987 65 4", "0739 876 54 32 1", "+47 987 65 43", "+45 98 76 54 3", "+44 9876", "+1 987 654 321", "0987 6", "+46 0739 876 54"]) {
    const felText = telefonFelText(v) ?? "";
    assert.notEqual(felText, "", v);
    assert.doesNotMatch(felText.replace(/\D/g, ""), /98765|39876/, v);
  }
});

test("\"Menade du 070 123 45 67?\" bara när siffrorna säkert är ett svenskt mobilnummer", () => {
  const ja: [string, string][] = [
    ["0070 123 45 67", "070 123 45 67"],
    ["0079 123 45 67", "079 123 45 67"],
    ["+47 70 123 45 67", "070 123 45 67"],
    ["+45 70 123 45 67", "070 123 45 67"],
    ["+4 70 123 45 67", "070 123 45 67"],
    ["+1 70 123 45 67", "070 123 45 67"],
    ["0047 70 123 45 67", "070 123 45 67"],
    ["+47 078 123 45 67", "078 123 45 67"],
  ];
  for (const [v, forslag] of ja) {
    assert.equal(normalTelefon(v), null, v);
    assert.equal(telefonForslag(v), forslag, v);
    // Förslaget går att använda som det står.
    assert.equal(normalTelefon(forslag), `+46${forslag.replace(/\D/g, "").slice(1)}`, v);
  }
  // Inget förslag för ett nummer som går, ett med fel antal siffror (kunden vet vilken som fattas),
  // ett riktigt utländskt fel, eller annat.
  for (const v of ["070 123 45 67", "+47 912 34 567", "070 123 45 6", "+45 12 34 56 78", "+47 912 34 56", "+358 12", "abc", "", "08-123", "071 234 56 78"]) {
    assert.equal(telefonForslag(v), null, v);
  }
});

test("hjälptexten står fast och säger hur ett utländskt nummer skrivs (GOV.UK)", () => {
  assert.equal(TELEFON_HJALP, "Transportören aviserar dit. Utländskt nummer: börja med landsnumret, som +47.");
  // Exemplet i hjälptexten går att följa: +47 och ett norskt nummer tas emot.
  assert.equal(normalTelefon("+47 912 34 567"), "+4791234567");
  const src = las("app", "kassa", "kassa.tsx");
  assert.match(src, /falt\("telefon", "Mobilnummer", \{[^}]*\}, TELEFON_HJALP\)/);
  // Ingen text som byter vid blur: den visade fel land medan kunden rättade, och flyttade allt under fältet.
  assert.doesNotMatch(src, /setTelefonHjalp|telefonHjalpText/);
});

test("kassan visar \"Menade du …?\" vid telefonens fel, räknat ur felet, och ett tryck rättar numret", () => {
  const src = las("app", "kassa", "kassa.tsx");
  // Förslaget hör till felet som står: felet släcks när kunden skriver, så förslaget gäller numret i fältet.
  assert.match(src, /const telefonTips = fel\.telefon \? telefonForslag\(varden\.telefon\) : null;/);
  const knapp = src.slice(src.indexOf("const telefonTipsKnapp = telefonTips ? ("), src.indexOf("const friFraktAndel"));
  assert.match(knapp, /<button\s+type="button"/);
  assert.match(knapp, /setVarden\(\(x\) => \(\{ \.\.\.x, telefon: telefonTips \}\)\);/);
  assert.match(knapp, /setFel\(\(x\) => \(x\.telefon \? \{ \.\.\.x, telefon: "" \} : x\)\);/);
  assert.match(knapp, /skickaKontakt\(\{ \.\.\.varden, telefon: telefonTips \}\);/);
  // Knappen står på felets rad, bredvid felet, och felet står utan formmeningen (förslaget visar formen).
  assert.match(src, /f === "telefon" && telefonTipsKnapp \? <>\{telefonFelUtanForm\(felText \?\? ""\)\} \{telefonTipsKnapp\}<\/> : felText/);
});

test("bredvid förslaget står felet utan formmeningen: förslaget visar formen, som e-postens förslag", () => {
  assert.equal(telefonFelUtanForm(NOLLA), "Numret börjar med en nolla för mycket: 00 betyder ett utländskt nummer.");
  assert.equal(telefonFelUtanForm(FEL_LANDSNUMMER), "Numret ser ut som ett svenskt mobilnummer med fel landsnummer.");
  // Varje nummer som får ett förslag får också ett fel som kortas.
  for (const v of ["0070 123 45 67", "0078 123 45 67", "+47 70 123 45 67", "+4 70 123 45 67", "+1 70 123 45 67", "0047 70 123 45 67", "+0070 123 45 67"]) {
    assert.ok(telefonForslag(v), v);
    const felText = telefonFelText(v) ?? "";
    assert.ok(telefonFelUtanForm(felText).length < felText.length, v);
    assert.doesNotMatch(telefonFelUtanForm(felText), /skrivs som/, v);
  }
  // Andra fel står som de är.
  for (const t of [`Det fattas en siffra. ${MOBIL_FORM}`, EJ07, BETAL, FAST, PREFIX, TECKEN]) assert.equal(telefonFelUtanForm(t), t);
});
