import { test } from "node:test";
import assert from "node:assert/strict";
import { kr, oreAv } from "./pris.ts";

test("priset skrivs som i Danmark: punkt som tusental och kr. efter", () => {
  assert.equal(kr(99), "99 kr.");
  assert.equal(kr(1419), "1.419 kr.");
  assert.equal(kr(12499), "12.499 kr.");
  assert.equal(kr(1234567), "1.234.567 kr.");
  assert.equal(kr(49.5), "49,50 kr.");
  assert.equal(kr(0), "0 kr.");
});

test("öre är heltal, och ett pris som inte är ett tal kastar", () => {
  assert.equal(oreAv(1419), 141900);
  assert.equal(oreAv(49.95), 4995);
  for (const v of [NaN, -1, Infinity]) assert.throws(() => oreAv(v));
});
