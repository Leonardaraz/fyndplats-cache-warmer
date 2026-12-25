import assert from "node:assert/strict";
import { test } from "node:test";
import { ELAFFALD } from "./elaffald.ts";
import { tillVara } from "./rader.ts";

const rad = { _id: "1", namn: "Lampe", adress: "lampe", aktiv: true, varianter: [{ id: "x", val: [] }], bilder: [{ id: "b.jpg", b: 10, h: 10 }] };

test("en vare med el eller batterier er mærket, og de andre er ikke", () => {
  assert.equal(tillVara({ ...rad, el: true })?.el, true);
  assert.equal(tillVara(rad)?.el, undefined);
  assert.equal(tillVara({ ...rad, el: "ja" })?.el, undefined);
});

// Elektronikaffaldsbekendtgørelsen § 52, stk. 1, nr. 1–5.
test("teksten siger de fem ting, loven kræver", () => {
  const t = ELAFFALD.join(" ");
  for (const krav of [/skadelige for mennesker og miljø/, /afleveres? (?:for sig|dem gratis)|Aflever dem gratis/, /ikke smides ud sammen med det almindelige affald/, /genbrugsplads/, /overkrydsede skraldespand/]) assert.match(t, krav);
});
