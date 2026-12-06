// Run: node --test --experimental-strip-types lib/avi-ko.test.ts
//
// Avikön (FyndplatsAvier): Claudes schemalagda körning läser transportörernas
// mejl till info@fyndplats.com och lägger en rad per avi som kunden borde ha
// fått. Cronen /api/cron/avier skickar vår egen maskade avi. Raden är indata
// från en läsning av främmande mejl, så den granskas här innan något skickas.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AVI_MAX_FORSOK,
  AVI_OVERGIVEN_MS,
  AVI_SISTA_DAG_MAX_DAGAR,
  TRANSPORTORER,
  aviBehorig,
  aviEtikett,
  aviKanal,
  aviLarm,
  aviSkarp,
  granskaAvi,
  lankensTransportor,
  larmas,
  ordernummerStammer,
  radLage,
  sistaHamtdag,
  svenskDag,
  tillatenLank,
} from "./avi-ko.ts";
import { maskCarrier } from "./carrier-mask.ts";

const HEL = {
  trackingNumber: " 01200000000017 ",
  orderNumber: "10001",
  status: "available_for_pickup",
  pickupLocation: "  ICA Nära   Hållplatsen, Storgatan 4  ",
  pickupCode: "4821",
  pickupUrl: "https://l.postnord.com/AbC123xyz",
  carrier: "PostNord",
};

test("en hel avi godkänns och städas", () => {
  const g = granskaAvi(HEL);
  assert.equal(g.ok, true);
  if (!g.ok) return;
  assert.deepEqual(g.avi, {
    trackingNumber: "01200000000017",
    orderNumber: "10001",
    status: "available_for_pickup",
    pickupLocation: "ICA Nära Hållplatsen, Storgatan 4",
    pickupCode: "4821",
    pickupUrl: "https://l.postnord.com/AbC123xyz",
    carrier: "PostNord",
    sistaHamtdag: undefined,
    sistaHamtdagUtelamnad: undefined,
  });
});

test("mellanslag i spårningsnumret tas bort", () => {
  const g = granskaAvi({ ...HEL, trackingNumber: "CC 0000 0001 2DE" });
  assert.equal(g.ok && g.avi.trackingNumber, "CC000000012DE");
});

test("☠️ raden kan aldrig styra mottagaren: adressfält följer inte med", () => {
  const g = granskaAvi({ ...HEL, to: "annan@exempel.se", customerEmail: "annan@exempel.se", email: "x@y.se" });
  assert.equal(g.ok, true);
  if (!g.ok) return;
  assert.deepEqual(Object.keys(g.avi).sort(), [
    "carrier",
    "orderNumber",
    "pickupCode",
    "pickupLocation",
    "pickupUrl",
    "sistaHamtdag",
    "sistaHamtdagUtelamnad",
    "status",
    "trackingNumber",
  ]);
});

test("spårningsnumret måste finnas och se ut som ett", () => {
  for (const tn of [undefined, "", "  ", "abc", "01200000000017, 01200000000018", "1Z<script>", 12345678]) {
    const g = granskaAvi({ ...HEL, trackingNumber: tn });
    assert.equal(g.ok, false, `spårningsnummer ${String(tn)}`);
  }
});

test("ordernumret måste vara siffror", () => {
  for (const nr of [undefined, "", "#", "##10001", "10001a", "1", "12345678901"]) {
    assert.equal(granskaAvi({ ...HEL, orderNumber: nr }).ok, false, `ordernummer ${String(nr)}`);
  }
  assert.equal(granskaAvi({ ...HEL, orderNumber: 10001 }).ok, true);
  // Wix visar ordern som "#10001": brädgården tas bort, numret jämförs ändå med ordern.
  const g = granskaAvi({ ...HEL, orderNumber: " #10001 " });
  assert.equal(g.ok && g.avi.orderNumber, "10001");
});

test("ett spårningsnummer skrivet som tal nekas med ett eget skäl", () => {
  const g = granskaAvi({ ...HEL, trackingNumber: 1200000000017 });
  assert.equal(g.ok, false);
  assert.match(!g.ok ? g.skal : "", /tal/);
});

