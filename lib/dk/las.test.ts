import { test } from "node:test";
import assert from "node:assert/strict";
import { danskBygge } from "./bygge.ts";
import { rattLosen } from "./las.ts";

const rad = (namn: string, losen: string) => `Basic ${Buffer.from(`${namn}:${losen}`).toString("base64")}`;

test("rätt lösenord släpps in, vilket namn som helst", () => {
  assert.equal(rattLosen(rad("leonard", "ett-langt-losenord"), "ett-langt-losenord"), true);
  assert.equal(rattLosen(rad("", "med:kolon-och-æøå"), "med:kolon-och-æøå"), true);
});

test("☠️ fel, tomt eller för kort lösenord släpper aldrig in någon", () => {
  assert.equal(rattLosen(rad("leonard", "fel"), "ett-langt-losenord"), false);
  assert.equal(rattLosen(null, "ett-langt-losenord"), false);
  assert.equal(rattLosen("Bearer ett-langt-losenord", "ett-langt-losenord"), false);
  assert.equal(rattLosen(rad("leonard", ""), ""), false);
  assert.equal(rattLosen(rad("leonard", "kort"), "kort"), false);
});

test("spärren finns i bygget bara när ett lösenord är satt", () => {
  assert.deepEqual(danskBygge({}, "").pageExtensions, ["dk.tsx", "dk.ts"]);
  assert.deepEqual(danskBygge({}, "ett-langt-losenord").pageExtensions, ["dk.tsx", "dk.ts", "las.ts"]);
});
