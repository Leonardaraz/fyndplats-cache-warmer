import assert from "node:assert/strict";
import { test } from "node:test";
import { foerpris, tilbud } from "./tilbud.ts";

const AABNET = "2027-03-15";
const den = (d: string) => Date.parse(`${d}T12:00:00Z`);

test("en nedsættelse efter mindst 30 dage viser den laveste pris før den", () => {
  const h: [string, number][] = [["2027-03-01", 1200], ["2027-04-20", 1000]];
  assert.equal(foerpris(h, den("2027-04-20"), AABNET), 1200);
  assert.equal(foerpris(h, den("2027-04-28"), AABNET), 1200);
});

test("efter ni dage er den nye pris den normale (reglen siger højst ti)", () => {
  assert.equal(foerpris([["2027-03-01", 1200], ["2027-04-20", 1000]], den("2027-04-29"), AABNET), null);
});

test("☠️ førprisen er den LAVESTE i de 30 dage, ikke den seneste og ikke den højeste", () => {
  assert.equal(foerpris([["2027-03-01", 1100], ["2027-04-01", 1400], ["2027-04-20", 900]], den("2027-04-21"), AABNET), 1100);
  assert.equal(foerpris([["2027-03-01", 900], ["2027-04-10", 1400], ["2027-04-20", 1000]], den("2027-04-21"), AABNET), null, "op og ned igen er ikke et tilbud");
});

test("☠️ intet tilbud, før butikken har været åben i 30 dage, eller når minderne er kortere", () => {
  assert.equal(foerpris([["2027-01-01", 1200], ["2027-04-10", 1000]], den("2027-04-11"), AABNET), null);
  assert.equal(foerpris([["2027-04-05", 1200], ["2027-04-20", 1000]], den("2027-04-21"), AABNET), null);
  assert.equal(foerpris([["2027-03-01", 1200], ["2027-04-20", 1000]], den("2027-04-21"), null), null);
});

test("en lille ændring er ikke et tilbud, og en højere pris heller ikke", () => {
  assert.equal(foerpris([["2027-03-01", 1200], ["2027-04-20", 1170]], den("2027-04-21"), AABNET), null);
  assert.equal(foerpris([["2027-03-01", 1200], ["2027-04-20", 1300]], den("2027-04-21"), AABNET), null);
  assert.equal(foerpris([["2027-03-01", 1200]], den("2027-04-21"), AABNET), null);
  assert.equal(foerpris(undefined, den("2027-04-21"), AABNET), null);
});

test("sænkes prisen igen inden for de dage, tælles der fra den første nedsættelse", () => {
  const h: [string, number][] = [["2027-03-01", 1200], ["2027-04-20", 1000], ["2027-04-25", 900]];
  assert.equal(foerpris(h, den("2027-04-26"), AABNET), 1000);
  assert.equal(foerpris(h, den("2027-05-03"), AABNET), 1000);
  assert.equal(foerpris(h, den("2027-05-04"), AABNET), null);
});

test("tilbudssiden: kun varer med førpris, der kan købes, og den største besparelse først", () => {
  const k = (id: string, pris: number, foer?: number, iLager = true) => ({ id, adress: id, namn: id, kategori: "borde", pris, fran: false, iLager, ...(foer ? { foer } : {}) });
  assert.deepEqual(tilbud([k("lidt", 900, 1000), k("meget", 500, 1000), k("uden", 500), k("udsolgt", 100, 1000, false)]).map((x) => x.id), ["meget", "lidt"]);
});
