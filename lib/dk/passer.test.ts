import { test } from "node:test";
import assert from "node:assert/strict";
import type { Kort } from "./katalog.ts";
import { PASSER, passerTil } from "./passer.ts";

const kort = (id: string, kategori: string, pris: number, over: Partial<Kort> = {}): Kort => ({ id, adress: id, namn: id, kategori, pris, fran: false, iLager: true, ...over });
function butik(alle: Kort[]) {
  const listor = new Map<string, Kort[]>();
  for (const x of alle) listor.set(x.kategori, [...(listor.get(x.kategori) ?? []), x]);
  return { kort: new Map(alle.map((x) => [x.id, x] as const)), listor };
}
const bord = kort("bord", "skriveborde", 1500);
const omt = (antal: number, snit = 4.6) => ({ omt: { antal, snit } });

test("et skrivebord får en stol, og hver vare kommer fra sin egen kategori", () => {
  const b = butik([bord, kort("stol-1", "kontorstole", 900, omt(10)), kort("stol-2", "kontorstole", 800, omt(200)), kort("skab", "skuffekassetter-og-kontorskabe", 700)]);
  assert.deepEqual(passerTil(["bord"], b).map((x) => x.id), ["stol-2", "skab"]);
});

test("aldrig noget udsolgt, dyrere end varen selv, dårligt bedømt først eller allerede i kurven", () => {
  const b = butik([bord, kort("dyr", "kontorstole", 1501, omt(900)), kort("slut", "kontorstole", 500, { iLager: false, ...omt(900) }), kort("skidt", "kontorstole", 500, omt(900, 3.1)), kort("god", "kontorstole", 500, omt(5))]);
  assert.deepEqual(passerTil(["bord"], b).map((x) => x.id), ["god"]);
  assert.deepEqual(passerTil(["bord", "god"], b).map((x) => x.id), []);
});

test("en billig vare må få forslag op til 300 kr.", () => {
  const b = butik([kort("lille", "skriveborde", 99), kort("stol", "kontorstole", 299), kort("dyr", "skuffekassetter-og-kontorskabe", 301)]);
  assert.deepEqual(passerTil(["lille"], b).map((x) => x.id), ["stol"]);
});

test("flere varer i kurven deler pladserne, og der er højst tre", () => {
  const b = butik([bord, kort("seng", "sengerammer", 2000), ...["kontorstole", "skuffekassetter-og-kontorskabe", "kontortilbehoer", "sengeborde", "kommoder"].map((k) => kort(k, k, 400))]);
  const f = passerTil(["bord", "seng"], b);
  assert.equal(f.length, 3);
  assert.deepEqual(f.slice(0, 2).map((x) => x.kategori), ["kontorstole", "sengeborde"]);
});

test("en ukendt vare eller en kategori uden regel giver ingen forslag", () => {
  assert.deepEqual(passerTil(["findes-ikke"], butik([bord])), []);
  assert.deepEqual(passerTil(["x"], butik([kort("x", "findes-ikke", 100)])), []);
  assert.deepEqual(passerTil([], butik([bord])), []);
});

test("reglerne er rigtige adresser, og ingen kategori foreslår sig selv", () => {
  assert.ok(PASSER.size > 100);
  for (const [fra, til] of PASSER) {
    for (const s of [fra, ...til]) assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(!til.includes(fra), fra);
    assert.equal(new Set(til).size, til.length, fra);
  }
});
