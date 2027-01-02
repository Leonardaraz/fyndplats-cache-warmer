import { test } from "node:test";
import assert from "node:assert/strict";
import type { Raknad } from "../katalog.ts";
import type { Kunde } from "./felter.ts";
import { WixAfvist, betal, foelg, gennemfoer, natet, type Kassedeps, type Mejlslag, type Ordre, type Reservation, type WixOrdre } from "./flow.ts";

const KUNDE: Kunde = { fornavn: "Prov", efternavn: "Kunde", adresse: "Testvej 1", adresse2: "", postnr: "8000", by: "Aarhus C", mejl: "prov@eksempel.dk", telefon: "+4520304050" };
const rad = { v: "p", t: "p1", namn: "Bord", adress: "bord", val: [], prisOre: 19900, antal: 2, hogst: 5, status: "ok" as const };
const RAKNAD: Raknad = { rader: [rad], sumOre: 39800, antal: 2, ok: true };

function vaerld(over: Partial<Kassedeps> = {}) {
  let klokke = Date.parse("2027-03-20T10:00:00Z");
  const ordrer = new Map<string, Ordre>();
  const krav = new Map<string, number>();
  const betalinger = new Map<string, Reservation>();
  const wix = new Map<string, WixOrdre>();
  const haendelser: string[] = [];
  let nr = 0;
  const d: Kassedeps = {
    nu: () => new Date(klokke),
    kop: async () => ({ kop: true, leveranstid: "3–6 hverdage", returdage: 30 }),
    raekning: async () => structuredClone(RAKNAD),
    opret: async (o) => (ordrer.has(o._id) ? false : (ordrer.set(o._id, structuredClone(o)), true)),
    hent: async (id) => structuredClone(ordrer.get(id) ?? null),
    skift: async (id, fra, felter) => {
      const o = ordrer.get(id);
      if (!o || o.status !== fra) return false;
      ordrer.set(id, { ...o, ...felter });
      return true;
    },
    ret: async (id, felter) => void ordrer.set(id, { ...ordrer.get(id)!, ...felter }),
    krav: async (n) => (krav.has(n) ? false : (krav.set(n, klokke), true)),
    kravAlder: async (n) => (krav.has(n) ? klokke - krav.get(n)! : null),
    slipKrav: async (n) => void krav.delete(n),
    aabne: async () => [...ordrer.values()].filter((o) => ["paabegyndt", "reserveret"].includes(o.status)).map((o) => structuredClone(o)),
    skabBetaling: async (o) => {
      const id = `pi_${++nr}`;
      const b: Reservation = { id, status: "requires_payment_method", beloebOre: o.sumOre, valuta: "dkk", kilde: "fp-kassa-stripe-dk", ordre: o._id, clientSecret: `${id}_secret`, laddning: null, metode: null, senestTraek: null };
      betalinger.set(id, b);
      return structuredClone(b);
    },
    retBetaling: async (id, o) => {
      const b = betalinger.get(id)!;
      b.beloebOre = o.sumOre;
      return structuredClone(b);
    },
    hentBetaling: async (id) => structuredClone(betalinger.get(id) ?? null),
    traek: async (id, ore) => {
      haendelser.push(`traek ${id} ${ore}`);
      const b = betalinger.get(id)!;
      b.status = "succeeded";
      return structuredClone(b);
    },
    ophaev: async (id) => {
      haendelser.push(`ophaev ${id}`);
      betalinger.get(id)!.status = "canceled";
    },
    wixOpret: async (o) => {
      haendelser.push(`wix ${o._id}`);
      const id = `w-${o._id}`;
      wix.set(id, { id, nummer: "10500", status: "APPROVED", totalOre: o.sumOre, linjer: [{ id: "l1", antal: 2 }], forsendelser: [] });
      return { id, nummer: "10500" };
    },
    wixFind: async (ordre) => (wix.has(`w-${ordre}`) ? { id: `w-${ordre}`, nummer: "10500" } : null),
    wixHent: async (id) => structuredClone(wix.get(id) ?? null),
    wixBetalt: async (id) => void haendelser.push(`betalt ${id}`),
    mejl: async (slag, o) => void haendelser.push(`mejl ${slag} ${o._id}`),
    larm: async (noegle) => void haendelser.push(`larm ${noegle.split(":")[0]}`),
    logg: () => undefined,
    ...over,
  };
  return { d, ordrer, krav, betalinger, wix, haendelser, frem: (ms: number) => (klokke += ms) };
}
const DYGN = 86_400_000;
const begaran = { rader: [{ v: "p", t: "p1", n: 2 }], kunde: KUNDE, ventetOre: 39800 };

