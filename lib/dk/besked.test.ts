import { test } from "node:test";
import assert from "node:assert/strict";
import { anmod, sendBeskeder, type Beskeddeps, type Venter } from "./besked.ts";

const NU = new Date("2027-04-01T10:00:00Z");
function verden(over: Partial<Beskeddeps> = {}) {
  const raekker = new Map<string, Venter>();
  const sendt: string[] = [];
  const lager: Record<string, number> = { "a|sort": 0, "b|": 3 };
  const d: Beskeddeps = {
    nu: () => NU,
    vare: async (v, t) => (`${v}|${t ?? ""}` in lager ? { navn: `Vare ${v}`, adresse: `vare-${v}`, valg: t ?? "", lager: lager[`${v}|${t ?? ""}`] } : null),
    gem: async (r) => void raekker.set(r._id, r),
    alle: async () => [...raekker.values()],
    slet: async (id) => void raekker.delete(id),
    send: async (r) => void sendt.push(r.mejl),
    logg: () => {},
    ...over,
  };
  return { d, raekker, sendt, lager };
}

test("kunden får én besked, når varen er på lager igen, og så er adressen væk", async () => {
  const { d, raekker, sendt, lager } = verden();
  assert.deepEqual(await anmod(d, { v: "a", t: "sort", mejl: " Eva@Test.dk " }), { ok: true });
  assert.deepEqual(await anmod(d, { v: "a", t: "sort", mejl: "eva@test.dk" }), { ok: true });
  assert.equal(raekker.size, 1);
  assert.deepEqual(await sendBeskeder(d), { sendt: 0, venter: 1, fejl: 0 });
  lager["a|sort"] = 4;
  assert.deepEqual(await sendBeskeder(d), { sendt: 1, venter: 0, fejl: 0 });
  assert.deepEqual(sendt, ["eva@test.dk"]);
  assert.equal(raekker.size, 0);
});

test("en forkert adresse, en ukendt vare og en vare på lager gemmes ikke", async () => {
  const { d, raekker } = verden();
  assert.deepEqual(await anmod(d, { v: "a", t: "sort", mejl: "eva" }), { ok: false, kode: "mejl" });
  assert.deepEqual(await anmod(d, { v: "x", t: null, mejl: "eva@test.dk" }), { ok: false, kode: "vare" });
  assert.deepEqual(await anmod(d, { v: "b", t: null, mejl: "eva@test.dk" }), { ok: false, kode: "paa_lager" });
  assert.deepEqual(await anmod(d, null), { ok: false, kode: "mejl" });
  assert.equal(raekker.size, 0);
});

test("går mailen ikke afsted, prøves den igen, og den, der har ventet et år, slettes", async () => {
  const { d, raekker, lager } = verden({ send: async () => { throw new Error("nede"); } });
  await anmod(d, { v: "a", t: "sort", mejl: "eva@test.dk" });
  lager["a|sort"] = 1;
  assert.deepEqual(await sendBeskeder(d), { sendt: 0, venter: 1, fejl: 1 });
  const [r] = raekker.values();
  raekker.set(r._id, { ...r, tid: "2026-03-01T00:00:00.000Z" });
  assert.deepEqual(await sendBeskeder(d), { sendt: 0, venter: 0, fejl: 0 });
  assert.equal(raekker.size, 0);
});
