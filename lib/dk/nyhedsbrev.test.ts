import { test } from "node:test";
import assert from "node:assert/strict";
import { afmeld, bekraeft, ryd, samtykke, samtykketekst, tilmeld, type Nyhedsdeps, type Tilmelding } from "./nyhedsbrev.ts";

const START = Date.parse("2027-04-01T10:00:00Z");
const MINUT = 60_000;
const DOEGN = 1440 * MINUT;
function verden(over: Partial<Nyhedsdeps> = {}) {
  const raekker = new Map<string, Tilmelding>();
  const sendt: string[] = [];
  const ur = { ms: START };
  let nr = 0;
  const d: Nyhedsdeps = {
    nu: () => new Date(ur.ms),
    nytId: () => String(++nr).padStart(32, "a"),
    tekst: () => "Ja tak, Fyndplats må sende mig e-mails.",
    forMejl: async (m) => [...raekker.values()].filter((r) => r.mejl === m),
    hent: async (id) => raekker.get(id) ?? null,
    opret: async (t) => void raekker.set(t._id, t),
    ret: async (id, f) => void raekker.set(id, { ...raekker.get(id)!, ...f }),
    slet: async (idn) => idn.forEach((id) => raekker.delete(id)),
    gamle: async (venter, afmeldt) => [...raekker.values()].filter((r) => (r.status === "venter" && r.tilmeldt < venter) || (r.status === "afmeldt" && r.afmeldt! < afmeldt)).map((r) => r._id),
    sendBekraeft: async (t) => void sendt.push(`bekræft ${t.mejl}`),
    sendAfmeldt: async (t) => void sendt.push(`afmeldt ${t.mejl}`),
    logg: () => {},
    ...over,
  };
  return { d, raekker, sendt, ur, eneste: () => [...raekker.values()][0] };
}
const JA = { mejl: " Eva@Test.dk ", ja: true, sted: "forside" };

test("kunden siger ja, bekræfter i mailen og er så tilmeldt, med beviset gemt", async () => {
  const { d, sendt, ur, eneste } = verden();
  assert.deepEqual(await tilmeld(d, JA), { ok: true });
  assert.deepEqual(sendt, ["bekræft eva@test.dk"]);
  assert.equal(eneste().status, "venter");
  assert.equal(await samtykke(d, "eva@test.dk"), null, "☠️ uden bekræftelsen er der intet samtykke");
  ur.ms += 5 * MINUT;
  assert.deepEqual(await bekraeft(d, eneste()._id), { ok: true });
  assert.deepEqual(eneste(), {
    _id: eneste()._id,
    mejl: "eva@test.dk",
    status: "aktiv",
    tekst: "Ja tak, Fyndplats må sende mig e-mails.",
    sted: "forside",
    tilmeldt: "2027-04-01T10:00:00.000Z",
    bekraeftet: "2027-04-01T10:05:00.000Z",
  });
  assert.equal((await samtykke(d, "eva@test.dk"))?._id, eneste()._id);
});

test("☠️ uden krydset, eller med en forkert adresse, bliver intet gemt og intet sendt", async () => {
  const { d, raekker, sendt } = verden();
  for (const ja of [undefined, false, "true", 1]) assert.deepEqual(await tilmeld(d, { ...JA, ja }), { ok: false, kode: "samtykke" });
  for (const mejl of ["eva", "", undefined, "a@b", { x: 1 }]) assert.deepEqual(await tilmeld(d, { ...JA, mejl }), { ok: false, kode: "mejl" });
  assert.equal(raekker.size, 0);
  assert.deepEqual(sendt, []);
});

test("☠️ svaret er det samme for en, der allerede er tilmeldt, og hun får ingen ny mail", async () => {
  const { d, raekker, sendt, ur, eneste } = verden();
  await tilmeld(d, JA);
  await bekraeft(d, eneste()._id);
  ur.ms += 30 * DOEGN;
  assert.deepEqual(await tilmeld(d, JA), { ok: true });
  assert.equal(raekker.size, 1);
  assert.equal(sendt.length, 1);
});

test("to tryk giver én mail, og ingen kan fylde en andens indbakke", async () => {
  const { d, sendt, ur } = verden();
  await tilmeld(d, JA);
  ur.ms += 2 * MINUT;
  await tilmeld(d, JA);
  assert.equal(sendt.length, 1);
  for (let i = 0; i < 6; i++) {
    ur.ms += 11 * MINUT;
    assert.deepEqual(await tilmeld(d, JA), { ok: true });
  }
  assert.equal(sendt.length, 3, "højst tre mails i døgnet");
  ur.ms += DOEGN;
  await tilmeld(d, JA);
  assert.equal(sendt.length, 4);
});

