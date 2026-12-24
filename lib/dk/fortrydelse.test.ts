import { test } from "node:test";
import assert from "node:assert/strict";
import { modtag, provFortrydelse, tidspunktAf, type Fortrydelsesdeps, type Sag } from "./fortrydelse.ts";

const ok = { navn: "Prov Kunde", mejl: "Prov@Eksempel.dk", ordre: " dkabc234 ", varer: "", besked: "" };
function vaerld(over: Partial<Fortrydelsesdeps> = {}) {
  const gemt: Sag[] = [];
  const mejl: string[] = [];
  const d: Fortrydelsesdeps = {
    nu: () => new Date("2027-03-20T13:05:00Z"),
    gem: async (s) => (gemt.push(s), true),
    ret: async (id, f) => void Object.assign(gemt.find((s) => s._id === id)!, f),
    kvitter: async (s) => void mejl.push(`kvittering ${s.mejl}`),
    besked: async (s) => void mejl.push(`leonard ${s.ordre}`),
    ordre: async () => null,
    logg: () => undefined,
    ...over,
  };
  return { d, gemt, mejl };
}

test("fälten: namn, mejl och ordernummer krävs, varorna är valfria", () => {
  const r = provFortrydelse(ok);
  assert.ok(r.ok);
  assert.deepEqual(r.f, { navn: "Prov Kunde", mejl: "prov@eksempel.dk", ordre: "DKABC234", varer: "Hele ordren", besked: "" });
  const fel = provFortrydelse({ navn: "", mejl: "x", ordre: "" });
  assert.ok(!fel.ok);
  assert.deepEqual(Object.keys(fel.fejl).sort(), ["mejl", "navn", "ordre"]);
  for (const x of [null, 1, "x", [], { ...ok, navn: {} }]) assert.equal(provFortrydelse(x).ok, false);
});

test("☠️ ångern sparas och kvitteras med datum och tid, också när ordern inte hittas", async () => {
  const { d, gemt, mejl } = vaerld();
  const r = await modtag(d, ok);
  assert.ok(r.ok);
  assert.match(r.nummer, /^F[2-9A-HJ-NP-Z]{7}$/);
  assert.equal(r.tidspunkt, "20. marts 2027 kl. 14.05");
  assert.equal(gemt[0].tid, "2027-03-20T13:05:00.000Z");
  assert.equal(gemt[0].kvitteret, true);
  assert.deepEqual(mejl, ["kvittering prov@eksempel.dk", "leonard DKABC234"]);
});

test("☠️ går mejlet inte iväg är ångern ändå sparad, och jobbet får försöka igen", async () => {
  const { d, gemt } = vaerld({ kvitter: async () => { throw new Error("nätet"); } });
  const r = await modtag(d, ok);
  assert.ok(r.ok);
  assert.equal(gemt[0].kvitteret, false);
});

test("tiden är dansk", () => {
  assert.equal(tidspunktAf("2027-07-01T22:30:00Z"), "2. juli 2027 kl. 00.30");
});
