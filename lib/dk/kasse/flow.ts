// Den danska kassans flöde: reservera, bekräfta, lägga ordern i Wix, dra pengarna när
// varan har skickats. Ren modul: Stripe, Wix, lagringen och mejlen kommer in som
// `Kassedeps` (deps.ts), och proven kör samma kod mot minnet.
//
// ☠️ PENGARNA DRAS FÖRST NÄR HELA ORDERN HAR SPÅRNINGSNUMMER, och aldrig mer än det som
// är reserverat. Avbryts ordern i Wix före det släpps reservationen.
//
// ☠️ VARJE STEG GÅR ATT GÖRA OM. Kundens retur, Stripes webhook och nätet anropar samma
// funktioner, ofta samtidigt. Det som bara får hända en gång (mejlet, ordern i Wix,
// dragningen) tar först ett krav: en rad med fast id i lagret, som bara en kan skapa.
//
// ☠️ BELOPPET KOMMER ALDRIG FRÅN WEBBLÄSAREN. `ventetOre` är summan kunden såg. Skiljer
// den sig från serverns skapas ingenting, och kunden får se den nya.

import type { Raknad } from "../katalog.ts";
import { provKunde, type Fejl, type Kunde } from "./felter.ts";

export const KILDE = "fp-kassa-stripe-dk";
const VALUTA = "dkk";
const MINUT = 60_000;
const TIME = 60 * MINUT;
const DYGN = 24 * TIME;
/** Så länge kan ett svar från Wix dröja innan vi letar efter ordern. */
const WIX_UVIS_MS = 10 * MINUT;
const LARM_IKKE_I_WIX_MS = 30 * MINUT;
const AFBRUDT_MS = DYGN;

export type Ordrestatus = "paabegyndt" | "reserveret" | "trukket" | "annulleret" | "udloebet" | "afbrudt";

export interface Ordrelinje {
  v: string;
  t: string;
  navn: string;
  adresse: string;
  val: string[];
  billede?: string;
  prisOre: number;
  antal: number;
  /** Dagens fund (lib/dk/fund.ts), og trinnet det blev købt på. */
  fund?: string;
  fundTrin?: number;
}
export interface Ordre {
  /** Ordernumret kunden ser: "DK7K3QFP". */
  _id: string;
  /** Hemlig del av länken till orderns sida. */
  noegle: string;
  status: Ordrestatus;
  betaling: string | null;
  linjer: Ordrelinje[];
  sumOre: number;
  kunde: Kunde;
  oprettet: string;
  leveranstid: string;
  returdage: number;
  reserveret?: string;
  /** Sista stunden Stripe kan dra pengarna. */
  senestTraek?: string;
  metode?: string;
  laddning?: string;
  bekraeftet?: boolean;
  wixOrdre?: string;
  wixNummer?: string;
  /** Spårningsnumren kunden har fått mejl om. */
  meddelt?: string[];
  trukket?: string;
  trukketOre?: number;
  /** Pengar som har gått tillbaka till kunden, en rad per återbetalning. */
  tilbagebetalt?: { tid: string; ore: number }[];
}

export interface Reservation {
  id: string;
  status: string;
  beloebOre: number;
  valuta: string;
  kilde: string | null;
  ordre: string | null;
  clientSecret: string;
  laddning: string | null;
  metode: string | null;
  senestTraek: string | null;
}
export interface Forsendelse {
  id: string;
  nummer: string | null;
  link: string | null;
  transportoer: string | null;
  linjer: { id: string; antal: number }[];
}
export interface WixOrdre {
  id: string;
  nummer: string;
  status: string;
  totalOre: number;
  linjer: { id: string; antal: number }[];
  forsendelser: Forsendelse[];
}
export type Mejlslag = "bekraeftelse" | "sendt" | "annulleret";

/** Wix nekade ordern: den finns inte, och ett nytt försök är säkert. */
export class WixAfvist extends Error {
  readonly status: number;
  constructor(status: number, tekst = "") {
    super(`Wix ${status} ${tekst}`.trim());
    this.name = "WixAfvist";
    this.status = status;
  }
}

