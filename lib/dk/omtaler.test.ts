import { test } from "node:test";
import assert from "node:assert/strict";
import { snitTekst, tillOmtaler, tillSum } from "./omtaler.ts";

const o = (over = {}) => ({ n: "M.K.", b: 5, t: "Dejlig stol.", d: "2026-05-02", ...over });

test("omtaler: dem med foto først, så de nyeste", () => {
  const r = { _id: "a", omtaler: [o({ d: "2026-01-01" }), o({ d: "2026-06-01" }), o({ d: "2025-01-01", i: [{ id: "x.jpg", b: 10, h: 10 }] })] };
  assert.deepEqual(tillOmtaler(r).map((x) => x.dato), ["2025-01-01", "2026-06-01", "2026-01-01"]);
  assert.equal(tillOmtaler(r)[0].billeder.length, 1);
});

test("en omtale uden tekst eller med et umuligt antal stjerner vises ikke", () => {
  assert.deepEqual(tillOmtaler({ omtaler: [o({ t: " " }), o({ b: 0 }), o({ b: 6 }), o({ b: "5" }), null, 3] }), []);
  assert.deepEqual(tillOmtaler(null), []);
  assert.equal(tillOmtaler({ omtaler: [o({ n: "Mette Hansen", d: "i går" })] })[0].navn, "Køber");
});

test("summen til kortet: antal og snit, og kun når der er nogen", () => {
  assert.deepEqual(tillSum({ _id: "a", antal: 12, snit: 4.66 }), { antal: 12, snit: 4.7 });
  for (const r of [{ antal: 0, snit: 5 }, { antal: 3 }, { antal: 2.5, snit: 4 }, { antal: 3, snit: 7 }, null]) assert.equal(tillSum(r), null);
  assert.equal(snitTekst(4.7), "4,7");
  assert.equal(snitTekst(5), "5,0");
});
