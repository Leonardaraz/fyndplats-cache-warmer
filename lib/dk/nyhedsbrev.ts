// Nyhedsbrevet: kunden siger ja på siden, bekræfter i en mail og kan altid afmelde sig.
// Ren modul: lageret og mailen kommer ind som `Nyhedsdeps`.
//
// ☠️ INGEN REKLAME UDEN ET BEKRÆFTET JA (markedsføringsloven § 10). Forbrugerombudsmandens
// vejledning om spamforbuddet: teksten ved feltet siger hvem, hvordan, om hvad, og at man
// kan trække det tilbage. Feltet er aldrig krydset af på forhånd. Vi skal kunne bevise det,
// så rækken bærer teksten, stedet og tiderne, til to år efter afmeldingen.
//
// ☠️ SVARET ER DET SAMME, HVAD ENTEN ADRESSEN ER TILMELDT ELLER EJ. Ellers kan enhver
// spørge, hvem der får vores mails.

import { normaliseraEpost } from "../medlem/inloggning.ts";

const MINUT = 60_000;
const DOEGN = 1440 * MINUT;
export const BEKRAEFT_DAGE = 14;
const BEVIS_DAGE = 730;
const HOEJST_PR_DOEGN = 3;

export interface Tilmelding {
  /** Tilfældigt, og den hemmelige del af linkene i mailene. */
  _id: string;
  mejl: string;
  status: "venter" | "aktiv" | "afmeldt";
  /** Teksten, kunden sagde ja til. */
  tekst: string;
  sted: string;
  tilmeldt: string;
  bekraeftet?: string;
  afmeldt?: string;
  /** Sidste mail, der blev sendt med samtykket. */
  brugt?: string;
}
export interface Nyhedsdeps {
  nu(): Date;
  /** 32 tegn, der ikke kan gættes. */
  nytId(): string;
  tekst(): string;
  forMejl(mejl: string): Promise<Tilmelding[]>;
  hent(id: string): Promise<Tilmelding | null>;
  opret(t: Tilmelding): Promise<void>;
  ret(id: string, felter: Partial<Tilmelding>): Promise<void>;
  slet(idn: string[]): Promise<void>;
  /** Ubekræftede fra før `tilmeldtFoer` og afmeldte fra før `afmeldtFoer`. */
  gamle(tilmeldtFoer: string, afmeldtFoer: string): Promise<string[]>;
  sendBekraeft(t: Tilmelding): Promise<void>;
  sendAfmeldt(t: Tilmelding): Promise<void>;
  logg(rad: string): void;
}
export type Tilmeldsvar = { ok: true } | { ok: false; kode: "mejl" | "samtykke" };
export type Bekraeftsvar = { ok: true } | { ok: false; kode: "udloebet" };
export type Afmeldsvar = { ok: true } | { ok: false; kode: "ukendt" };

export function samtykketekst(navn: string): string {
  const hvem = /^fyndplats/i.test(navn) ? navn : `${navn} (Fyndplats)`;
  return `Ja tak, ${hvem} må sende mig e-mails med tilbud, nye varer og gode råd om møbler, have, værktøj og udstyr til hjem, bil, kæledyr og fritid, og en påmindelse, når jeg efterlader varer i kurven. Jeg kan altid trække mit samtykke tilbage, for eksempel med linket i hver mail.`;
}

const aktiv = (raekker: Tilmelding[]) => raekker.find((r) => r.status === "aktiv") ?? null;
const find = async (d: Nyhedsdeps, id: unknown) => (typeof id === "string" && /^[a-z0-9]{32}$/.test(id) ? d.hent(id) : null);

export async function tilmeld(d: Nyhedsdeps, x: { mejl?: unknown; ja?: unknown; sted?: unknown }): Promise<Tilmeldsvar> {
  const mejl = normaliseraEpost(x.mejl);
  if (!mejl) return { ok: false, kode: "mejl" };
  if (x.ja !== true) return { ok: false, kode: "samtykke" };
  const nu = d.nu();
  const raekker = await d.forMejl(mejl);
  const alder = (r: Tilmelding) => nu.getTime() - Date.parse(r.tilmeldt);
  const iDag = raekker.filter((r) => r.status === "venter" && alder(r) < DOEGN);
  // Mailen fra for et øjeblik siden er på vej, og ingen skal kunne fylde en andens indbakke.
  if (aktiv(raekker) || iDag.length >= HOEJST_PR_DOEGN || iDag.some((r) => alder(r) < 10 * MINUT)) return { ok: true };
  const t: Tilmelding = {
    _id: d.nytId(),
    mejl,
    status: "venter",
    tekst: d.tekst(),
    sted: typeof x.sted === "string" && /^[a-z]{1,20}$/.test(x.sted) ? x.sted : "side",
    tilmeldt: nu.toISOString(),
  };
  await d.opret(t);
  try {
    await d.sendBekraeft(t);
  } catch (e) {
    await d.slet([t._id]);
    throw e;
  }
  return { ok: true };
}

export async function bekraeft(d: Nyhedsdeps, id: unknown): Promise<Bekraeftsvar> {
  const t = await find(d, id);
  if (t?.status === "aktiv") return { ok: true };
  const nu = d.nu();
  if (!t || t.status === "afmeldt" || nu.getTime() - Date.parse(t.tilmeldt) > BEKRAEFT_DAGE * DOEGN) return { ok: false, kode: "udloebet" };
  const andre = (await d.forMejl(t.mejl)).filter((r) => r._id !== t._id);
  if (aktiv(andre)) {
    await d.slet([t._id]);
    return { ok: true };
  }
  await d.ret(t._id, { status: "aktiv", bekraeftet: nu.toISOString() });
  const ubrugte = andre.filter((r) => r.status === "venter").map((r) => r._id);
  if (ubrugte.length) await d.slet(ubrugte);
  return { ok: true };
}

export async function afmeld(d: Nyhedsdeps, id: unknown): Promise<Afmeldsvar> {
  const t = await find(d, id);
  if (!t) return { ok: false, kode: "ukendt" };
  const alle = await d.forMejl(t.mejl);
  const aktive = alle.filter((r) => r.status === "aktiv");
  for (const r of aktive) await d.ret(r._id, { status: "afmeldt", afmeldt: d.nu().toISOString() });
  const ubrugte = alle.filter((r) => r.status === "venter").map((r) => r._id);
  if (ubrugte.length) await d.slet(ubrugte);
  // Vejledningen: afmeldingen bør kvitteres. Den gælder, også når kvitteringen ikke går afsted.
  if (aktive.length) await d.sendAfmeldt(t).catch((e) => d.logg(`[dk-nyhed] kvittensen föll: ${e instanceof Error ? e.message.slice(0, 200) : e}`));
  return { ok: true };
}

/** Det bekræftede samtykke for adressen, eller null. Den eneste vej til at sende reklame. */
export const samtykke = async (d: Pick<Nyhedsdeps, "forMejl">, mejl: string): Promise<Tilmelding | null> => aktiv(await d.forMejl(mejl));

export async function ryd(d: Nyhedsdeps): Promise<number> {
  const foer = (dage: number) => new Date(d.nu().getTime() - dage * DOEGN).toISOString();
  const idn = await d.gamle(foer(BEKRAEFT_DAGE), foer(BEVIS_DAGE));
  if (idn.length) await d.slet(idn);
  return idn.length;
}
