import assert from "node:assert/strict";
import { test } from "node:test";
import { naboer } from "./nabo.ts";
import type { Kort } from "./katalog.ts";

const kort = (id: string, iLager = true): Kort => ({ id, adress: id, namn: id, kategori: "k", pris: 100, fran: false, iLager });

test("forrige og næste er dem, der står ved siden af varen i kategorien", () => {
  const n = naboer([kort("a"), kort("b"), kort("c")], "b");
  assert.equal(n.forrige?.id, "a");
  assert.equal(n.naeste?.id, "c");
  assert.deepEqual([n.plads, n.antal], [2, 3]);
});

test("den første har ingen forrige, og den sidste ingen næste", () => {
  const liste = [kort("a"), kort("b")];
  assert.equal(naboer(liste, "a").forrige, undefined);
  assert.equal(naboer(liste, "b").naeste, undefined);
});

test("udsolgte varer springes over og tælles ikke med", () => {
  const n = naboer([kort("a"), kort("b", false), kort("c")], "a");
  assert.equal(n.naeste?.id, "c");
  assert.equal(n.antal, 2);
});

test("er varen selv udsolgt, fører pilen til kategoriens første vare", () => {
  const n = naboer([kort("a"), kort("c"), kort("b", false)], "b");
  assert.equal(n.forrige, undefined);
  assert.equal(n.naeste?.id, "a");
  assert.equal(n.plads, null);
});

test("en vare, der er alene i sin kategori, har ingen naboer", () => {
  assert.deepEqual(naboer([kort("a")], "a"), { plads: 1, antal: 1 });
});