test("linket gælder i 14 dage, og et andet tryk gør ingen skade", async () => {
  const { d, ur, eneste } = verden();
  await tilmeld(d, JA);
  const id = eneste()._id;
  ur.ms += 13 * DOEGN;
  assert.deepEqual(await bekraeft(d, id), { ok: true });
  ur.ms += 60 * DOEGN;
  assert.deepEqual(await bekraeft(d, id), { ok: true });
  assert.equal(eneste().bekraeftet, "2027-04-14T10:00:00.000Z");
  const sent = verden();
  await tilmeld(sent.d, JA);
  sent.ur.ms += 15 * DOEGN;
  assert.deepEqual(await bekraeft(sent.d, sent.eneste()._id), { ok: false, kode: "udloebet" });
  for (const x of [undefined, "", "x", "../../a", { a: 1 }]) assert.deepEqual(await bekraeft(sent.d, x), { ok: false, kode: "udloebet" });
});

test("to mails, der begge bliver bekræftet, giver én tilmelding", async () => {
  const { d, raekker, ur } = verden();
  await tilmeld(d, JA);
  ur.ms += 20 * MINUT;
  await tilmeld(d, JA);
  const [a, b] = [...raekker.keys()];
  assert.deepEqual(await bekraeft(d, b), { ok: true });
  assert.deepEqual([...raekker.keys()], [b], "den ubrugte er væk");
  await d.opret({ ...raekker.get(b)!, _id: a, status: "venter" });
  assert.deepEqual(await bekraeft(d, a), { ok: true });
  assert.equal([...raekker.values()].filter((r) => r.status === "aktiv").length, 1);
});

test("afmelding virker med det samme, bliver kvitteret, og beviset for samtykket bliver liggende", async () => {
  const { d, sendt, ur, eneste } = verden();
  await tilmeld(d, JA);
  await bekraeft(d, eneste()._id);
  ur.ms += 10 * DOEGN;
  assert.deepEqual(await afmeld(d, eneste()._id), { ok: true });
  assert.equal(eneste().status, "afmeldt");
  assert.equal(eneste().afmeldt, "2027-04-11T10:00:00.000Z");
  assert.equal(await samtykke(d, "eva@test.dk"), null);
  assert.deepEqual(sendt, ["bekræft eva@test.dk", "afmeldt eva@test.dk"]);
  assert.deepEqual(await afmeld(d, eneste()._id), { ok: true }, "et tryk til er også i orden");
  assert.equal(sendt.length, 2);
  assert.deepEqual(await bekraeft(d, eneste()._id), { ok: false, kode: "udloebet" }, "☠️ den gamle mail tilmelder hende ikke igen");
  assert.deepEqual(await afmeld(d, "b".repeat(32)), { ok: false, kode: "ukendt" });
});

test("☠️ går kvitteringen ikke afsted, er hun afmeldt alligevel", async () => {
  const { d, eneste } = verden({ sendAfmeldt: async () => { throw new Error("nede"); } });
  await tilmeld(d, JA);
  await bekraeft(d, eneste()._id);
  assert.deepEqual(await afmeld(d, eneste()._id), { ok: true });
  assert.equal(eneste().status, "afmeldt");
});

test("en ny tilmelding efter en afmelding er et nyt samtykke, og det gamle bevis bliver", async () => {
  const { d, raekker, eneste } = verden();
  await tilmeld(d, JA);
  await bekraeft(d, eneste()._id);
  await afmeld(d, eneste()._id);
  await tilmeld(d, JA);
  assert.deepEqual([...raekker.values()].map((r) => r.status), ["afmeldt", "venter"]);
});

test("går mailen ikke afsted, er der ingen række tilbage, og hun kan prøve igen med det samme", async () => {
  const { d, raekker } = verden({ sendBekraeft: async () => { throw new Error("nede"); } });
  await assert.rejects(tilmeld(d, JA), /nede/);
  assert.equal(raekker.size, 0);
});

test("en ubekræftet adresse er væk efter 14 dage, og en afmeldt efter to år", async () => {
  const { d, raekker, ur, eneste } = verden();
  await tilmeld(d, JA);
  await bekraeft(d, eneste()._id);
  await afmeld(d, eneste()._id);
  await tilmeld(d, { ...JA, mejl: "bo@test.dk" });
  ur.ms += 13 * DOEGN;
  assert.equal(await ryd(d), 0);
  ur.ms += 2 * DOEGN;
  assert.equal(await ryd(d), 1);
  assert.deepEqual([...raekker.values()].map((r) => r.mejl), ["eva@test.dk"]);
  ur.ms += 731 * DOEGN;
  assert.equal(await ryd(d), 1);
});

test("☠️ teksten siger hvem, hvordan, om hvad, at kurven bliver husket, og at det kan trækkes tilbage", () => {
  const t = samtykketekst("Handelsbolaget AB");
  for (const r of [/^Ja tak/, /Handelsbolaget AB \(Fyndplats\)/, /e-mails/, /tilbud, nye varer og gode råd/, /kurven/, /trække mit samtykke tilbage/]) assert.match(t, r);
  assert.match(samtykketekst("Fyndplats AB"), /^Ja tak, Fyndplats AB må/);
});
