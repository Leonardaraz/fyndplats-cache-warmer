// Run: node --test --experimental-strip-types lib/avi-ko.test.ts
//
// Avikön (FyndplatsAvier): Claudes schemalagda körning läser transportörernas
// mejl till info@fyndplats.com och lägger en rad per avi som kunden borde ha
// fått. Cronen /api/cron/avier skickar vår egen maskade avi. Raden är indata
// från en läsning av främmande mejl, så den granskas här innan något skickas.
import test from "node:test";
import assert from "node:assert/strict";
import { AVI_MAX_FORSOK, granskaAvi, ordernummerStammer, tillatenLank } from "./avi-ko.ts";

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
  for (const nr of [undefined, "", "#10001", "10001a", "1", "12345678901"]) {
    assert.equal(granskaAvi({ ...HEL, orderNumber: nr }).ok, false, `ordernummer ${String(nr)}`);
  }
  assert.equal(granskaAvi({ ...HEL, orderNumber: 10001 }).ok, true);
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
