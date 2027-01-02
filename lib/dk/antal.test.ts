import assert from "node:assert/strict";
import { test } from "node:test";
import { antalKategorier, antalVarer } from "./antal.ts";

test("en er ental, og resten er flertal med punktum ved tusind", () => {
  assert.deepEqual([0, 1, 2, 2052].map(antalVarer), ["0 varer", "1 vare", "2 varer", "2.052 varer"]);
  assert.deepEqual([1, 335].map(antalKategorier), ["1 kategori", "335 kategorier"]);
});
