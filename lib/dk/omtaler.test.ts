import { test } from "node:test";
import assert from "node:assert/strict";
import { snitTekst, tillBetyg, tillOmtaler, tillSum, tillSvenske } from "./omtaler.ts";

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

test("betyget for hvert vare-id kommer fra motorens svar, og et underligt svar giver ingen", () => {
  const b = tillBetyg({ ok: true, betyg: { a: { antal: 12, snitt: 4.66 }, b: { antal: 0, snitt: 0 }, c: { antal: 3 } } });
  assert.deepEqual([...b], [["a", { antal: 12, snit: 4.7 }]]);
  for (const j of [null, {}, { betyg: [] }, { error: "x" }]) assert.equal(tillBetyg(j).size, 0);
});

test("☠️ de svenske omtaler: kun initialer, billeder fra vores eget lager, og ikke dem, der er oversat", () => {
  const r = (id: string, over = {}) => ({ reviewIdAE: id, rating: 4, text: "Bra bord.", displayName: "E.B.", date: "2025-10-31", imageUrls: ["https://static.wixstatic.com/media/abc_1~mv2.jpg/v1/fit/w_1/x.jpg", "https://evil.example/x.jpg"], ...over });
  const l = tillSvenske({ reviews: [r("1"), r("2"), r("3", { displayName: "Verifierad köpare" }), r("4", { text: " " })] }, new Set(["2"]));
  assert.deepEqual(l.map((x) => x.navn), ["E.B.", "Køber"]);
  assert.deepEqual(l[0], { navn: "E.B.", stjerner: 4, tekst: "Bra bord.", dato: "2025-10-31", billeder: [{ id: "abc_1~mv2.jpg", b: 96, h: 96 }] });
  assert.deepEqual(tillSvenske(null, new Set()), []);
});