export interface Kassedeps {
  nu(): Date;
  kop(): Promise<{ kop: boolean; leveranstid: string; returdage: number }>;
  raekning(rader: unknown): Promise<Raknad>;
  /** Falskt när numret redan finns. */
  opret(o: Ordre): Promise<boolean>;
  hent(id: string): Promise<Ordre | null>;
  /** Ändrar bara om ordern har statusen `fra`. Falskt när någon annan hann före. */
  skift(id: string, fra: Ordrestatus, felter: Partial<Ordre>): Promise<boolean>;
  ret(id: string, felter: Partial<Ordre>): Promise<void>;
  /** Sant för den enda som får göra saken. */
  krav(noegle: string): Promise<boolean>;
  /** Kravets ålder i ms, eller null när det inte är taget. */
  kravAlder(noegle: string): Promise<number | null>;
  slipKrav(noegle: string): Promise<void>;
  /** Ordrar som är påbörjade eller reserverade. */
  aabne(): Promise<Ordre[]>;
  skabBetaling(o: Ordre): Promise<Reservation>;
  retBetaling(id: string, o: Ordre): Promise<Reservation>;
  hentBetaling(id: string): Promise<Reservation | null>;
  /** Drar beloppet. Samma anrop två gånger drar en gång. */
  traek(id: string, ore: number): Promise<Reservation>;
  /** Släpper reservationen. */
  ophaev(id: string): Promise<void>;
  /** Kastar WixAfvist när ordern säkert inte skapades. */
  wixOpret(o: Ordre): Promise<{ id: string; nummer: string }>;
  wixFind(ordre: string): Promise<{ id: string; nummer: string } | null>;
  wixHent(id: string): Promise<WixOrdre | null>;
  /** Bokför betalningen på ordern i Wix. Samma laddning två gånger blir en. */
  wixBetalt(id: string, o: Ordre, ore: number, laddning: string): Promise<void>;
  mejl(slag: Mejlslag, o: Ordre, forsendelse?: Forsendelse): Promise<void>;
  larm(noegle: string, tekst: string): Promise<void>;
  /** Dagens fund er solgt: prisen går tilbage til den almindelige for alle andre. */
  fundSolgt?(linjer: Ordrelinje[]): Promise<void>;
  logg(rad: string): void;
}

// ─── Betala ─────────────────────────────────────────────

export type BetalSvar =
  | { ok: true; ordre: string; noegle: string; clientSecret: string; sumOre: number }
  | { ok: false; kode: "lukket" | "tom" }
  | { ok: false; kode: "felter"; fejl: Fejl }
  | { ok: false; kode: "aendret"; raknad: Raknad }
  | { ok: false; kode: "allerede"; ordre: string; noegle: string };

const ALFABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const slump = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const nytNummer = () => `DK${[...slump(6)].map((x) => ALFABET[x % 32]).join("")}`;
const nyNoegle = () => [...slump(16)].map((x) => x.toString(16).padStart(2, "0")).join("");

/** Stripe tar emot ett nytt belopp och ett nytt försök i de här lägena. */
const KAN_RETTES = new Set(["requires_payment_method", "requires_confirmation", "requires_action"]);

