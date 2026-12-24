import { test } from "node:test";
import assert from "node:assert/strict";
import { billederFor, findVariant, startVariant, vaerdiStatus } from "./variant.ts";
import type { Val, Variant } from "./katalog.ts";

const val: Val[] = [
  { namn: "Farve", varden: [{ namn: "Sort", bilder: [0, 1] }, { namn: "Hvid", bilder: [2] }] },
  { namn: "Mål", varden: [{ namn: "S" }, { namn: "L" }] },
];
const varianter: Variant[] = [
  { id: "a", val: ["Sort", "S"], bild: 0 },
  { id: "b", val: ["Sort", "L"], bild: 1 },
  { id: "c", val: ["Hvid", "S"], bild: 2 },
];
const lager = (id: string) => ({ a: 0, b: 2, c: 1 })[id] ?? 0;

test("startvarianten är den första som går att köpa", () => {
  assert.equal(startVariant(varianter, lager).id, "b");
  assert.equal(startVariant(varianter, () => 0).id, "a");
  assert.equal(startVariant(varianter, lager, "c").id, "c", "länken pekar ut en variant");
  assert.equal(startVariant(varianter, lager, "nej").id, "b");
});

test("ett byte behåller det andra valet, eller tar närmaste som finns", () => {
  assert.equal(findVariant(varianter, ["Sort", "L"], 0, "Hvid")!.id, "c");
  assert.equal(findVariant(varianter, ["Sort", "L"], 1, "S")!.id, "a");
  assert.equal(findVariant(varianter, ["Sort", "L"], 0, "Blå"), undefined);
});

test("varje värde säger om det går att köpa tillsammans med de andra valen", () => {
  assert.deepEqual(vaerdiStatus(varianter, ["Sort", "L"], 1, "S", lager), "udsolgt");
  assert.deepEqual(vaerdiStatus(varianter, ["Hvid", "S"], 1, "L", lager), "findes ikke");
  assert.deepEqual(vaerdiStatus(varianter, ["Sort", "L"], 1, "L", lager), "ok");
});

test("bilderna följer färgen, och en bild utan färg visas alltid", () => {
  assert.deepEqual(billederFor(4, val, ["Sort", "L"]), [0, 1, 3]);
  assert.deepEqual(billederFor(4, val, ["Hvid", "S"]), [2, 3]);
  assert.deepEqual(billederFor(2, [], []), [0, 1]);
  assert.deepEqual(billederFor(2, [{ namn: "Mål", varden: [{ namn: "S" }] }], ["S"]), [0, 1]);
});
