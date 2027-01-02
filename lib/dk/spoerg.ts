// Kundens spørgsmål fra formularen på /kundeservice. Ren modul.
//
// ☠️ Et spørgsmål kommer altid frem: en ukendt vare, eller et katalog, der er nede, fjerner
// kun varens navn fra mailen.

export interface Spoergsmaal {
  navn: string;
  mejl: string;
  ordre: string;
  besked: string;
  /** Varens adresse, eller tomt. */
  vare: string;
}
export type Spoergefejl = Partial<Record<"navn" | "mejl" | "besked", string>>;
export interface Spoergedeps {
  /** Varens navn, eller null. */
  vare(adresse: string): Promise<string | null>;
  send(s: Spoergsmaal, varenavn: string | null, noegle: string): Promise<void>;
}

const ADRESSE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function provSpoergsmaal(x: unknown): { ok: true; s: Spoergsmaal } | { ok: false; fejl: Spoergefejl } {
  const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const t = (k: string, max: number) => (typeof r[k] === "string" ? (r[k] as string).trim().slice(0, max) : "");
  const linje = (k: string, max: number) => t(k, 4 * max).replace(/\s+/g, " ").slice(0, max);
  const vare = t("vare", 160);
  const s: Spoergsmaal = { navn: linje("navn", 120), mejl: linje("mejl", 120).toLowerCase(), ordre: linje("ordre", 40).toUpperCase(), besked: t("besked", 5000), vare: ADRESSE.test(vare) ? vare : "" };
  const fejl: Spoergefejl = {};
  if (!s.navn) fejl.navn = "Skriv dit navn.";
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[a-z]{2,}$/.test(s.mejl)) fejl.mejl = "Skriv den e-mailadresse, vi skal svare på.";
  if (!s.besked) fejl.besked = "Skriv dit spørgsmål.";
  return Object.keys(fejl).length ? { ok: false, fejl } : { ok: true, s };
}

export async function modtagSpoergsmaal(d: Spoergedeps, x: unknown): Promise<{ ok: true } | { ok: false; fejl: Spoergefejl }> {
  // Det skjulte felt ser kun robotter.
  if (x && typeof x === "object" && (x as Record<string, unknown>).hp) return { ok: true };
  const p = provSpoergsmaal(x);
  if (!p.ok) return p;
  const navn = p.s.vare ? await d.vare(p.s.vare).catch(() => null) : null;
  await d.send(p.s, navn, await noegleAf(p.s));
  return { ok: true };
}

/** Samme spørgsmål giver samme nøgle, så et dobbelt tryk bliver til én mail. */
async function noegleAf(s: Spoergsmaal): Promise<string> {
  const sum = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(s)));
  return Array.from(new Uint8Array(sum).slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** ☠️ Varen står efter #. I selve adressen ville hver vare få sin egen side med samme formular. */
export const spoergLink = (adresse: string): string => `/kundeservice#vare=${adresse}`;

export function vareAf(hash: string): string {
  const vare = /^#vare=(.+)$/.exec(hash)?.[1] ?? "";
  return ADRESSE.test(vare) ? vare : "";
}
