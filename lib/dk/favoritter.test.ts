import { test } from "node:test";
import assert from "node:assert/strict";
import { laes, MAX, skift, idListe } from "./favoritter.ts";

const id = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;

test("en vare lægges først og fjernes igen", () => {
  assert.deepEqual(skift([id(1)], id(2)), [id(2), id(1)]);
  assert.deepEqual(skift([id(2), id(1)], id(2)), [id(1)]);
  assert.equal(skift(Array.from({ length: MAX }, (_, i) => id(i)), id(999)).length, MAX);
  assert.equal(skift(Array.from({ length: MAX }, (_, i) => id(i)), id(999))[0], id(999));
});

test("det, der ligger i browseren, kan være hvad som helst", () => {
  assert.deepEqual(laes(JSON.stringify([id(1), id(1), "x", 3, null, id(2)])), [id(1), id(2)]);
  for (const skidt of [null, "", "{", "{}", '"a"', "5"]) assert.deepEqual(laes(skidt), []);
});

test("adressens id'er: kun rigtige, og højst så mange som listen rummer", () => {
  assert.deepEqual(idListe(`${id(1)},../x,${id(2)}`), [id(1), id(2)]);
  assert.deepEqual(idListe(null), []);
  assert.equal(idListe(Array.from({ length: 200 }, (_, i) => id(i)).join(",")).length, MAX);
});
