// lib/shipping.test.ts
//
// Run with: `pnpm test` (node --test --experimental-strip-types).
//
// Vaktar fraktregeln som varukorgen, produktsidans JSON-LD och produktflödet
// delar (fraktKr). Wix-kassans egen regel (Frakt & leverans → Sverige) ska
// stå på samma gräns, se kommentaren i lib/shipping.ts.
import test from "node:test";
import assert from "node:assert/strict";
import {
  DELIVERY_MAX_DAYS,
  DELIVERY_MIN_DAYS,
  FREE_SHIPPING_FROM_KR,
  HANDLING_MAX_DAYS,
  HANDLING_MIN_DAYS,
  STANDARD_SHIPPING_KR,
  TRANSIT_MAX_DAYS,
  TRANSIT_MIN_DAYS,
  FRI_FRAKT_GRANS,
  fraktKort,
  fraktKr,
} from "./shipping.ts";

test("frakten är fri från gränsen och standard under den", () => {
  assert.equal(fraktKr(FREE_SHIPPING_FROM_KR), 0);
  assert.equal(fraktKr(FREE_SHIPPING_FROM_KR + 1200), 0);
  assert.equal(fraktKr(FREE_SHIPPING_FROM_KR - 1), STANDARD_SHIPPING_KR);
  assert.equal(fraktKr(0), STANDARD_SHIPPING_KR);
});

// Raden under priset på produktkortet (Leonard 2026-12-30). Samma regel som
// kassan och produktsidan: en vara som ensam ger fri frakt säger det, annars
// står gränsen. Priset är det lägsta ("Från …"), så löftet håller för varje val.
test("kortet säger Fri frakt bara när varan ensam ger det, annars gränsen", () => {
  assert.deepEqual(fraktKort(500), { fri: true, text: "Fri frakt" });
  assert.deepEqual(fraktKort(1949), { fri: true, text: "Fri frakt" });
  assert.deepEqual(fraktKort(499), { fri: false, text: FRI_FRAKT_GRANS });
  assert.deepEqual(fraktKort(499.99), { fri: false, text: FRI_FRAKT_GRANS });
  assert.equal(FRI_FRAKT_GRANS, "Fri frakt över 499 kr");
});

test("ett okänt pris lovar aldrig fri frakt på kortet", () => {
  for (const p of [undefined, 0, -5, Number.NaN, Number.POSITIVE_INFINITY]) assert.deepEqual(fraktKort(p), { fri: false, text: FRI_FRAKT_GRANS }, String(p));
});

test("gränsen är 500 kr, så en vara för 499 kr har frakt", () => {
  assert.equal(FREE_SHIPPING_FROM_KR, 500);
  assert.equal(fraktKr(499), STANDARD_SHIPPING_KR);
  assert.equal(fraktKr(499.99), STANDARD_SHIPPING_KR);
});

// Google räknar leveransdatumet ur hanteringstid + transporttid. Summan måste
// vara samma löfte som resten av sajten visar, annars lovar sökresultatet en
// annan leveranstid än produktsidan.
test("hanteringstid och transporttid blir tillsammans leveranslöftet", () => {
  assert.equal(HANDLING_MIN_DAYS + TRANSIT_MIN_DAYS, DELIVERY_MIN_DAYS);
  assert.equal(HANDLING_MAX_DAYS + TRANSIT_MAX_DAYS, DELIVERY_MAX_DAYS);
  assert.ok(HANDLING_MIN_DAYS <= HANDLING_MAX_DAYS);
  assert.ok(TRANSIT_MIN_DAYS >= 1 && TRANSIT_MIN_DAYS <= TRANSIT_MAX_DAYS);
});
