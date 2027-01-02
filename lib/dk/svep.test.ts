import { test } from "node:test";
import assert from "node:assert/strict";
import { svepRetning } from "./svep.ts";

const fra = { x: 200, y: 400 };
test("et vandret træk bladrer: mod venstre er næste, mod højre er forrige", () => {
  assert.equal(svepRetning(fra, { x: 120, y: 410 }), 1);
  assert.equal(svepRetning(fra, { x: 290, y: 380 }), -1);
});
test("et tryk, et lille ryk og rulning op og ned bladrer ikke", () => {
  assert.equal(svepRetning(fra, fra), 0);
  assert.equal(svepRetning(fra, { x: 170, y: 402 }), 0);
  assert.equal(svepRetning(fra, { x: 140, y: 250 }), 0, "skråt opad er rulning");
});