/** En order där kunden har godkänt betalningen hos Stripe. */
async function reserveret(v = vaerld()) {
  const r = await betal(v.d, begaran);
  assert.ok(r.ok);
  const pi = v.ordrer.get(r.ordre)!.betaling!;
  Object.assign(v.betalinger.get(pi)!, { status: "requires_capture", laddning: "ch_1", metode: "mobilepay", senestTraek: "2027-03-27T10:00:00Z" });
  return { ...v, ordre: r.ordre, noegle: r.noegle, pi };
}
const count = (h: string[], prefix: string) => h.filter((x) => x.startsWith(prefix)).length;

test("betal skapar en orderrad och en reservation på serverns summa", async () => {
  const { d, ordrer, betalinger } = vaerld();
  const r = await betal(d, { ...begaran, sumOre: 1 } as never);
  assert.ok(r.ok);
  const o = ordrer.get(r.ordre)!;
  assert.match(r.ordre, /^DK[2-9A-HJ-NP-Z]{6}$/);
  assert.equal(o.status, "paabegyndt");
  assert.equal(o.sumOre, 39800);
  assert.equal(betalinger.get(o.betaling!)!.beloebOre, 39800);
  assert.equal(o.kunde.mejl, "prov@eksempel.dk");
});

test("☠️ priset eller lagret har ändrats: inget skapas, och kunden får den nya summan", async () => {
  const nyt = { ...RAKNAD, sumOre: 41800 };
  const { d, ordrer, betalinger } = vaerld({ raekning: async () => nyt });
  assert.deepEqual(await betal(d, begaran), { ok: false, kode: "aendret", raknad: nyt });
  const udsolgt = { ...RAKNAD, ok: false, rader: [{ ...rad, status: "udsolgt" as const, antal: 0 }], sumOre: 0, antal: 0 };
  const v2 = vaerld({ raekning: async () => udsolgt });
  assert.deepEqual(await betal(v2.d, begaran), { ok: false, kode: "aendret", raknad: udsolgt });
  assert.equal(ordrer.size + betalinger.size + v2.ordrer.size, 0);
});

test("☠️ Bornholm och läget visning stoppas innan något skapas", async () => {
  const v = vaerld();
  const r = await betal(v.d, { ...begaran, kunde: { ...KUNDE, postnr: "3700", by: "Rønne" } });
  assert.ok(!r.ok && r.kode === "felter");
  assert.match(r.fejl!.postnr!, /Bornholm/);
  const lukket = vaerld({ kop: async () => ({ kop: false, leveranstid: "", returdage: 30 }) });
  assert.deepEqual(await betal(lukket.d, begaran), { ok: false, kode: "lukket" });
  assert.equal(v.ordrer.size + lukket.ordrer.size, 0);
});

test("ett nytt försök återanvänder samma order, och en främmande nyckel gör det inte", async () => {
  const v = vaerld();
  const a = await betal(v.d, begaran);
  assert.ok(a.ok);
  const b = await betal(v.d, { ...begaran, ordre: a.ordre, noegle: a.noegle, kunde: { ...KUNDE, fornavn: "Ny" } });
  assert.ok(b.ok);
  assert.equal(b.ordre, a.ordre);
  assert.equal(v.ordrer.get(a.ordre)!.kunde.fornavn, "Ny");
  const c = await betal(v.d, { ...begaran, ordre: a.ordre, noegle: "fel" });
  assert.ok(c.ok);
  assert.notEqual(c.ordre, a.ordre);
});