test("bara upphämtning skickas än så länge", () => {
  for (const s of [undefined, "", "delivered", "out_for_delivery", "exception", "AVAILABLE_FOR_PICKUP "]) {
    const g = granskaAvi({ ...HEL, status: s });
    if (s === "AVAILABLE_FOR_PICKUP ") assert.equal(g.ok, true, "skiftläge och mellanslag tolereras");
    else assert.equal(g.ok, false, `status ${String(s)}`);
  }
});

test("minst ombud, kod eller länk krävs", () => {
  const g = granskaAvi({ trackingNumber: HEL.trackingNumber, orderNumber: "10001", status: "available_for_pickup" });
  assert.equal(g.ok, false);
  assert.equal(granskaAvi({ ...HEL, pickupLocation: undefined, pickupCode: undefined }).ok, true, "bara länken räcker");
  assert.equal(granskaAvi({ ...HEL, pickupUrl: undefined, pickupCode: undefined }).ok, true, "bara ombudet räcker");
});

test("länken: bara https till kända transportörer", () => {
  for (const ok of [
    "https://l.postnord.com/AbC123xyz",
    "https://www.postnord.se/vara-verktyg/spara-brev-paket-och-pall?shipmentId=1",
    "https://hamta.dhl.com/abc",
    "https://www.dhl.com/se-sv/home/tracking.html?tracking-id=1",
    "https://www.dsv.com/sv-se/verktyg/spara",
    "https://gls-group.eu/SE/sv/sok-paket?match=1",
    "https://www.ups.com/track?tracknum=1Z0000000000000001",
    "https://tracking.bring.se/tracking/1",
    "https://tracking.budbee.com/abc",
    "https://track.instabox.se/abc",
    "https://www.dpd.com/se/sv/",
    "https://www.dbschenker.com/app/tracking-public/?refNumber=1",
  ]) {
    assert.equal(tillatenLank(ok), true, ok);
  }
  for (const nej of [
    "http://l.postnord.com/AbC123xyz",
    "https://postnord.com.evil.io/x",
    "https://evilpostnord.com/x",
    "https://user:pass@l.postnord.com/x",
    "https://aosom.de/x",
    "https://vevor.com/x",
    "javascript:alert(1)",
    "https://l.postnord.com/" + "a".repeat(600),
    "inte en länk",
  ]) {
    assert.equal(tillatenLank(nej), false, nej);
  }
  assert.equal(granskaAvi({ ...HEL, pickupUrl: "https://evil.example/hamta" }).ok, false);
});

test("☠️ ombudet får inte bära länkar, kod eller leverantörens namn", () => {
  for (const loc of [
    "Hämta på [www.evil.se](https://www.evil.se)",
    "https://evil.se",
    "<b>ICA</b>",
    "ICA\nNära",
    "x",
    "a".repeat(200),
    "Paket från VEVOR, ICA Nära",
    "Aosom-paket vid Coop",
    "MH Handel GmbH",
    "AliExpress",
  ]) {
    assert.equal(granskaAvi({ ...HEL, pickupLocation: loc }).ok, false, `ombud ${JSON.stringify(loc)}`);
  }
});

test("ombudet står mitt i en mening: en avslutande punkt eller komma tas bort", () => {
  for (const [loc, rent] of [
    ["ICA Nära Hållplatsen.", "ICA Nära Hållplatsen"],
    ["ICA Nära Hållplatsen, Storgatan 4, ", "ICA Nära Hållplatsen, Storgatan 4"],
    ["Coop Konsum ;", "Coop Konsum"],
  ]) {
    const g = granskaAvi({ ...HEL, pickupLocation: loc });
    assert.equal(g.ok && g.avi.pickupLocation, rent, JSON.stringify(loc));
  }
  const tom = granskaAvi({ ...HEL, pickupLocation: " . " });
  assert.equal(tom.ok && tom.avi.pickupLocation, undefined, "bara en punkt är inget ombud");
});

// ── Sista hämtdagen ──────────────────────────────────────────────────────────
// Tisdag 1 december 2026, kl 21 svensk tid.
const NU = Date.UTC(2026, 11, 1, 20, 0);

