import { test } from "node:test";
import assert from "node:assert/strict";
import { kategoribilleder, menyAv, menyBilder } from "./menu.ts";
import { MENUVALG } from "./menubilleder.ts";
import { MENY_BILD_VAL } from "../meny-bild-val.ts";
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

/** Vare 1 hedder "sv-1" i Sverige. Kategorierna uden avdelning er afdelinger. */
const butik = (listor: [string, Kort[]][], afdelinger: string[] = ["have"]) => ({
  listor: new Map(listor),
  varor: new Map(listor.flatMap(([, l]) => l.map((x) => [x.id, { svenskAdress: `sv-${x.id}` }] as const))),
  kategorier: new Map(listor.map(([id]) => [id, { ...kat(id), avdelning: afdelinger.includes(id) ? null : "have" }] as const)),
}) as unknown as Parameters<typeof menyBilder>[0];
const paaLager = (id: string, bild: string) => ({ ...kort(id, bild), iLager: true });

test("varje menypunkt får ett eget foto så långt det går", () => {
  const k = butik([["have", [kort("1", "f1"), kort("2", "f2")]], ["a", [kort("1", "f1"), kort("2", "f2")]], ["b", [kort("1", "f1")]], ["c", [kort("3")]]]);
  assert.deepEqual(menyBilder(k), { have: "f1", a: "f2", b: "f1" });
});

test("et billede, vi har set på, går før den første vare, og vores egne valg går først", () => {
  const varer = [paaLager("1", "f1"), paaLager("2", "f2"), paaLager("3", "f3")];
  const k = butik([["a", varer]]);
  assert.deepEqual(menyBilder(k, { afdelinger: {}, gode: [new Set(["sv-2"])] }), { a: "f2" });
  assert.deepEqual(menyBilder(k, { afdelinger: {}, gode: [new Set(["sv-3"]), new Set(["sv-2"])] }), { a: "f3" });
});

test("afdelingen får sit eget billede, og ingen kategori tager det", () => {
  const varer = [paaLager("1", "f1"), paaLager("2", "f2")];
  const k = butik([["a", varer], ["have", varer]]);
  assert.deepEqual(menyBilder(k, { afdelinger: { have: "sv-1" }, gode: [new Set(["sv-1"])] }), { have: "f1", a: "f2" });
});

test("et valg, der er udsolgt eller væk, falder tilbage på listen", () => {
  const k = butik([["a", [paaLager("1", "f1"), kort("2", "f2")]], ["have", [paaLager("4", "f4")]]]);
  assert.deepEqual(menyBilder(k, { afdelinger: { have: "sv-9" }, gode: [new Set(["sv-2"])] }), { a: "f1", have: "f4" });
});

test("menuens valg: hver afdeling har sit eget, og det er ikke også et valg for en kategori", () => {
  const { afdelinger, gode } = MENUVALG;
  assert.equal(Object.keys(afdelinger).length, 11);
  assert.equal(new Set(Object.values(afdelinger)).size, Object.keys(afdelinger).length);
  for (const s of Object.values(afdelinger)) assert.ok(!gode[0].has(s), s);
  // De svenske billeder er set igennem af en person (lib/meny-bild-val.ts).
  assert.deepEqual(gode[1], new Set(Object.values(MENY_BILD_VAL)));
});

test("billederne regnes én gang pr. katalog", () => {
  const k = butik([["a", [paaLager("1", "f1")]]]);
  assert.equal(kategoribilleder(k), kategoribilleder(k));
  assert.deepEqual(kategoribilleder(k), { a: "f1" });
});
