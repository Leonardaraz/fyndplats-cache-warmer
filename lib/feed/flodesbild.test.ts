// Run: node --test --experimental-strip-types lib/feed/flodesbild.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { flodesbild, FLODESBILD } from "./flodesbild.ts";

const W = "https://static.wixstatic.com/media/";
const MILJO = `${W}b379ce_6ee9e3c2219143b3a13cd8f6649138b0~mv2.jpg/v1/fit/w_1600,h_1600,q_90/file.jpg`;
const TREDJE = `${W}b379ce_8a39b6a6a5ae47dbb6dd116af04fe41e~mv2.jpeg`;

test("en vara vars huvudbild Google nekar skickas med en annan av sina egna bilder", () => {
  // Utan storlek i adressen, som alla andra huvudbilder i flödet.
  assert.equal(flodesbild("tackt-kattlada-xxl", [TREDJE, MILJO]), `${W}b379ce_6ee9e3c2219143b3a13cd8f6649138b0~mv2.jpg`);
});

test("andra varor behåller sin huvudbild", () => {
  assert.equal(flodesbild("en-annan-vara", [MILJO, TREDJE]), undefined);
});

test("finns bilden inte kvar i galleriet står huvudbilden kvar", () => {
  assert.equal(flodesbild("tackt-kattlada-xxl", [TREDJE]), undefined);
});

test("listan är kort, och flödet läser den före variantens och varans bild", () => {
  assert.ok(Object.keys(FLODESBILD).length <= 10, "många varor med fel huvudbild ska få en ny bild i butiken i stället");
  assert.match(readFileSync(new URL("../../app/feed/google.xml/route.ts", import.meta.url), "utf8"), /const image: string = flodesbild\([^)]*\) \|\| bildForVariant\(/);
});
