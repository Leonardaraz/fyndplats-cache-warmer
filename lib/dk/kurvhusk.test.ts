import { test } from "node:test";
import assert from "node:assert/strict";
import { husk, sendPaamindelser, type Huskedeps, type Husket } from "./kurvhusk.ts";
import type { Raknad } from "./katalog.ts";

const START = Date.parse("2027-04-01T10:00:00Z");
const MINUT = 60_000;
const TIME = 60 * MINUT;
const LAGER: Record<string, number> = { a: 5, b: 0 };
function verden(over: Partial<Huskedeps> = {}) {
  const kurve = new Map<string, Husket>();
  const tilmeldte = new Map<string, { _id: string; brugt?: string }>([["eva@test.dk", { _id: "s1" }]]);
  const sendt: string[] = [];
  const koeb = new Map<string, string>();
  const ur = { ms: START };
  const d: Huskedeps = {
    nu: () => new Date(ur.ms),
    samtykke: async (m) => tilmeldte.get(m) ?? null,
    gem: async (h) => void kurve.set(h._id, h),
    alle: async () => [...kurve.values()],
    slet: async (id) => void kurve.delete(id),
    senesteKoeb: async (m) => koeb.get(m) ?? null,
    raekning: async (l) => ({ ok: true, antal: 1, sumOre: 1, rader: l.map((x) => ({ v: x.v, t: x.t, antal: Math.min(x.n, LAGER[x.v] ?? 0), status: LAGER[x.v] ? "ok" : "udsolgt" })) }) as unknown as Raknad,
    send: async (h, varer, id) => void sendt.push(`${h.mejl} ${varer.map((x) => `${x.antal} ${x.v}`).join("+")} ${id}`),
    brugt: async (id, tid) => {
      for (const s of tilmeldte.values()) if (s._id === id) s.brugt = tid;
    },
    logg: () => {},
    ...over,
  };
  return { d, kurve, tilmeldte, sendt, koeb, ur };
}
const KURV = { mejl: "Eva@Test.dk", rader: [{ v: "a", t: "x", n: 2 }, { v: "b", t: null, n: 1 }] };

test("den, der er tilmeldt, får én påmindelse efter en time, med det, der er på lager", async () => {
  const { d, kurve, sendt, ur } = verden();
  await husk(d, KURV);
  assert.equal(kurve.size, 1);
  ur.ms += 59 * MINUT;
  assert.deepEqual(await sendPaamindelser(d), { sendt: 0, venter: 1, fejl: 0 });
  ur.ms += 2 * MINUT;
  assert.deepEqual(await sendPaamindelser(d), { sendt: 1, venter: 0, fejl: 0 });
  assert.deepEqual(sendt, ["eva@test.dk 2 a s1"]);
  assert.equal(kurve.size, 0);
});

test("☠️ er adressen ikke tilmeldt, bliver hverken den eller kurven gemt", async () => {
  const { d, kurve } = verden();
  await husk(d, { ...KURV, mejl: "bo@test.dk" });
  await husk(d, { ...KURV, mejl: "eva" });
  await husk(d, { ...KURV, rader: [] });
  await husk(d, { ...KURV, rader: [{ v: 1 }, null, { v: "a", t: null, n: 0 }, { v: "a".repeat(200), t: null, n: 1 }] });
  await husk(d, null);
  assert.equal(kurve.size, 0);
});

test("en ny kurv skriver over den gamle, og uret starter forfra", async () => {
  const { d, kurve, ur } = verden();
  await husk(d, KURV);
  ur.ms += 50 * MINUT;
  await husk(d, { ...KURV, rader: [{ v: "a", t: "x", n: 1 }] });
  assert.equal(kurve.size, 1);
  ur.ms += 30 * MINUT;
  assert.deepEqual(await sendPaamindelser(d), { sendt: 0, venter: 1, fejl: 0 });
});

test("☠️ har hun købt i mellemtiden, afmeldt sig eller ladet et døgn gå, bliver intet sendt", async () => {
  for (const sker of ["koeb", "afmeldt", "doegn", "udsolgt"]) {
    const { d, kurve, tilmeldte, sendt, koeb, ur } = verden();
    await husk(d, sker === "udsolgt" ? { ...KURV, rader: [{ v: "b", t: null, n: 1 }] } : KURV);
    if (sker === "koeb") koeb.set("eva@test.dk", new Date(ur.ms + 10 * MINUT).toISOString());
    if (sker === "afmeldt") tilmeldte.clear();
    ur.ms += sker === "doegn" ? 25 * TIME : 2 * TIME;
    assert.deepEqual(await sendPaamindelser(d), { sendt: 0, venter: 0, fejl: 0 }, sker);
    assert.deepEqual(sendt, [], sker);
    assert.equal(kurve.size, 0, sker);
  }
});

test("et køb fra i går tæller ikke, og ordren kan være begyndt lige før kurven blev gemt", async () => {
  const { d, sendt, koeb, ur } = verden();
  koeb.set("eva@test.dk", new Date(START - 20 * TIME).toISOString());
  await husk(d, KURV);
  ur.ms += 2 * TIME;
  await sendPaamindelser(d);
  assert.equal(sendt.length, 1);
  const b = verden();
  b.koeb.set("eva@test.dk", new Date(START - 2 * MINUT).toISOString());
  await husk(b.d, KURV);
  b.ur.ms += 2 * TIME;
  await sendPaamindelser(b.d);
  assert.equal(b.sendt.length, 0);
});

test("højst én påmindelse på tre døgn", async () => {
  const { d, sendt, ur } = verden();
  for (let i = 0; i < 4; i++) {
    await husk(d, KURV);
    ur.ms += 2 * TIME;
    await sendPaamindelser(d);
    ur.ms += 22 * TIME;
  }
  assert.equal(sendt.length, 2);
});

test("går mailen ikke afsted, prøves den igen den næste time", async () => {
  let nede = true;
  const { d, kurve, sendt, ur } = verden();
  const send = d.send;
  d.send = async (...a) => { if (nede) throw new Error("nede"); return send(...a); };
  await husk(d, KURV);
  ur.ms += 2 * TIME;
  assert.deepEqual(await sendPaamindelser(d), { sendt: 0, venter: 1, fejl: 1 });
  assert.equal(kurve.size, 1);
  nede = false;
  assert.deepEqual(await sendPaamindelser(d), { sendt: 1, venter: 0, fejl: 0 });
  assert.equal(sendt.length, 1);
});

test("☠️ er butikken ikke åben, bliver intet sendt, og kurven bliver glemt alligevel", async () => {
  const { d, kurve, sendt, ur } = verden();
  await husk(d, KURV);
  ur.ms += 2 * TIME;
  assert.deepEqual(await sendPaamindelser(d, false), { sendt: 0, venter: 0, fejl: 0 });
  assert.deepEqual(sendt, []);
  assert.equal(kurve.size, 0);
});

test("☠️ jobbet kører hver time, og kurven er væk, før døgnet er gået", async () => {
  const { d, kurve, ur } = verden({ send: async () => { throw new Error("nede"); } });
  await husk(d, KURV);
  for (let i = 0; i < 24; i++) {
    ur.ms += TIME;
    await sendPaamindelser(d);
  }
  assert.equal(kurve.size, 0);
});
