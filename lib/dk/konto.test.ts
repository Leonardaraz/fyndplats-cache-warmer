import assert from "node:assert/strict";
import { test } from "node:test";
import { lasSession } from "../medlem/session.ts";
import { bedOmKode, logInd, type Kontodeps, type Loginrad } from "./konto.ts";

const T0 = Date.parse("2027-03-20T10:00:00Z");

function verden() {
  const rader = new Map<string, Record<string, unknown>>();
  const mejl: { epost: string; kode: string; token: string }[] = [];
  let nu = T0;
  const d: Kontodeps = {
    nu: () => new Date(nu),
    hemlighed: "en-lang-hemmelighed-til-proeven",
    seneste: async (q, fra) =>
      [...rader.values()].filter((r) => "kodHash" in r).map((r) => r as unknown as Loginrad).filter((r) => r.skapad >= fra && (q.epost ? r.epost === q.epost : r.ip === q.ip)),
    opret: async (id, felter) => (rader.has(id) ? false : (rader.set(id, { _id: id, ...felter }), true)),
    hent: async (id) => (rader.get(id) as unknown as Loginrad) ?? null,
    tael: async (id, foer) => {
      const r = rader.get(id) as unknown as Loginrad;
      if (r.forsok !== foer) return false;
      r.forsok++;
      return true;
    },
    brug: async (id) => {
      const r = rader.get(id) as unknown as Loginrad;
      if (r.anvand) return false;
      r.anvand = new Date(nu).toISOString();
      return true;
    },
    sendKode: async (epost, kode, token) => void mejl.push({ epost, kode, token }),
    logg: () => undefined,
  };
  return { d, rader, mejl, frem: (ms: number) => (nu += ms), nu: () => nu };
}

test("koden fra mailen logger ind, og kagen bærer adressen i 90 dage", async () => {
  const v = verden();
  assert.deepEqual(await bedOmKode(v.d, { mejl: " Mette@Example.dk ", ip: "1.2.3.4" }), { ok: true });
  assert.equal(v.mejl[0].epost, "mette@example.dk");
  const r = await logInd(v.d, { mejl: "mette@example.dk", kode: v.mejl[0].kode });
  assert.ok(r.ok);
  assert.equal(lasSession(r.token, v.d.hemlighed, v.nu())?.email, "mette@example.dk");
  assert.equal(r.maxAgeS, 90 * 86_400);
});

test("hverken koden, linket eller ip'en står i lageret", async () => {
  const v = verden();
  await bedOmKode(v.d, { mejl: "mette@example.dk", ip: "1.2.3.4" });
  const alt = JSON.stringify([...v.rader.values()]);
  assert.ok(!alt.includes(v.mejl[0].token) && !alt.includes("1.2.3.4") && !new RegExp(`"${v.mejl[0].kode}"`).test(alt));
});

test("linket virker én gang", async () => {
  const v = verden();
  await bedOmKode(v.d, { mejl: "mette@example.dk", ip: "1.2.3.4" });
  assert.ok((await logInd(v.d, { token: v.mejl[0].token })).ok);
  assert.deepEqual(await logInd(v.d, { token: v.mejl[0].token }), { ok: false, kode: "udloebet" });
});

test("en kode udløber efter et kvarter", async () => {
  const v = verden();
  await bedOmKode(v.d, { mejl: "mette@example.dk", ip: "1.2.3.4" });
  v.frem(16 * 60_000);
  assert.deepEqual(await logInd(v.d, { mejl: "mette@example.dk", kode: v.mejl[0].kode }), { ok: false, kode: "udloebet" });
});

test("fem forkerte koder lukker koden, også når de kommer på én gang", async () => {
  const v = verden();
  await bedOmKode(v.d, { mejl: "mette@example.dk", ip: "1.2.3.4" });
  const forkert = v.mejl[0].kode === "000000" ? "111111" : "000000";
  const svar = await Promise.all(Array.from({ length: 12 }, () => logInd(v.d, { mejl: "mette@example.dk", kode: forkert })));
  assert.equal(svar.filter((r) => !r.ok && r.kode === "kode").length, 5);
  assert.deepEqual(await logInd(v.d, { mejl: "mette@example.dk", kode: v.mejl[0].kode }), { ok: false, kode: "for_mange" });
});

test("to klik på knappen sender én mail, og svaret røber ikke om adressen er kendt", async () => {
  const v = verden();
  const svar = await Promise.all([1, 2].map(() => bedOmKode(v.d, { mejl: "ny@example.dk", ip: "1.2.3.4" })));
  assert.deepEqual(svar, [{ ok: true }, { ok: true }]);
  assert.equal(v.mejl.length, 1);
  assert.deepEqual(await bedOmKode(v.d, { mejl: "ikke en adresse", ip: "1.2.3.4" }), { ok: false, kode: "mejl" });
});

test("fem mails i timen er grænsen", async () => {
  const v = verden();
  for (let i = 0; i < 5; i++) {
    assert.deepEqual(await bedOmKode(v.d, { mejl: "mette@example.dk", ip: "1.2.3.4" }), { ok: true });
    v.frem(60_000);
  }
  assert.deepEqual(await bedOmKode(v.d, { mejl: "mette@example.dk", ip: "1.2.3.4" }), { ok: false, kode: "for_mange" });
});
