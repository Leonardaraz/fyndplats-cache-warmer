import { test } from "node:test";
import assert from "node:assert/strict";
import { betalsaetNavn, mobilnavn, mobilnavnLangt } from "./betalsaet.ts";

test("MobilePay byter namn till Vipps den 12 januari 2027", () => {
  assert.equal(mobilnavn(new Date("2027-01-11T22:59:59Z")), "MobilePay");
  assert.equal(mobilnavn(new Date("2027-01-11T23:00:00Z")), "Vipps");
  assert.equal(mobilnavnLangt(new Date("2027-03-15T10:00:00Z")), "Vipps (tidligere MobilePay)");
});

test("betalsättens namn", () => {
  const nu = new Date("2027-03-15T10:00:00Z");
  assert.deepEqual([["card"], ["card", "apple_pay"], ["card", "google_pay"], ["mobilepay"], ["klarna"], ["link"]].map(([t, p]) => betalsaetNavn(t, p, nu)), ["Kort", "Apple Pay", "Google Pay", "Vipps", "Klarna", null]);
});
