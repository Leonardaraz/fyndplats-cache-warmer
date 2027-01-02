import { test } from "node:test";
import assert from "node:assert/strict";
import { kurvlink, laesKurvlink } from "./kurvlink.ts";

const V = "0c1d2e3f-1111-4222-8333-444455556666";
const T = "9a8b7c6d-1111-4222-8333-444455556666";

test("varerne i linket kommer tilbage i kurven", () => {
  const linjer = [{ v: V, t: T, n: 2 }, { v: T, t: null, n: 1 }];
  const sti = kurvlink(linjer);
  assert.match(sti, /^\/kurv#laeg=[A-Za-z0-9~!-]+$/);
  assert.deepEqual(laesKurvlink(sti.slice(sti.indexOf("#"))), linjer);
});

test("et mailprogram, der omskriver tegnene, ødelægger ikke linket", () => {
  assert.deepEqual(laesKurvlink(`#laeg=${V}%7E${T}%7E2%21${T}%7E%7E1`), [{ v: V, t: T, n: 2 }, { v: T, t: null, n: 1 }]);
  assert.deepEqual(laesKurvlink("#laeg=%E0%A4%A"), []);
});

test("☠️ et ødelagt eller lavet link giver ingen underlige varer", () => {
  for (const x of ["", "#a=1", "#laeg=", "#laeg=~~", "#laeg=a", `#laeg=${V}~${T}~0`, `#laeg=${V}~${T}~-1`, `#laeg=${V}~${T}~x`, "#laeg=<b>~~1", `#laeg=${"a".repeat(80)}~~1`]) assert.deepEqual(laesKurvlink(x), [], x);
  assert.deepEqual(laesKurvlink(`#laeg=${V}~~999`), [{ v: V, t: null, n: 20 }]);
  assert.equal(laesKurvlink(`#laeg=${Array(60).fill(`${V}~~1`).join("!")}`).length, 40);
});