test("sista hämtdagen blir veckodag, dag och månad på svenska", () => {
  assert.deepEqual(sistaHamtdag("2026-12-11", NU), { lage: "ok", datum: "2026-12-11", text: "fredag 11 december" });
  assert.deepEqual(sistaHamtdag(" 2026-12-02 ", NU), { lage: "ok", datum: "2026-12-02", text: "onsdag 2 december" });
  assert.equal((sistaHamtdag("2027-01-04", NU) as { text: string }).text, "måndag 4 januari", "över årsskiftet");
  // Samma veckodagar och månader som webbläsarens svenska kalender, varje dag i 45 dagar.
  const intl = new Intl.DateTimeFormat("sv-SE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  for (let i = 0; i <= AVI_SISTA_DAG_MAX_DAGAR; i++) {
    const d = new Date(Date.UTC(2026, 11, 1 + i));
    const iso = d.toISOString().slice(0, 10);
    const r = sistaHamtdag(iso, NU);
    assert.equal(r.lage === "ok" && r.text, intl.format(d), iso);
  }
});

test("sista hämtdagen: i dag gäller hela dagen i Sverige, i går har passerat", () => {
  assert.equal(sistaHamtdag("2026-12-01", NU).lage, "ok");
  assert.deepEqual(sistaHamtdag("2026-11-30", NU), { lage: "passerad", datum: "2026-11-30" });
  // 23:59 svensk tid är det fortfarande den 1:a; 00:00 är det den 2:a.
  assert.equal(sistaHamtdag("2026-12-01", Date.UTC(2026, 11, 1, 22, 59)).lage, "ok");
  assert.equal(sistaHamtdag("2026-12-01", Date.UTC(2026, 11, 1, 23, 0)).lage, "passerad");
  // Sommartid: UTC+2.
  assert.equal(sistaHamtdag("2026-06-30", Date.UTC(2026, 5, 30, 21, 59)).lage, "ok");
  assert.equal(sistaHamtdag("2026-06-30", Date.UTC(2026, 5, 30, 22, 0)).lage, "passerad");
  assert.equal(svenskDag(Date.UTC(2026, 11, 31, 23, 30)), "2027-01-01");
});

test("sista hämtdagen: saknas, eller går inte att läsa", () => {
  for (const v of [undefined, null, "", "   "]) assert.deepEqual(sistaHamtdag(v, NU), { lage: "saknas" }, JSON.stringify(v));
  const olaslig: [unknown, string][] = [
    ["11/12/2026", "datumet står inte som ÅÅÅÅ-MM-DD"],
    ["2026-12-1", "datumet står inte som ÅÅÅÅ-MM-DD"],
    ["2026-12-11T00:00:00Z", "datumet står inte som ÅÅÅÅ-MM-DD"],
    ["fredag 11 december", "datumet står inte som ÅÅÅÅ-MM-DD"],
    ["2026-02-30", "datumet finns inte"],
    ["2026-13-01", "datumet finns inte"],
    [20261211, "datumet är inte text"],
    [{ $date: "2026-12-11" }, "datumet är inte text"],
  ];
  for (const [v, skal] of olaslig) assert.deepEqual(sistaHamtdag(v, NU), { lage: "olaslig", skal }, JSON.stringify(v));
  // Högst 45 dagar bort: längre är fel år eller månad.
  assert.equal(sistaHamtdag("2027-01-15", NU).lage, "ok");
  assert.deepEqual(sistaHamtdag("2027-01-16", NU), { lage: "olaslig", skal: "datumet ligger 46 dagar bort" });
  assert.deepEqual(sistaHamtdag("2027-12-11", NU), { lage: "olaslig", skal: "datumet ligger 375 dagar bort" });
});

test("☠️ en avi vars sista hämtdag har passerat nekas och larmas", () => {
  const g = granskaAvi({ ...HEL, lastPickupDate: "2026-11-30" }, NU);
  assert.deepEqual(g, { ok: false, skal: "sista hämtdagen (2026-11-30) har passerat" });
  assert.equal(larmas(`nekad: ${g.ok ? "" : g.skal}`), true);
  // Fel år från körningen (december läst som förra året) stoppas på samma sätt.
  assert.equal(granskaAvi({ ...HEL, lastPickupDate: "2025-12-11" }, NU).ok, false);
});

