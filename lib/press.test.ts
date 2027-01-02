// Artiklarna om Fyndplats på Om oss (Leonards ja 2027-01-02).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PRESS, pressFor } from "./press.ts";

const las = (...del: string[]) => readFileSync(join(import.meta.dirname, "..", ...del), "utf8");
const SIDA = las("app", "omoss", "page.tsx");
const CSS = las("app", "globals.css");

test("varje artikel har tidning, rubrik, datum och en säker adress utan spårning", () => {
  assert.ok(PRESS.length >= 4);
  for (const a of PRESS) {
    assert.ok(a.tidning && a.rubrik.length > 15, a.url);
    assert.match(a.datum, /^\d{4}-\d{2}-\d{2}$/, a.url);
    const u = new URL(a.url);
    assert.equal(u.protocol, "https:", a.url);
    assert.equal(u.search + u.hash, "", `${a.url} bär frågetecken eller ankare`);
  }
  assert.equal(new Set(PRESS.map((a) => a.url)).size, PRESS.length, "samma artikel två gånger");
});

test("nyast först, och kundens eget språk före det andra", () => {
  const svenska = pressFor("sv");
  assert.equal(svenska.length, PRESS.length);
  assert.equal(svenska.at(-1)?.sprak, "da", "den danska artikeln står sist i den svenska butiken");
  assert.equal(pressFor("da")[0].sprak, "da", "och först i den danska");
  for (const sprak of ["sv", "da"] as const) {
    const lista = pressFor(sprak).filter((a) => a.sprak === sprak).map((a) => a.datum);
    assert.deepEqual(lista, [...lista].sort().reverse());
  }
});

test("sidan visar artiklarna ur listan, med språket utsatt och utan att dölja länken för Google", () => {
  assert.match(SIDA, /pressFor\("sv"\)/);
  const bit = SIDA.slice(SIDA.indexOf("om-press"), SIDA.indexOf("om-sortiment"));
  assert.match(bit, /href=\{a\.url\}/);
  assert.match(bit, /target="_blank" rel="noopener"/);
  assert.match(bit, /lang=\{a\.sprak/, "en dansk rubrik ska läsas upp på danska");
  assert.doesNotMatch(bit, /nofollow/);
});

test("fyra artiklar fyller raden i varje bredd: fyra, två och en i bredd", () => {
  const kolumner = [...CSS.matchAll(/\.om-press-grid\{[^}]*grid-template-columns:([^;}]+)/g)].map((m) => m[1].trim());
  assert.deepEqual(kolumner, ["repeat(4,1fr)", "repeat(2,1fr)", "1fr"]);
});

test("den danska butiken visar samma lista, med den danska artikeln först", () => {
  const dansk = las("app", "(dk)", "om-os", "page.dk.tsx");
  assert.match(dansk, /pressFor\("da"\)/);
  assert.match(dansk, /href=\{p\.url\} target="_blank" rel="noopener"/);
  assert.match(dansk, /lang=\{p\.sprak\}/);
});