export async function betal(d: Kassedeps, begaran: { rader?: unknown; kunde?: unknown; ventetOre?: unknown; ordre?: unknown; noegle?: unknown }): Promise<BetalSvar> {
  const lage = await d.kop();
  if (!lage.kop) return { ok: false, kode: "lukket" };
  const k = provKunde(begaran.kunde);
  if (!k.ok) return { ok: false, kode: "felter", fejl: k.fejl };
  const raknad = await d.raekning(begaran.rader);
  if (raknad.rader.length === 0) return { ok: false, kode: "tom" };
  if (!raknad.ok || raknad.sumOre !== begaran.ventetOre) return { ok: false, kode: "aendret", raknad };

  const felter = {
    linjer: raknad.rader.map((r) => ({
      v: r.v,
      t: r.t ?? "",
      navn: r.namn,
      adresse: r.adress ?? "",
      val: r.val,
      ...(r.bild ? { billede: r.bild.id } : {}),
      prisOre: r.prisOre,
      antal: r.antal,
      ...(r.fund ? { fund: r.fund, fundTrin: r.fundTrin ?? 0 } : {}),
    })),
    sumOre: raknad.sumOre,
    kunde: k.kunde,
    leveranstid: lage.leveranstid,
    returdage: lage.returdage,
  };

  const forrige = typeof begaran.ordre === "string" && typeof begaran.noegle === "string" ? await d.hent(begaran.ordre) : null;
  if (forrige && forrige.noegle === begaran.noegle && forrige.betaling) {
    if (forrige.status !== "paabegyndt" && forrige.status !== "afbrudt") return { ok: false, kode: "allerede", ordre: forrige._id, noegle: forrige.noegle };
    const b = await d.hentBetaling(forrige.betaling);
    if (b && (b.status === "requires_capture" || b.status === "succeeded" || b.status === "processing")) return { ok: false, kode: "allerede", ordre: forrige._id, noegle: forrige.noegle };
    if (forrige.status === "paabegyndt" && b && KAN_RETTES.has(b.status) && (await d.skift(forrige._id, "paabegyndt", felter))) {
      const ny = await d.retBetaling(b.id, { ...forrige, ...felter });
      return { ok: true, ordre: forrige._id, noegle: forrige.noegle, clientSecret: ny.clientSecret, sumOre: felter.sumOre };
    }
  }

  for (let forsoeg = 0; forsoeg < 5; forsoeg++) {
    const o: Ordre = { _id: nytNummer(), noegle: nyNoegle(), status: "paabegyndt", betaling: null, oprettet: d.nu().toISOString(), ...felter };
    if (!(await d.opret(o))) continue;
    const b = await d.skabBetaling(o);
    await d.ret(o._id, { betaling: b.id });
    return { ok: true, ordre: o._id, noegle: o.noegle, clientSecret: b.clientSecret, sumOre: o.sumOre };
  }
  throw new Error("fandt inget ledigt ordernummer");
}

// ─── Reserverat: bekräfta och lägg i Wix ────────────────

export type GennemfoerSvar = { ok: true; ordre: string } | { ok: false; kode: "venter" | "ikke_betalt" | "ukendt" | "forkert_beloeb" };

const RESERVERET = new Set(["requires_capture", "succeeded"]);