test("ett nytt försök på en redan reserverad order skapar ingen till", async () => {
  const v = await reserveret();
  const r = await betal(v.d, { ...begaran, ordre: v.ordre, noegle: v.noegle });
  assert.deepEqual(r, { ok: false, kode: "allerede", ordre: v.ordre, noegle: v.noegle });
  assert.equal(v.betalinger.size, 1);
});

test("☠️ kundens retur och Stripes webhook samtidigt: en order, ett mejl", async () => {
  const v = await reserveret();
  const svar = await Promise.all([gennemfoer(v.d, v.pi), gennemfoer(v.d, v.pi), gennemfoer(v.d, v.pi)]);
  for (const s of svar) assert.equal(s.ok, true);
  assert.equal(count(v.haendelser, "wix "), 1);
  assert.equal(count(v.haendelser, "mejl bekraeftelse"), 1);
  const o = v.ordrer.get(v.ordre)!;
  assert.equal(o.status, "reserveret");
  assert.equal(o.wixOrdre, `w-${v.ordre}`);
  assert.equal(o.laddning, "ch_1");
  assert.equal(count(v.haendelser, "traek"), 0, "inget dras när ordern läggs");
});

test("☠️ Wix nekar för många anrop: kunden får bekräftelsen, och ordern läggs in senare", async () => {
  let nek = true;
  const v = vaerld();
  const skapa = v.d.wixOpret;
  v.d.wixOpret = async (o) => {
    if (nek) throw new WixAfvist(429);
    return skapa(o);
  };
  const r = await reserveret(v);
  assert.deepEqual(await gennemfoer(v.d, r.pi), { ok: true, ordre: r.ordre });
  assert.equal(count(v.haendelser, "mejl bekraeftelse"), 1);
  assert.equal(v.ordrer.get(r.ordre)!.wixOrdre, undefined);
  nek = false;
  await natet(v.d);
  assert.equal(v.ordrer.get(r.ordre)!.wixOrdre, `w-${r.ordre}`);
  assert.equal(count(v.haendelser, "mejl bekraeftelse"), 1);
});

test("☠️ Wix svarar inte: ordern letas upp innan den läggs en gång till", async () => {
  const v = vaerld();
  const skapa = v.d.wixOpret;
  let forsta = true;
  v.d.wixOpret = async (o) => {
    const w = await skapa(o);
    if (forsta) {
      forsta = false;
      throw new Error("timeout"); // Ordern skapades, men svaret kom aldrig.
    }
    return w;
  };
  const r = await reserveret(v);
  assert.equal((await gennemfoer(v.d, r.pi)).ok, true);
  await natet(v.d);
  assert.equal(v.ordrer.get(r.ordre)!.wixOrdre, undefined, "för tidigt att veta");
  v.frem(11 * 60_000);
  await natet(v.d);
  assert.equal(v.ordrer.get(r.ordre)!.wixOrdre, `w-${r.ordre}`);
  assert.equal(count(v.haendelser, "wix "), 1, "ingen dubblett");
});

test("ett bekräftelsemejl som inte gick iväg skickas av nätet", async () => {
  const v = vaerld();
  const skicka = v.d.mejl;
  let nek = true;
  v.d.mejl = async (slag, o, x) => {
    if (nek) throw new Error("nätet");
    return skicka(slag, o, x);
  };
  const r = await reserveret(v);
  assert.equal((await gennemfoer(v.d, r.pi)).ok, true);
  nek = false;
  await natet(v.d);
  await natet(v.d);
  assert.equal(count(v.haendelser, "mejl bekraeftelse"), 1);
});

test("☠️ fel belopp, fel valuta eller en annan kassas betalning blir ingen order", async () => {
  for (const [andring, kode] of [[{ beloebOre: 1 }, "forkert_beloeb"], [{ valuta: "sek" }, "forkert_beloeb"], [{ kilde: "fp-kassa-stripe" }, "ukendt"], [{ ordre: null }, "ukendt"]] as const) {
    const v = await reserveret();
    Object.assign(v.betalinger.get(v.pi)!, andring);
    assert.deepEqual(await gennemfoer(v.d, v.pi), { ok: false, kode });
    assert.equal(count(v.haendelser, "wix "), 0);
  }
  assert.deepEqual(await gennemfoer(vaerld().d, "pi_okand"), { ok: false, kode: "ukendt" });
});

