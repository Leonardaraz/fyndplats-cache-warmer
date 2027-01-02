import { test } from "node:test";
import assert from "node:assert/strict";
import { INGEN } from "./filter.ts";
import { gemValg, glemValg, laesValg } from "./listelage.ts";

const lager = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

test("filtret og sorteringen står der igen, når kunden går tilbage til listen", () => {
  const s = lager();
  const v = { valg: { lav: 500, hoj: 2000, farver: ["sort"], mat: ["træ"], lager: true }, orden: "billigst" as const };
  gemValg(s, "/kategori/borde", v);
  assert.deepEqual(laesValg(s, "/kategori/borde"), v);
  assert.equal(laesValg(s, "/kategori/stole"), null, "hver liste for sig");
  glemValg(s, "/kategori/borde");
  assert.equal(laesValg(s, "/kategori/borde"), null);
});

test("det gemte fylder intet, når der ikke er valgt noget", () => {
  const s = lager();
  gemValg(s, "/a", { valg: { ...INGEN, farver: ["sort"] }, orden: "anbefalet" });
  gemValg(s, "/a", { valg: INGEN, orden: "anbefalet" });
  assert.equal(s.m.size, 0);
});

test("☠️ noget, der ikke er vores, giver et tomt valg og aldrig en fejl", () => {
  const s = lager();
  for (const raa of ["", "{", "null", "[]", '{"valg":{"farver":"sort"},"orden":"billigst"}', '{"valg":{"farver":[1],"mat":[],"lager":true},"orden":"x"}', '{"valg":null}']) {
    s.m.set("dk-liste:/a", raa);
    assert.equal(laesValg(s, "/a"), null, raa);
  }
  const lukket = { getItem: () => { throw new Error("privat"); }, setItem: () => { throw new Error("fuldt"); }, removeItem: () => { throw new Error("privat"); } };
  assert.equal(laesValg(lukket, "/a"), null);
  gemValg(lukket, "/a", { valg: { ...INGEN, lager: true }, orden: "dyrest" });
  glemValg(lukket, "/a");
});