async function engang(d: Kassedeps, noegle: string, goer: () => Promise<void>): Promise<boolean> {
  if (!(await d.krav(noegle))) return false;
  try {
    await goer();
    return true;
  } catch (e) {
    await d.slipKrav(noegle);
    d.logg(`[dk-kasse] ${noegle.split("-")[0]} föll: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
    return false;
  }
}

const larmEngang = (d: Kassedeps, noegle: string, tekst: string) => engang(d, `larm-${noegle}`, () => d.larm(noegle, tekst));

async function bekraeft(d: Kassedeps, o: Ordre): Promise<void> {
  if (o.bekraeftet) return;
  if (await engang(d, `bekraeft-${o._id}`, () => d.mejl("bekraeftelse", o))) await d.ret(o._id, { bekraeftet: true });
}

async function laegIWix(d: Kassedeps, o: Ordre): Promise<void> {
  if (o.wixOrdre) return;
  const krav = `wix-${o._id}`;
  if (!(await d.krav(krav))) {
    const alder = await d.kravAlder(krav);
    if (alder === null || alder < WIX_UVIS_MS) return;
    // Någon började, men vi vet inte hur det gick. Leta innan vi lägger en till.
    const fundet = await d.wixFind(o._id);
    if (fundet) await d.ret(o._id, { wixOrdre: fundet.id, wixNummer: fundet.nummer });
    else await d.slipKrav(krav);
    return;
  }
  try {
    const w = await d.wixOpret(o);
    await d.ret(o._id, { wixOrdre: w.id, wixNummer: w.nummer });
  } catch (e) {
    d.logg(`[dk-kasse] ordern lades inte i Wix: ${e instanceof Error ? e.message.slice(0, 300) : e}`);
    if (e instanceof WixAfvist) await d.slipKrav(krav);
  }
}

/** Et fund er solgt, når betalingen er godkendt, og ikke når nogen begynder at skrive sin adresse. */
async function meldFundSolgt(d: Kassedeps, o: Ordre): Promise<void> {
  const fund = o.linjer.filter((l) => l.fund);
  if (fund.length && d.fundSolgt) await engang(d, `fund-${o._id}`, () => d.fundSolgt!(fund));
}

/** Kunden har godkänt betalningen. Säker att anropa hur ofta och hur samtidigt som helst. */
export async function gennemfoer(d: Kassedeps, betaling: string): Promise<GennemfoerSvar> {
  const b = await d.hentBetaling(betaling);
  if (!b || b.kilde !== KILDE || !b.ordre) return { ok: false, kode: "ukendt" };
  if (b.status === "processing") return { ok: false, kode: "venter" };
  if (!RESERVERET.has(b.status)) return { ok: false, kode: "ikke_betalt" };
  let o = await d.hent(b.ordre);
  if (!o || o.betaling !== b.id) return { ok: false, kode: "ukendt" };
  if (b.valuta !== VALUTA || b.beloebOre !== o.sumOre) {
    await larmEngang(d, `beloeb:${o._id}`, `Order ${o._id}: Stripe har reserverat ${b.beloebOre} öre ${b.valuta}, men ordern är på ${o.sumOre} öre. Inget är draget. Titta på betalningen ${b.id} i Stripe.`);
    return { ok: false, kode: "forkert_beloeb" };
  }
  if (o.status === "paabegyndt" || o.status === "afbrudt") {
    await d.skift(o._id, o.status, {
      status: "reserveret",
      reserveret: d.nu().toISOString(),
      ...(b.senestTraek ? { senestTraek: b.senestTraek } : {}),
      ...(b.metode ? { metode: b.metode } : {}),
      ...(b.laddning ? { laddning: b.laddning } : {}),
    });
    o = (await d.hent(o._id)) ?? o;
  }
  if (o.status === "reserveret") {
    await meldFundSolgt(d, o);
    await bekraeft(d, o);
    await laegIWix(d, o);
  }
  return { ok: true, ordre: o._id };
}

// ─── Skickat: dra pengarna. Avbrutet: släpp dem. ────────

/** Har varje vara i ordern gått iväg med ett spårningsnummer? */
export function heltSendt(w: Pick<WixOrdre, "linjer" | "forsendelser">): boolean {
  const sendt = new Map<string, number>();
  for (const f of w.forsendelser) if (f.nummer) for (const l of f.linjer) sendt.set(l.id, (sendt.get(l.id) ?? 0) + l.antal);
  return w.linjer.length > 0 && w.linjer.every((l) => (sendt.get(l.id) ?? 0) >= l.antal);
}

export async function foelg(d: Kassedeps, id: string): Promise<"venter" | "trukket" | "annulleret" | "udloebet" | "faerdig"> {
  const o = await d.hent(id);
  if (!o || o.status !== "reserveret" || !o.wixOrdre || !o.betaling) return "faerdig";
  const [w, b] = await Promise.all([d.wixHent(o.wixOrdre), d.hentBetaling(o.betaling)]);
  if (!w || !b) {
    await larmEngang(d, `vaek:${o._id}`, `Order ${o._id}: ${w ? "betalningen finns inte i Stripe" : "ordern finns inte längre i Wix"}. Inget är draget.`);
    return "venter";
  }

  if (w.status === "CANCELED") {
    if (b.status === "requires_capture") await d.ophaev(b.id);
    if (await d.skift(o._id, "reserveret", { status: "annulleret" })) await engang(d, `annulleret-${o._id}`, () => d.mejl("annulleret", o));
    return "annulleret";
  }
  if (b.status === "canceled") {
    await d.skift(o._id, "reserveret", { status: "udloebet" });
    await larmEngang(d, `udloebet:${o._id}`, `Order ${o._id} (Wix ${w.nummer}): reservationen har gått ut hos Stripe och inget är draget. Skicka inte varan utan ny betalning, och kontakta kunden om den redan har gått iväg.`);
    return "udloebet";
  }

  const meddelt = new Set(o.meddelt ?? []);
  for (const f of w.forsendelser) {
    if (!f.nummer || meddelt.has(f.nummer)) continue;
    if (await engang(d, `sendt-${o._id}-${f.nummer}`, () => d.mejl("sendt", o, f))) {
      meddelt.add(f.nummer);
      await d.ret(o._id, { meddelt: [...meddelt] });
    }
  }
  if (!heltSendt(w)) return "venter";

  // Sänktes ordern i Wix (en vara togs bort) dras bara det som är kvar.
  const ore = Math.min(w.totalOre, o.sumOre);
  if (b.status === "requires_capture") {
    const krav = `traek-${o._id}`;
    if (!(await d.krav(krav))) {
      // En körning som dog mitt i släpper kravet efter en stund. Stripe drar ändå bara en gång.
      if (((await d.kravAlder(krav)) ?? 0) > WIX_UVIS_MS) await d.slipKrav(krav);
      return "venter";
    }
    if (w.totalOre > o.sumOre) {
      await larmEngang(d, `hoejere:${o._id}`, `Order ${o._id} (Wix ${w.nummer}) är högre i Wix än det kunden betalade för. Bara reservationen dras.`);
    }
    try {
      await d.traek(b.id, ore);
    } catch (e) {
      await d.slipKrav(krav);
      await larmEngang(d, `traek:${o._id}`, `Order ${o._id} (Wix ${w.nummer}) är skickad, men Stripe kunde inte dra pengarna: ${e instanceof Error ? e.message.slice(0, 200) : e}. Jobbet försöker igen.`);
      return "venter";
    }
  } else if (b.status !== "succeeded") return "venter";
  await d.wixBetalt(w.id, o, ore, b.laddning ?? b.id);
  await d.skift(o._id, "reserveret", { status: "trukket", trukket: d.nu().toISOString(), trukketOre: ore });
  return "trukket";
}

// ─── Nätet ──────────────────────────────────────────────

const alderMs = (d: Kassedeps, iso: string | undefined) => (iso ? d.nu().getTime() - Date.parse(iso) : 0);

/** Tar allt som blev liggande. Körs av jobbet, och `fortsaet` säger nej när tiden tar slut. */
export async function natet(d: Kassedeps, fortsaet: () => boolean = () => true): Promise<{ ordrer: number; fejl: number }> {
  let fejl = 0;
  const ordrer = await d.aabne();
  for (const o of ordrer) {
    if (!fortsaet()) break;
    try {
      if (o.status === "paabegyndt") await paabegyndt(d, o);
      else await reserveret(d, o);
    } catch (e) {
      fejl++;
      d.logg(`[dk-kasse] nätet föll på en order: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
    }
  }
  return { ordrer: ordrer.length, fejl };
}