test("sista hämtdagen följer med avin, och ett oläsligt datum stoppar den inte", () => {
  const ok = granskaAvi({ ...HEL, lastPickupDate: "2026-12-11" }, NU);
  assert.equal(ok.ok && ok.avi.sistaHamtdag, "fredag 11 december");
  assert.equal(ok.ok && ok.avi.sistaHamtdagUtelamnad, undefined);
  const utan = granskaAvi(HEL, NU);
  assert.equal(utan.ok && utan.avi.sistaHamtdag, undefined);
  assert.equal(utan.ok && utan.avi.sistaHamtdagUtelamnad, undefined, "saknat datum är inget att anmärka på");
  const olaslig = granskaAvi({ ...HEL, lastPickupDate: "11/12" }, NU);
  assert.equal(olaslig.ok, true);
  assert.equal(olaslig.ok && olaslig.avi.sistaHamtdag, undefined);
  assert.equal(olaslig.ok && olaslig.avi.sistaHamtdagUtelamnad, "datumet står inte som ÅÅÅÅ-MM-DD");
  // Radens främmande text följer aldrig med, bara skälet.
  const konstig = granskaAvi({ ...HEL, lastPickupDate: "<b>imorgon</b>" }, NU);
  assert.doesNotMatch(JSON.stringify(konstig), /imorgon|<b>/);
});

test("avins knapp: namnet på transportören som länken går till", () => {
  assert.equal(lankensTransportor("https://l.postnord.com/AbC123xyz"), "PostNord");
  assert.equal(lankensTransportor("https://www.postnord.se/x"), "PostNord");
  assert.equal(lankensTransportor("https://hamta.dhl.com/abc"), "DHL");
  assert.equal(lankensTransportor("https://www.dbschenker.com/app/tracking-public/"), "Schenker");
  assert.equal(lankensTransportor("https://track.instabox.se/abc"), "Instabox");
  assert.equal(lankensTransportor("https://TRACKING.BUDBEE.COM/abc"), "Budbee");
  for (const nej of ["https://evil.example/x", "https://postnord.com.evil.io/x", "https://evilpostnord.com/x", "inte en länk", undefined, 42]) {
    assert.equal(lankensTransportor(nej), null, String(nej));
  }
});

test("transportörernas namn är maskningens egna etiketter", () => {
  // Knappen får aldrig visa ett namn som maskningen (lib/carrier-mask.ts) inte släpper igenom.
  for (const { doman, namn } of TRANSPORTORER) {
    assert.equal(maskCarrier(namn), namn, `${doman} → ${namn}`);
    assert.equal(tillatenLank(`https://${doman}/x`), true, doman);
  }
});

test("koden: kort, bokstäver och siffror", () => {
  assert.equal(granskaAvi({ ...HEL, pickupCode: "AB 12-34" }).ok, true);
  for (const kod of ["", "x", "1234<", "a".repeat(30), "kod: 1234"]) {
    const g = granskaAvi({ ...HEL, pickupCode: kod });
    if (kod === "") assert.equal(g.ok && g.avi.pickupCode, undefined, "tom kod räknas som ingen kod");
    else assert.equal(g.ok, false, `kod ${JSON.stringify(kod)}`);
  }
});

test("transportören: kort fritext, annars utelämnad (maskas ändå i sändaren)", () => {
  const g = granskaAvi({ ...HEL, carrier: "Paket från AliExpress via https://x" });
  assert.equal(g.ok && g.avi.carrier, undefined);
});

test("ordernumret jämförs med Wix-orderns nummer", () => {
  assert.equal(ordernummerStammer("10001", { number: "10001" }), true);
  assert.equal(ordernummerStammer("10001", { number: 10001 }), true);
  assert.equal(ordernummerStammer("10001", { number: "10002" }), false);
  assert.equal(ordernummerStammer("10001", { orderNumber: "10001" }), true);
  assert.equal(ordernummerStammer("10001", {}), false);
  assert.equal(ordernummerStammer("10001", null), false);
});

