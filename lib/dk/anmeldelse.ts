// Kundernes egne omtaler, skrevet på ordrens side. Ren modul.
//
// ☠️ Kun den, der har købt varen, kan skrive, og alle omtaler vises, også de dårlige. Siden
// lover begge dele, og dansk lov kræver det. En omtale skjules kun i Wix (feltet `skjult`),
// og kun når den er ulovlig, grov eller ikke handler om varen.

import type { Omtale, Omtalesum } from "./omtaler.ts";

export interface Anmeldelse {
  /** Ordre og vare: skriver kunden igen, retter den sin egen. */
  _id: string;
  vare: string;
  ordre: string;
  navn: string;
  stjerner: number;
  tekst: string;
  dato: string;
}
export interface Anmeldelsesdeps {
  nu(): Date;
  ordre(id: string): Promise<{ status: string; noegle: string; linjer: { v: string; navn: string }[]; kunde: { fornavn: string; efternavn: string } } | null>;
  /** Ny række, eller ny karakter og tekst på kundens egen. */
  gem(a: Anmeldelse): Promise<void>;
  /** Til os. */
  besked(a: Anmeldelse, varenavn: string): Promise<void>;
  logg(rad: string): void;
}
type Raa = Record<string, unknown>;
const obj = (v: unknown): Raa => (v && typeof v === "object" ? (v as Raa) : {});

export const MAX_TEKST = 2000;
const LINK = /https?:|www\.|\b[\w-]+\.(?:dk|se|com|net|org|eu)\b/i;
const KONTAKT = /[^\s@]+@[^\s@]+\.\w|(?:\+45\s*)?\b\d{2}\s\d{2}\s\d{2}\s\d{2}\b|\b\d{8}\b/;

export function provAnmeldelse(x: unknown): { ok: true; stjerner: number; tekst: string } | { ok: false; fejl: string } {
  const r = obj(x);
  const stjerner = r.stjerner;
  const tekst = typeof r.tekst === "string" ? r.tekst.trim().slice(0, MAX_TEKST) : "";
  if (typeof stjerner !== "number" || !Number.isInteger(stjerner) || stjerner < 1 || stjerner > 5) return { ok: false, fejl: "Vælg, hvor mange stjerner du giver." };
  if (tekst.length < 5) return { ok: false, fejl: "Skriv et par ord om varen." };
  if (LINK.test(tekst) || KONTAKT.test(tekst)) return { ok: false, fejl: "Skriv uden links, e-mailadresser og telefonnumre. Omtalen kan læses af alle." };
  return { ok: true, stjerner, tekst };
}

const ALFABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ";
/**
 * Kundens initialer. ☠️ Q, W, X, Y og Z og to bogstaver i alfabetisk rækkefølge ligner noget
 * opdigtet (Leonards regel 2026-10-30). Så står der "Køber": de rigtige byttes aldrig til andre.
 */
export function initialerAf(fornavn: string, efternavn: string): string {
  const bogstaver = [fornavn, efternavn].flatMap((n) => /\p{L}/u.exec(n)?.[0].toLocaleUpperCase("da") ?? []);
  const [a, b] = bogstaver.map((x) => ALFABET.indexOf(x));
  if (bogstaver.some((x) => "QWXYZ".includes(x)) || (a >= 0 && b === a + 1)) return "Køber";
  return bogstaver.map((x) => `${x}.`).join("") || "Køber";
}

export async function modtagAnmeldelse(d: Anmeldelsesdeps, x: unknown): Promise<{ ok: true } | { ok: false; kode: "ordre" } | { ok: false; kode: "tekst"; fejl: string }> {
  const r = obj(x);
  const o = typeof r.o === "string" ? await d.ordre(r.o.slice(0, 40)) : null;
  const linje = o?.linjer.find((l) => l.v === r.v);
  if (!o || !linje || o.noegle !== r.k || o.status !== "trukket") return { ok: false, kode: "ordre" };
  const p = provAnmeldelse(x);
  if (!p.ok) return { ok: false, kode: "tekst", fejl: p.fejl };
  const ordre = r.o as string;
  const a: Anmeldelse = { _id: `${ordre}-${linje.v.slice(0, 8)}`, vare: linje.v, ordre, navn: initialerAf(o.kunde.fornavn, o.kunde.efternavn), stjerner: p.stjerner, tekst: p.tekst, dato: d.nu().toISOString().slice(0, 10) };
  await d.gem(a);
  await d.besked(a, linje.navn).catch((e) => d.logg(`[dk-omtale] beskeden till oss gick inte iväg: ${e instanceof Error ? e.message.slice(0, 200) : e}`));
  return { ok: true };
}

/** En række fra Wix. Den skjulte, og en række med en fejl, bliver til ingenting. */
export function tillAnmeldelse(rad: unknown): Anmeldelse | null {
  const r = obj(rad);
  const { _id, vare, ordre, navn, stjerner, tekst, dato, skjult } = r;
  if (skjult === true || typeof vare !== "string" || typeof tekst !== "string" || !tekst.trim() || typeof stjerner !== "number" || !Number.isInteger(stjerner) || stjerner < 1 || stjerner > 5) return null;
  return { _id: String(_id), vare, ordre: String(ordre ?? ""), navn: typeof navn === "string" && navn ? navn : "Køber", stjerner, tekst: tekst.trim(), dato: String(dato ?? "").slice(0, 10) };
}

export const egneOmtaler = (egne: Anmeldelse[]): Omtale[] =>
  [...egne].sort((a, b) => b.dato.localeCompare(a.dato)).map((a) => ({ navn: a.navn, stjerner: a.stjerner, tekst: a.tekst, ...(a.dato ? { dato: a.dato } : {}), billeder: [], koebt: true }));

/** Producentens karakter og vores egne kunders, vejet efter antal. */
export function samletKarakter(producent: Omtalesum | undefined, egne: { stjerner: number }[]): Omtalesum | undefined {
  if (!egne.length) return producent;
  const antal = (producent?.antal ?? 0) + egne.length;
  const sum = (producent ? producent.snit * producent.antal : 0) + egne.reduce((s, a) => s + a.stjerner, 0);
  return { antal, snit: Math.round((sum / antal) * 10) / 10 };
}
