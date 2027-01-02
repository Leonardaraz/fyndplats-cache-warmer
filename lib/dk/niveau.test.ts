import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ordre } from "./kasse/flow.ts";
import { medlemspris } from "./medlemspris.ts";
import { medlemsniveau, REGLER_DK } from "./niveau.ts";
import { reglerFel } from "../medlem/niva.ts";

const NU = Date.parse("2027-06-01T10:00:00Z");
const ordre = (over: Partial<Ordre>): Ordre => ({ _id: "DK1", status: "trukket", sumOre: 100_000, trukketOre: 100_000, trukket: "2027-04-01T10:00:00Z", linjer: [], ...over }) as unknown as Ordre;

test("reglerne er gyldige, og alle begynder på Bronze", () => {
  assert.equal(reglerFel(REGLER_DK), null);
  assert.equal(medlemsniveau([], NU).niva.namn, "Bronze");
});

test("kun betalte køb de sidste 365 dage tæller", () => {
  const l = medlemsniveau([ordre({}), ordre({ _id: "DK2", trukketOre: 60_000 }), ordre({ _id: "DK3", status: "reserveret", trukket: undefined }), ordre({ _id: "DK4", trukket: "2026-05-01T10:00:00Z" })], NU);
  assert.equal(l.kOre, 160_000);
  assert.equal(l.niva.namn, "Sølv");
  assert.equal(l.nasta?.kvarOre, 140_000);
});

test("penge, der er givet tilbage, tæller ikke", () => {
  assert.equal(medlemsniveau([ordre({ trukketOre: 200_000, tilbagebetalt: [{ tid: "2027-04-10T10:00:00Z", ore: 80_000 }] })], NU).kOre, 120_000);
});

test("medlemsprisen er hele kroner og aldrig under gulvet", () => {
  assert.equal(medlemspris(1299, 900, 3), 1261);
  assert.equal(medlemspris(1299, 1280, 3), 1280);
  assert.equal(medlemspris(1299, 1299, 3), null);
  assert.equal(medlemspris(1299, 1500, 3), null);
  assert.equal(medlemspris(1299, null, 3), null);
  assert.equal(medlemspris(1299, 900, 0), null);
  assert.equal(medlemspris(null, 900, 3), null);
});
