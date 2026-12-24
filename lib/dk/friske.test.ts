import { test } from "node:test";
import assert from "node:assert/strict";
import { stierAtForny } from "./friske.ts";
import type { Kategorirad, Vararad } from "./katalog.ts";

const varor = new Map([["p", { adress: "bord", kategori: "borde" } as Vararad], ["q", { adress: "stol", kategori: "stole" } as Vararad]]);
const kategorier = new Map([["borde", { _id: "borde", avdelning: "moebler", varor: ["p", "q"] } as Kategorirad], ["stole", { _id: "stole", avdelning: "moebler", varor: ["q"] } as Kategorirad], ["have", { _id: "have", avdelning: null, varor: [] } as unknown as Kategorirad]]);

test("ändrat pris: varans sida, alla dess kategorier, avdelningen och startsidan", () => {
  assert.deepEqual(stierAtForny({ varor, kategorier }, { varer: ["q"], kategorier: [], alt: false }), ["/", "/kategori/borde", "/kategori/moebler", "/kategori/stole", "/produkt/stol"]);
});

test("ändrad kategori: dess sida och avdelningen", () => {
  assert.deepEqual(stierAtForny({ varor, kategorier }, { varer: [], kategorier: ["stole"], alt: false }), ["/kategori/moebler", "/kategori/stole"]);
});

test("ändrat läge eller väldigt många ändringar: allt", () => {
  assert.equal(stierAtForny({ varor, kategorier }, { varer: [], kategorier: [], alt: true }), "alt");
  assert.equal(stierAtForny({ varor, kategorier }, { varer: Array.from({ length: 201 }, (_, i) => `x${i}`), kategorier: [], alt: false }), "alt");
  assert.deepEqual(stierAtForny({ varor, kategorier }, { varer: [], kategorier: [], alt: false }), []);
});
