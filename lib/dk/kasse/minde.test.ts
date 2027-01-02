import { test } from "node:test";
import assert from "node:assert/strict";
import { FORSOEG, gemForsoeg, gemOplysninger, laesForsoeg, laesOplysninger, OPLYSNINGER } from "./minde.ts";

const lager = (start: Record<string, string> = {}) => {
  const m = new Map(Object.entries(start));
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const KUNDE = { fornavn: "Eva", efternavn: "Holm", adresse: "Testvej 1", adresse2: "", postnr: "8000", by: "Aarhus C", mejl: "eva@eksempel.dk", telefon: "20 30 40 50" };

test("forsøget husker ordren og det, kunden skrev, til betalingen er færdig", () => {
  const l = lager();
  assert.equal(laesForsoeg(l), null);
  gemForsoeg(l, { ordre: "DKABC234", noegle: "n1", kunde: KUNDE });
  assert.deepEqual(laesForsoeg(l), { ordre: "DKABC234", noegle: "n1", kunde: KUNDE });
  gemForsoeg(l, null);
  assert.equal(l.m.size, 0);
});

test("et forsøg uden oplysninger, fra før de blev gemt, virker stadig", () => {
  assert.deepEqual(laesForsoeg(lager({ [FORSOEG]: '{"ordre":"DKABC234","noegle":"n1"}' })), { ordre: "DKABC234", noegle: "n1", kunde: null });
});

test("☠️ oplysningerne bliver kun, når kunden har sat kryds, og forsvinder uden", () => {
  const l = lager();
  gemOplysninger(l, KUNDE);
  assert.deepEqual(laesOplysninger(l), KUNDE);
  gemOplysninger(l, null);
  assert.equal(laesOplysninger(l), null);
  assert.equal(l.m.has(OPLYSNINGER), false);
});

test("andet end tekst i de kendte felter kommer aldrig ind i formularen", () => {
  const l = lager({ [OPLYSNINGER]: JSON.stringify({ ...KUNDE, by: 7, fornavn: "x".repeat(500), ekstra: "y" }) });
  const k = laesOplysninger(l)!;
  assert.deepEqual(Object.keys(k).sort(), Object.keys(KUNDE).sort());
  assert.equal(k.by, "");
  assert.equal(k.fornavn.length, 120);
  for (const x of ["null", "[]", "7", "{", '"tekst"', "{}"]) assert.equal(laesOplysninger(lager({ [OPLYSNINGER]: x })), null, x);
  for (const x of ["null", "{}", '{"ordre":7,"noegle":"n"}']) assert.equal(laesForsoeg(lager({ [FORSOEG]: x })), null, x);
});

test("en browser uden lager vælter ikke kassen", () => {
  const nej = { getItem: () => { throw new Error("nej"); }, setItem: () => { throw new Error("nej"); }, removeItem: () => { throw new Error("nej"); } };
  assert.equal(laesForsoeg(nej), null);
  assert.equal(laesOplysninger(null), null);
  gemForsoeg(nej, { ordre: "a", noegle: "b" });
  gemOplysninger(null, KUNDE);
});