test("ett fel hos Resend prövas om, men inte i evighet", () => {
  assert.equal(AVI_MAX_FORSOK, 3);
});

test("☠️ en rad som en körning tog men aldrig blev klar med tas tillbaka", () => {
  const nu = Date.parse("2026-12-02T08:40:00.000Z");
  const tagen = (msSedan: number) => ({ handledAt: new Date(nu - msSedan).toISOString() });
  assert.equal(radLage({}, nu), "ny");
  assert.equal(radLage({ handledAt: "" }, nu), "ny");
  assert.equal(radLage(tagen(30_000), nu), "pagar", "en levande körning får vara i fred");
  assert.equal(radLage(tagen(AVI_OVERGIVEN_MS - 1), nu), "pagar");
  assert.equal(radLage(tagen(AVI_OVERGIVEN_MS), nu), "overgiven");
  assert.equal(radLage({ handledAt: "inte en tid" }, nu), "overgiven", "en oläslig stämpel bevisar ingen levande körning");
  // Funktionen lever högst 60 sekunder: marginalen ska vara stor.
  assert.ok(AVI_OVERGIVEN_MS >= 5 * 60_000);
});

test("radens nummer i loggen och larmet: bara korta siffror och tecken", () => {
  assert.deepEqual(aviEtikett(HEL), { order: "10001", sparning: "01200000000017" });
  assert.deepEqual(aviEtikett({ orderNumber: 10001, trackingNumber: "CC 0000 0001 2DE" }), { order: "10001", sparning: "CC000000012DE" });
  assert.deepEqual(aviEtikett({ orderNumber: "#10001<b>", trackingNumber: "1Z<script>" }), { order: undefined, sparning: undefined });
  assert.deepEqual(aviEtikett({ trackingNumber: "A".repeat(41) }), { order: undefined, sparning: undefined });
});

test("☠️ varje avi som inte når kunden larmas, i ett mejl per körning", () => {
  for (const r of ["nekad: ombudet godtas inte", "nekad: spårningsnumret finns inte hos oss", "fel efter 3 försök: Resend svarade fel (x)"]) {
    assert.equal(larmas(r), true, r);
  }
  for (const r of ["skickad (01200000000017, resendId=abc)", "redan skickad", "prövas igen: ordern gick inte att hämta"]) {
    assert.equal(larmas(r), false, r);
  }
  assert.equal(aviLarm([{ resultat: "redan skickad" }, { order: "10001", resultat: "skickad (1, resendId=a)" }]), null);
  const larm = aviLarm([
    { order: "10001", sparning: "01200000000017", resultat: "nekad: spårningsnumret finns inte hos oss" },
    { resultat: "nekad: ordernumret ser inte ut som ett" },
    { order: "10002", resultat: "prövas igen: ordern gick inte att hämta" },
  ]);
  assert.ok(larm);
  assert.equal(larm.amne, "Avikön: 2 avier nådde inte kunden");
  assert.match(larm.text, /- order 10001, spårning 01200000000017: nekad: spårningsnumret finns inte hos oss/);
  assert.match(larm.text, /- okänd order: nekad: ordernumret ser inte ut som ett/);
  assert.doesNotMatch(larm.text, /10002/, "en rad som prövas igen är inte klar");
  assert.equal(aviLarm([{ order: "10001", resultat: "fel efter 3 försök: x" }])?.amne, "Avikön: en avi nådde inte kunden");
});

