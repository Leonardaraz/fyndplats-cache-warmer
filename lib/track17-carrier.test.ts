// Run: node --test --experimental-strip-types lib/carrier-detect.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { detect17TrackCarrier } from "./track17.ts";

test("PostNord parcel connect: verifierat 14-siffrigt 07-nummer → PostNord Sweden (19241)", () => {
  // Det skarpa numret från order #10012 som 17TRACK inte kunde auto-detektera.
  const hint = detect17TrackCarrier("07084026870677");
  assert.ok(hint);
  assert.equal(hint.key, 19241);
});

test("UPU S10 adresserat till SE → PostNord Sweden", () => {
  const hint = detect17TrackCarrier("RR123456789SE");
  assert.ok(hint);
  assert.equal(hint.key, 19241);
});

test("gemener och whitespace normaliseras", () => {
  assert.ok(detect17TrackCarrier(" rr123456789se "));
});

test("DPD: verifierat 14-siffrigt 01-nummer → DPD (100007)", () => {
  // Ett av de två DPD-paketen i order #10051 (september 2026).
  const hint = detect17TrackCarrier("01497067378460");
  assert.ok(hint);
  assert.equal(hint.key, 100007);
});

test("okända format → null (hellre ingen gissning än fel transportör)", () => {
  assert.equal(detect17TrackCarrier("00340434123456789012"), null); // SSCC-18 — ej verifierat än
  assert.equal(detect17TrackCarrier("RR123456789CN"), null); // S10 till annat land
  assert.equal(detect17TrackCarrier(""), null);
});

test("DPD Polska: 14 siffror som börjar på 13 → PostNord Sweden (19241)", () => {
  // PostNord delar ut paketen i Sverige med samma nummer, och PostNords
  // spårning visar hela resan. 17TRACK kände inte igen två riktiga paket
  // 2026-10-27, så de registrerades aldrig. Påhittat nummer.
  const hint = detect17TrackCarrier("13123456789012");
  assert.ok(hint);
  assert.equal(hint.key, 19241);
  assert.equal(detect17TrackCarrier("1312345678901"), null); // 13 siffror
  assert.equal(detect17TrackCarrier("131234567890123"), null); // 15 siffror
});

test("11 siffror: GLS på 90, PPL på 21, resten ingen gissning (butikens 14 nummer 2026-12-02)", () => {
  // Sex GLS-nummer började på 90, två PPL-nummer på 21 och sex AliExpress-
  // nummer på 31. Förut blev alla 11 siffror PPL, och GLS-paketet i order
  // #10340 registrerades hos fel transportör. Påhittade nummer.
  assert.deepEqual(detect17TrackCarrier("90123456789"), { key: 100005, name: "GLS" });
  assert.deepEqual(detect17TrackCarrier("21012345678"), { key: 100176, name: "PPL CZ" });
  for (const nummer of ["31234567890", "12345678901", "40123456789", "9012345678", "901234567890"]) {
    assert.equal(detect17TrackCarrier(nummer), null, nummer);
  }
});

test("PPL: 11 siffror som börjar på 21 → PPL CZ (100176)", () => {
  // Ett riktigt VEVOR-paket med PPL (2026-11-07) som 17TRACK inte kunde
  // registrera utan carrier. Påhittat nummer.
  assert.deepEqual(detect17TrackCarrier("21012345678"), { key: 100176, name: "PPL CZ" });
  assert.deepEqual(detect17TrackCarrier(" 21012345678 "), { key: 100176, name: "PPL CZ" });
  assert.equal(detect17TrackCarrier("2101234567"), null); // 10 siffror
  assert.equal(detect17TrackCarrier("210123456789"), null); // 12 siffror
  assert.equal(detect17TrackCarrier("2101234567A"), null);
  // De 14-siffriga formerna är oförändrade.
  assert.equal(detect17TrackCarrier("01497067378460")?.key, 100007);
  assert.equal(detect17TrackCarrier("07084026870677")?.key, 19241);
  assert.equal(detect17TrackCarrier("13123456789012")?.key, 19241);
});

test("VEVOR från Frankrike: 14 siffror som börjar på 10 → PostNord Sweden (19241)", () => {
  // Order #10313 (2026-11-28): PostNord delar ut paketet med samma nummer och
  // hade en föravisering, men 17TRACK gissade på en annan transportör och
  // /sparning stod tom (Leonard 2026-12-02). Påhittat nummer.
  assert.deepEqual(detect17TrackCarrier("10123456789012"), { key: 19241, name: "PostNord Sweden" });
  assert.equal(detect17TrackCarrier("1012345678901"), null); // 13 siffror
  assert.equal(detect17TrackCarrier("101234567890123"), null); // 15 siffror
  assert.equal(detect17TrackCarrier("1012345678901A"), null);
  // Grannarna med 14 siffror är oförändrade.
  assert.equal(detect17TrackCarrier("11123456789012"), null);
  assert.equal(detect17TrackCarrier("12123456789012"), null);
  assert.equal(detect17TrackCarrier("01497067378460")?.key, 100007);
});
