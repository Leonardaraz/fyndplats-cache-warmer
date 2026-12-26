import { test } from "node:test";
import assert from "node:assert/strict";
import { graenser, graenseAf, prissideTekst, stiAf, under } from "./prissider.ts";
import type { Kort } from "./katalog.ts";

const k = (id: string, pris: number, iLager = true): Kort => ({ id, adress: id, namn: id, kategori: "drivhuse", pris, fran: false, iLager });
const liste = [199, 249, 299, 399, 449, 649, 899, 1200, 1800, 2600, 3900, 5200].map((p, i) => k(`v${i}`, p));

test("en grænse er kun en side, når den skiller nok varer fra resten", () => {
  assert.deepEqual(graenser(liste), [500, 1000, 1500, 2000]);
  assert.deepEqual(graenser(liste.slice(0, 5)), []);
  assert.deepEqual(graenser(liste.map((x) => ({ ...x, iLager: false }))), []);
  assert.deepEqual(graenser([]), []);
});

test("adressen er grænsen, og kun de grænser, der findes", () => {
  assert.equal(stiAf(1500), "under-1500-kr");
  assert.equal(graenseAf("under-1500-kr"), 1500);
  for (const s of ["under-1501-kr", "under-kr", "1500", "under-1500-kr-", "under-01500-kr"]) assert.equal(graenseAf(s), null);
});

test("kun varer under prisen", () => {
  assert.deepEqual(under(liste, 500).map((x) => x.pris), [199, 249, 299, 399, 449]);
  assert.deepEqual(under([k("a", 500), k("b", 499)], 500).map((x) => x.id), ["b"]);
});

test("teksten siger prisen som en dansker læser den, og passer i Google", () => {
  const t = prissideTekst("TV-borde", liste, 1500);
  assert.equal(t.titel, "TV-borde under 1.500 kr.");
  assert.equal(t.beskrivelse, "8 TV-borde under 1.500 kr. med moms og levering. Den billigste koster 199 kr.");
  assert.ok(prissideTekst("Overtræk til havemøbler", liste, 5000).beskrivelse.length <= 155);
  assert.equal(prissideTekst("Drivhuse", liste, 500).beskrivelse.startsWith("5 drivhuse under 500 kr."), true);
});