async function paabegyndt(d: Kassedeps, o: Ordre): Promise<void> {
  const b = o.betaling ? await d.hentBetaling(o.betaling) : null;
  if (b && RESERVERET.has(b.status)) return void (await gennemfoer(d, b.id));
  if (alderMs(d, o.oprettet) < AFBRUDT_MS || b?.status === "processing") return;
  if (b && b.status !== "canceled") await d.ophaev(b.id);
  await d.skift(o._id, "paabegyndt", { status: "afbrudt" });
}

async function reserveret(d: Kassedeps, o: Ordre): Promise<void> {
  await bekraeft(d, o);
  const alder = alderMs(d, o.reserveret);
  if (!o.wixOrdre) {
    await laegIWix(d, o);
    if (!(await d.hent(o._id))?.wixOrdre && alder > LARM_IKKE_I_WIX_MS) {
      await larmEngang(d, `ikke_i_wix:${o._id}`, `Order ${o._id} är betald men ligger inte i Wix efter en halvtimme. Kunden har fått sin bekräftelse. Jobbet försöker igen var 15:e minut.`);
    }
    return;
  }
  if ((await foelg(d, o._id)) !== "venter") return;
  for (const dag of [6, 5]) {
    if (alder < dag * DYGN) continue;
    const frist = o.senestTraek ? ` Stripe släpper reservationen ${o.senestTraek.slice(0, 16).replace("T", " ")} (UTC).` : "";
    await larmEngang(d, `dag${dag}:${o._id}`, `Order ${o._id} (Wix ${o.wixNummer ?? "?"}) har inget spårningsnummer på ${dag} dagar. Inget är draget.${frist} Lägg in spårningsnumret i Wix, eller avbryt ordern där.`);
    return;
  }
}