test("cronen går fyra gånger i timmen, på minuter som ingen annan cron har", () => {
  const cfg = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8")) as { crons: { path: string; schedule: string }[] };
  const minuter = (schema: string): Set<number> => {
    const ut = new Set<number>();
    for (const del of schema.split(" ")[0].split(",")) {
      const [bas, steg] = del.split("/");
      const [fran, till] = bas === "*" ? [0, 59] : bas.includes("-") ? bas.split("-").map(Number) : [Number(bas), steg ? 59 : Number(bas)];
      for (let m = fran; m <= till; m += steg ? Number(steg) : 1) ut.add(m);
    }
    return ut;
  };
  const egen = cfg.crons.filter((c) => c.path === "/api/cron/avier");
  assert.equal(egen.length, 1, "/api/cron/avier står en gång i vercel.json");
  const mina = minuter(egen[0].schedule);
  assert.equal(mina.size, 4, egen[0].schedule);
  for (const c of cfg.crons) {
    if (c.path === "/api/cron/avier") continue;
    const krock = [...minuter(c.schedule)].filter((m) => mina.has(m));
    assert.deepEqual(krock, [], `${c.path} (${c.schedule}) går samma minut som avikön`);
  }
});

test("☠️ i produktionen stänger cronen om CRON_SECRET saknas", () => {
  assert.equal(aviBehorig(null, { VERCEL_ENV: "production" }), false);
  assert.equal(aviBehorig("Bearer x", { VERCEL_ENV: "production" }), false);
  assert.equal(aviBehorig(null, { VERCEL_ENV: "preview" }), true, "förhandsbygget är torrt ändå");
  assert.equal(aviBehorig("Bearer hemlig", { CRON_SECRET: "hemlig", VERCEL_ENV: "production" }), true);
  assert.equal(aviBehorig("Bearer fel", { CRON_SECRET: "hemlig", VERCEL_ENV: "production" }), false);
  assert.equal(aviBehorig(null, { CRON_SECRET: "hemlig" }), false);
});

test("☠️ bara produktionen skickar: ett förhandsbygge delar Wix men läser kön torrt", () => {
  assert.equal(aviSkarp({ VERCEL_ENV: "production" }), true);
  assert.equal(aviSkarp({ VERCEL_ENV: "preview" }), false);
  assert.equal(aviSkarp({ VERCEL_ENV: "preview", AVI_SKARP: "1" }), false, "förhandsbygget kan aldrig slås på");
  assert.equal(aviSkarp({ VERCEL_ENV: "development", AVI_SKARP: "1" }), false);
  assert.equal(aviSkarp({}), false, "en lokal körning är torr");
  assert.equal(aviSkarp({ AVI_SKARP: "1" }), true, "utom provet mot den låtsade Wix (tools/avikon-prov)");
});

test("anspråkets kanal bär radens id", () => {
  assert.equal(aviKanal("abc-123"), "avi-mejl:abc-123");
  assert.notEqual(aviKanal("a"), aviKanal("b"));
});