test("obetald och väntande betalning", async () => {
  const v = await reserveret();
  v.betalinger.get(v.pi)!.status = "requires_payment_method";
  assert.deepEqual(await gennemfoer(v.d, v.pi), { ok: false, kode: "ikke_betalt" });
  v.betalinger.get(v.pi)!.status = "processing";
  assert.deepEqual(await gennemfoer(v.d, v.pi), { ok: false, kode: "venter" });
});

const sendt = (antal: number, nummer: string | null = "SPOR1") => ({ id: `f-${nummer}-${antal}`, nummer, link: null, transportoer: "GLS", linjer: [{ id: "l1", antal }] });

test("☠️ pengarna dras en gång, när hela ordern har spårningsnummer", async () => {
  const v = await reserveret();
  await gennemfoer(v.d, v.pi);
  const w = v.wix.get(`w-${v.ordre}`)!;
  await foelg(v.d, v.ordre);
  assert.equal(count(v.haendelser, "traek"), 0, "inget skickat");
  w.forsendelser = [sendt(2, null)];
  await foelg(v.d, v.ordre);
  assert.equal(count(v.haendelser, "traek"), 0, "utan nummer");
  w.forsendelser = [sendt(1)];
  await foelg(v.d, v.ordre);
  assert.equal(count(v.haendelser, "traek"), 0, "en av två");
  assert.equal(count(v.haendelser, "mejl sendt"), 1);
  w.forsendelser = [sendt(1), sendt(1, "SPOR2")];
  await Promise.all([foelg(v.d, v.ordre), foelg(v.d, v.ordre)]);
  await foelg(v.d, v.ordre);
  assert.deepEqual(v.haendelser.filter((h) => h.startsWith("traek")), [`traek ${v.pi} 39800`]);
  assert.equal(count(v.haendelser, "betalt "), 1);
  assert.equal(count(v.haendelser, "mejl sendt"), 2, "ett per paket");
  assert.equal(v.ordrer.get(v.ordre)!.status, "trukket");
});

test("ordern sänktes i Wix före leveransen: bara den nya summan dras", async () => {
  const v = await reserveret();
  await gennemfoer(v.d, v.pi);
  Object.assign(v.wix.get(`w-${v.ordre}`)!, { totalOre: 19900, linjer: [{ id: "l1", antal: 1 }], forsendelser: [sendt(1)] });
  await foelg(v.d, v.ordre);
  assert.deepEqual(v.haendelser.filter((h) => h.startsWith("traek")), [`traek ${v.pi} 19900`]);
  assert.equal(v.ordrer.get(v.ordre)!.trukketOre, 19900);
});

test("ordern höjdes i Wix: aldrig mer än reservationen, och ett larm", async () => {
  const v = await reserveret();
  await gennemfoer(v.d, v.pi);
  Object.assign(v.wix.get(`w-${v.ordre}`)!, { totalOre: 99900, forsendelser: [sendt(2)] });
  await foelg(v.d, v.ordre);
  assert.deepEqual(v.haendelser.filter((h) => h.startsWith("traek")), [`traek ${v.pi} 39800`]);
  assert.equal(count(v.haendelser, "larm hoejere"), 1);
});

test("☠️ avbruten före leveransen: reservationen släpps, inget dras", async () => {
  const v = await reserveret();
  await gennemfoer(v.d, v.pi);
  v.wix.get(`w-${v.ordre}`)!.status = "CANCELED";
  await foelg(v.d, v.ordre);
  await foelg(v.d, v.ordre);
  assert.deepEqual(v.haendelser.filter((h) => /traek|ophaev/.test(h)), [`ophaev ${v.pi}`]);
  assert.equal(v.ordrer.get(v.ordre)!.status, "annulleret");
  assert.equal(count(v.haendelser, "mejl annulleret"), 1);
});

