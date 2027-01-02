import { test } from "node:test";
import assert from "node:assert/strict";
import { iHold } from "./i-hold.ts";

test("en lang liste tages i hold, så browseren når at svare imellem", () => {
  const koe: (() => void)[] = [];
  const gjort: number[] = [];
  iHold(Array.from({ length: 45 }, (_, i) => i), 20, (n) => gjort.push(n), (f) => void koe.push(f));
  assert.equal(gjort.length, 20, "det første hold med det samme: det er det øverste på siden");
  koe.shift()!();
  assert.equal(gjort.length, 40);
  koe.shift()!();
  assert.deepEqual(gjort, Array.from({ length: 45 }, (_, i) => i));
  assert.equal(koe.length, 0);
});

test("en kort eller tom liste venter ikke på noget", () => {
  const koe: (() => void)[] = [];
  let n = 0;
  iHold([1, 2], 20, () => n++, (f) => void koe.push(f));
  iHold([], 20, () => n++, (f) => void koe.push(f));
  assert.equal(n, 2);
  assert.equal(koe.length, 0);
});
