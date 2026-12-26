import { test } from "node:test";
import assert from "node:assert/strict";
import { menyAv, menyBilder } from "./menu.ts";
import type { Kort } from "./katalog.ts";

const kort = (id: string, bild?: string) => ({ id, ...(bild ? { bild: { id: bild, b: 1, h: 1 } } : {}) }) as Kort;
const kat = (id: string) => ({ _id: id, namn: id.toUpperCase(), avdelning: "x", ordning: 1, titel: "", beskrivning: "", varor: [] });

test("menyn visar bara kategorier och avdelningar med varor", () => {
  const k = {
    avdelningar: [
      { ...kat("have"), avdelning: null, kategorier: [kat("a"), kat("b")] },
      { ...kat("tom"), avdelning: null, kategorier: [kat("c")] },
    ],
    listor: new Map([["a", [kort("1")]], ["b", []], ["c", []]]),
  };
  assert.deepEqual(menyAv(k), [{ adresse: "have", navn: "HAVE", kategorier: [{ adresse: "a", navn: "A" }] }]);
});

test("varje menypunkt får ett eget foto så långt det går", () => {
  const listor = new Map([["have", [kort("1", "f1"), kort("2", "f2")]], ["a", [kort("1", "f1"), kort("2", "f2")]], ["b", [kort("1", "f1")]], ["c", [kort("3")]]]);
  assert.deepEqual(menyBilder({ listor }), { have: "f1", a: "f2", b: "f1" });
});