test("☠️ cronen: mottagaren ur spårningen, behörighet, torr utanför produktionen och larm", () => {
  const kod = readFileSync(new URL("../app/api/cron/avier/route.ts", import.meta.url), "utf8");
  assert.match(kod, /aviBehorig\(request\.headers\.get\("authorization"\), process\.env\)/);
  assert.match(kod, /to: mapping\.customer_email/, "mottagaren kommer bara ur FyndplatsSparning");
  assert.doesNotMatch(kod, /to: (avi|rad|g)\./, "aldrig en adress ur raden");
  const torr = kod.indexOf("aviSkarp(process.env)");
  assert.ok(torr > 0 && torr < kod.indexOf("avier.ta("), "torr-grenen kommer före första tagningen");
  assert.match(kod, /claimDeliveryNotification\(nummer, avi\.status, aviKanal\(id\)/);
  assert.match(kod, /skickaOpsMejl\(larm\.amne, larm\.text\)/);
  // Sista hämtdagen går till mallen, och ett utelämnat datum står i utfallet.
  assert.match(kod, /pickupDeadline: avi\.sistaHamtdag,/);
  assert.match(kod, /utan sista hämtdag: \$\{avi\.sistaHamtdagUtelamnad\}/);
});

test("avimejlet: kort ämne, en knapp och transportören en gång (emails/delivery-notification.tsx)", () => {
  const mall = readFileSync(new URL("../emails/delivery-notification.tsx", import.meta.url), "utf8");
  assert.match(mall, /return pickupCode \? `Ditt paket kan hämtas – kod \$\{pickupCode\}` : "Ditt paket kan hämtas";/);
  // Avin, och sedan 2026-12-03 den misslyckade leveransen, med en länk: en knapp som säger vems sida den öppnar.
  assert.match(mall, /const knappHosBudet = \(arAvi \|\| arPaminnelse \|\| status === "delivery_failed"\) && Boolean\(pickupUrl\);/);
  assert.match(mall, /\{knappHosBudet \? `Visa hos \$\{lankensBud \?\? "transportören"\}` : "Hämta ditt paket"\}/);
  // Ingen Spåra-knapp då, och transportören under knappen bara när knappen inte redan säger vem.
  assert.match(mall, /\{trackingUrl && !knappHosBudet \? \(/);
  assert.match(mall, /\{carrier && !lankensBud \? \(/);
  assert.match(mall, /Hämta senast <strong>\{sistaDag\}<\/strong>/);
  // Sista hämtdagen visas bara på avin.
  assert.match(mall, /const sistaDag = arAvi \? pickupDeadline : undefined;/);
});

test("☠️ kan hämtas utan kod och misslyckad leverans: budets sida, rätt krav och ingen mejladress i loggen (förslag 2026-12-03)", () => {
  const mall = readFileSync(new URL("../emails/delivery-notification.tsx", import.meta.url), "utf8");
  // UPS kräver fotolegitimation och spårningsnumret (UPS egen sida), så numret står i texten.
  // Numret bara när det är ett UPS-nummer (granskningen 2026-12-03); annars legitimationen ensam.
  assert.match(mall, /sparningsnummer && arUpsNummer\(sparningsnummer\)\n\s+\? `Ta med giltig fotolegitimation och spårningsnumret \$\{sparningsnummer\.trim\(\)\.toUpperCase\(\)\} när du hämtar det\. `\n\s+: "Ta med giltig fotolegitimation när du hämtar det\. "\)/);
  assert.match(mall, /Hämta det inom 5–7 dagar, annars skickar UPS tillbaka det\./);
  assert.match(mall, /sidansBud === "UPS" \? " Ombudets adress ser du hos UPS\." : ""/);
  // DSV:s kod kommer i sms:et, inte på DSV:s sida. Adress och öppettider syns hos DSV när knappen finns.
  assert.match(mall, /DSV skickar ett sms med koden – vänta in det innan du hämtar paketet\. /);
  assert.match(mall, /Med BankID via länken i sms:et får du en QR-kod, annars visar du legitimation\./);
  assert.match(mall, /sidansBud === "DSV" \? " Ombudets adress och öppettider ser du redan nu hos DSV\." : ""/);
  assert.doesNotMatch(mall, /kod(?:en)? (?:syns|står) (?:också )?hos DSV/);
  // Den misslyckade leveransen pekar på knappen den har.
  assert.match(mall, /const sePaketet = sidansBud \? `Hos \$\{sidansBud\} ser du vad som händer nu\.` : "Följ paketet här nedanför för att se vad som händer nu\.";/);
  assert.match(mall, /const body = statusBody\(status, pickupLocation, ombudsbud, trackingNumber, lankensBud, idag, hosOmbudetSedan, arPaminnelse \? pickupDeadline : undefined\);/);

  const notis = readFileSync(new URL("./delivery-notify.ts", import.meta.url), "utf8");
  // Knappen byggs ur budet, och DSV-numret ur GLS-uppslaget, före dedup-anspråket.
  assert.match(notis, /const dsvNummer = ombudsbud === "GLS" \? \(await fetchGlsSparning\(trackingNumber\)\)\?\.sistaLedNummer : undefined;/);
  assert.match(notis, /const pickupUrl = budetsSida\(ombudsbud, trackingNumber, dsvNummer\);/);
  assert.ok(notis.indexOf("const pickupUrl = budetsSida(") < notis.indexOf("await claimDeliveryNotification("), "länken byggs före anspråket");
  // Loggen bär ordernumret, aldrig kundens mejladress.
  assert.match(notis, /notis skickad: \$\{trackingNumber\} → order \$\{mottagare\.order_id \?\? "utan order"\}/);
  assert.doesNotMatch(notis, /console\.[a-z]+\([^)]*customer_email/);
});
