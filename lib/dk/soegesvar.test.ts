import { test } from "node:test";
import assert from "node:assert/strict";
import { byggSokindex } from "./sok.ts";
import { forslagFor, soegeside, soegKategorier } from "./soegesvar.ts";
import type { Kategorirad, Kort } from "./katalog.ts";

const kort = (id: string, namn: string): Kort => ({ id, namn, adress: id, kategori: "hojbede", pris: 100, fran: false, iLager: true });
const kat = (_id: string, namn: string, sokord: string[] = []): Kategorirad => ({ _id, namn, avdelning: "have", ordning: 1, titel: "", beskrivning: "", varor: [], sokord });
const alla = [kort("a", "Højbed i zink"), kort("b", "Højbed i træ"), kort("c", "Drivhus")];
const butik = {
  kort: new Map(alla.map((k) => [k.id, k] as const)),
  kategorier: new Map([kat("hojbede", "Højbede"), kat("drivhuse", "Drivhuse", ["havedrivhus", "højt drivhus"]), kat("tom", "Højstole")].map((k) => [k._id, k] as const)),
  listor: new Map([["hojbede", alla.slice(0, 2)], ["drivhuse", alla.slice(2)], ["tom", []]]),
  index: byggSokindex(alla.map((k) => ({ id: k.id, namn: k.namn, kategori: "", sokord: [], val: [], iLager: true }))),
};

test("forslagene har varor, antal och kategorier", () => {
  const f = forslagFor(butik, "hoejbed", 1);
  assert.equal(f.antal, 2);
  assert.deepEqual(f.varer.map((v) => v.href), ["/produkt/a"]);
  assert.deepEqual(f.kategorier, [{ navn: "Højbede", href: "/kategori/hojbede" }]);
});

test("en kategori utan varor föreslås aldrig, och namnet går före sökorden", () => {
  assert.deepEqual(soegKategorier(butik, "høj").map((k) => k.navn), ["Højbede", "Drivhuse"]);
  assert.deepEqual(soegKategorier(butik, "h"), []);
});

test("en bred søgning viser de bedste træffere og siger hvor mange der er i alt", () => {
  const kort = new Map(Array.from({ length: 700 }, (_, i) => [`v${i}`, { id: `v${i}`, namn: `Stol ${i}` }]));
  const index = byggSokindex([...kort.values()].map((k) => ({ id: k.id, namn: k.namn, kategori: "Stole", sokord: [], val: [], iLager: true })));
  const svar = soegeside({ kort, index } as never, "stol");
  assert.equal(svar.iAlt, 700);
  assert.equal(svar.varer.length, 240);
  assert.deepEqual(soegeside({ kort, index } as never, "stol 12").varer.map((k) => k.id).includes("v12"), true);
});