test("☠️ fem dagar utan spårningsnummer: ett larm, och inget dras", async () => {
  const v = await reserveret();
  await gennemfoer(v.d, v.pi);
  v.frem(4.9 * DYGN);
  await natet(v.d);
  assert.equal(count(v.haendelser, "larm"), 0);
  v.frem(0.2 * DYGN);
  await natet(v.d);
  await natet(v.d);
  assert.equal(count(v.haendelser, "larm dag5"), 1);
  v.frem(DYGN);
  await natet(v.d);
  assert.equal(count(v.haendelser, "larm dag6"), 1, "en påminnelse innan reservationen går ut");
  assert.equal(count(v.haendelser, "traek"), 0);
});

test("reservationen gick ut innan varan skickades: ett larm, och ordern står som udløbet", async () => {
  const v = await reserveret();
  await gennemfoer(v.d, v.pi);
  v.betalinger.get(v.pi)!.status = "canceled";
  await foelg(v.d, v.ordre);
  assert.equal(v.ordrer.get(v.ordre)!.status, "udloebet");
  assert.equal(count(v.haendelser, "larm udloebet"), 1);
  assert.equal(count(v.haendelser, "traek"), 0);
});

test("ett övergivet försök städas efter ett dygn, och ett betalt slutförs av nätet", async () => {
  const v = vaerld();
  const a = await betal(v.d, begaran);
  assert.ok(a.ok);
  v.frem(2 * 3_600_000);
  await natet(v.d);
  assert.equal(v.ordrer.get(a.ordre)!.status, "paabegyndt");
  v.frem(DYGN);
  await natet(v.d);
  assert.equal(v.ordrer.get(a.ordre)!.status, "afbrudt");
  assert.equal(count(v.haendelser, "ophaev"), 1);
  // Kunden betalade men stängde fliken, och webhooken kom aldrig.
  const b = await reserveret();
  b.frem(6 * 60_000);
  await natet(b.d);
  assert.equal(b.ordrer.get(b.ordre)!.status, "reserveret");
  assert.equal(count(b.haendelser, "mejl bekraeftelse"), 1);
});

test("ordern ligger inte i Wix efter en halvtimme: ett larm", async () => {
  const v = vaerld({ wixOpret: async () => { throw new WixAfvist(400); } });
  const r = await reserveret(v);
  await gennemfoer(v.d, r.pi);
  v.frem(31 * 60_000);
  await natet(v.d);
  await natet(v.d);
  assert.equal(count(v.haendelser, "larm ikke_i_wix"), 1);
});

const _slag: Mejlslag[] = ["bekraeftelse", "sendt", "annulleret"];
void _slag;

test("☠️ den, der køber først, får dagens fund, og det bliver meldt solgt én gang", async () => {
  const solgte: [string | undefined, number | undefined][][] = [];
  const medFund = { ...RAKNAD, rader: [{ ...rad, fund: "2027-05-10-aaaaaaaa", fundTrin: 3 }] };
  const v = await reserveret(vaerld({ raekning: async () => structuredClone(medFund), fundSolgt: async (l) => void solgte.push(l.map((x) => [x.fund, x.fundTrin])) }));
  assert.deepEqual(v.ordrer.get(v.ordre)!.linjer.map((l) => [l.fund, l.fundTrin]), [["2027-05-10-aaaaaaaa", 3]]);
  // En påbegyndt ordre er ikke et køb: fundet er stadig til salg.
  assert.deepEqual(solgte, []);
  await Promise.all([gennemfoer(v.d, v.pi), gennemfoer(v.d, v.pi)]);
  await gennemfoer(v.d, v.pi);
  assert.deepEqual(solgte, [[["2027-05-10-aaaaaaaa", 3]]]);
});

test("fundet, der ikke lod sig melde solgt, stopper hverken ordren eller mejlen, og bliver prøvet igen", async () => {
  let gange = 0;
  const medFund = { ...RAKNAD, rader: [{ ...rad, fund: "f1", fundTrin: 0 }] };
  const v = await reserveret(vaerld({ raekning: async () => structuredClone(medFund), fundSolgt: async () => { if (++gange === 1) throw new Error("nätet"); } }));
  assert.deepEqual(await gennemfoer(v.d, v.pi), { ok: true, ordre: v.ordre });
  assert.equal(count(v.haendelser, "mejl bekraeftelse"), 1);
  await gennemfoer(v.d, v.pi);
  assert.equal(gange, 2);
});
