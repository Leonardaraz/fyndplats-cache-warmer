import { test } from "node:test";
import assert from "node:assert/strict";
import { attAnmaela, stierAtForny } from "./friske.ts";
import type { Kategorirad, Kort, Vararad } from "./katalog.ts";

const varor = new Map([["p", { adress: "bord", kategori: "borde" } as Vararad], ["q", { adress: "stol", kategori: "stole" } as Vararad]]);
const kategorier = new Map([["borde", { _id: "borde", avdelning: "moebler", varor: ["p", "q"] } as Kategorirad], ["stole", { _id: "stole", avdelning: "moebler", varor: ["q"] } as Kategorirad], ["have", { _id: "have", avdelning: null, varor: [] } as unknown as Kategorirad]]);

test("ändrat pris: varans sida, alla dess kategorier, avdelningen och startsidan", () => {
  assert.deepEqual(stierAtForny({ varor, kategorier }, { varer: ["q"], kategorier: [], alt: false }), ["/", "/kategori/borde", "/kategori/moebler", "/kategori/stole", "/produkt/stol", "/tilbud"]);
});

test("varans egen kategori räknas också när den inte står i kategorins lista", () => {
  const utan = new Map([["stole", { _id: "stole", avdelning: "moebler", varor: [] } as unknown as Kategorirad]]);
  assert.deepEqual(stierAtForny({ varor, kategorier: utan }, { varer: ["q"], kategorier: [], alt: false }), ["/", "/kategori/moebler", "/kategori/stole", "/produkt/stol", "/tilbud"]);
});

test("ändrad kategori: dess sida, avdelningen, startsidan och alla kategorier", () => {
  assert.deepEqual(stierAtForny({ varor, kategorier }, { varer: [], kategorier: ["stole"], alt: false }), ["/", "/kategori/moebler", "/kategori/stole", "/kategorier"]);
});

test("ändrat läge eller väldigt många ändringar: allt", () => {
  assert.equal(stierAtForny({ varor, kategorier }, { varer: [], kategorier: [], alt: true }), "alt");
  assert.equal(stierAtForny({ varor, kategorier }, { varer: Array.from({ length: 2001 }, (_, i) => `x${i}`), kategorier: [], alt: false }), "alt");
  assert.deepEqual(stierAtForny({ varor, kategorier }, { varer: [], kategorier: [], alt: false }), []);
  // Några hundra ändrade varor är en vanlig dag: bara deras sidor byggs om.
  assert.notEqual(stierAtForny({ varor, kategorier }, { varer: Array.from({ length: 900 }, (_, i) => `x${i}`), kategorier: [], alt: false }), "alt");
});

test("temasidan byggs om när en vara i en av dess kategorier ändras", () => {
  const med = new Map([...kategorier, ["kontor", { _id: "kontor", avdelning: "tema", varor: [], samler: ["borde", "stole"] } as unknown as Kategorirad], ["jul", { _id: "jul", avdelning: "tema", varor: [], samler: ["lys"] } as unknown as Kategorirad]]);
  const s = stierAtForny({ varor, kategorier: med }, { varer: ["q"], kategorier: [], alt: false });
  assert.ok(s.includes("/kategori/kontor") && s.includes("/kategori/tema") && !s.includes("/kategori/jul"));
  assert.ok(stierAtForny({ varor, kategorier: med }, { varer: [], kategorier: ["stole"], alt: false }).includes("/kategori/kontor"));
});

test("prissidorna och tilbudssidan följer med", () => {
  const kort = (pris: number, i: number) => ({ id: `${pris}-${i}`, pris, iLager: true }) as Kort;
  // Sex varor under 500 kr. och sex över: bara gränserna som skiljer dem åt har en sida.
  const listor = new Map([["stole", [...Array.from({ length: 6 }, (_, i) => kort(400, i)), ...Array.from({ length: 6 }, (_, i) => kort(1200, i))]]]);
  const s = stierAtForny({ varor, kategorier, listor }, { varer: ["q"], kategorier: [], alt: false }) as string[];
  assert.deepEqual(s.filter((x) => x.startsWith("/kategori/stole/")), ["/kategori/stole/under-1000-kr", "/kategori/stole/under-500-kr"]);
  assert.ok(s.includes("/tilbud"));
});

test("ett fynd som skiftat pris: varans sida, fyndsidan och startsidan, inte kategorierna", () => {
  assert.deepEqual(stierAtForny({ varor, kategorier }, { varer: [], kategorier: [], alt: false, fund: ["q", "finns inte"] }), ["/", "/dagens-fund", "/produkt/stol"]);
});

test("en ny varas sida byggs om, för en sida som inte fanns kan vara sparad som 404", () => {
  assert.ok(stierAtForny({ varor, kategorier }, { varer: ["ny"], kategorier: [], alt: false, adresser: ["ny-stol"] }).includes("/produkt/ny-stol"));
});

test("Bing får besked om nye tekster, og kun om sider, der må findes", () => {
  const sider = ["/", "/produkt/bord", "/produkt/stol", "/kategori/borde"];
  const a = { alt: false, varor: [{ _id: "1", adress: "bord" }, { _id: "2", adress: "skjult" }], kategorier: [{ _id: "borde" }] };
  assert.deepEqual(attAnmaela(sider, a), ["/produkt/bord", "/kategori/borde"]);
  assert.deepEqual(attAnmaela(sider, { ...a, alt: true }), sider);
  assert.deepEqual(attAnmaela([], { ...a, alt: true }), [], "butikken er stængt");
});
