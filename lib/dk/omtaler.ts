// Købernes omtaler, oversat til dansk. En række per vare i Wix. Ren modul.
//
// ☠️ En vares række bærer ALLE de omtaler, vi har teksten til, også de dårlige. Danske
// retningslinjer forbyder at vælge omtaler ud efter, om de er gode, og siden lover det.
//
// ☠️ Navnet er kun initialer. Alt andet bliver til "Køber", så et rigtigt navn aldrig
// kan komme ud på siden.

import type { Bild } from "./katalog.ts";
import { tillBild } from "./billedrad.ts";

export interface Omtale {
  navn: string;
  stjerner: number;
  tekst: string;
  dato?: string;
  billeder: Bild[];
  /** Skrevet af en, der har købt varen hos os. */
  koebt?: true;
}
export interface Omtalesum {
  antal: number;
  snit: number;
}

type Raa = Record<string, unknown>;
const obj = (v: unknown): Raa => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raa) : {});
const initialer = (v: unknown): string => (typeof v === "string" && /^(\p{Lu}\.){1,3}$/u.test(v) ? v : "Køber");
const dagen = (v: unknown): { dato?: string } => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? { dato: v.slice(0, 10) } : {});
const helt = (v: unknown, fra: number, til: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= fra && v <= til;

export function tillOmtaler(r: Raa | null | undefined): Omtale[] {
  const l = Array.isArray(r?.omtaler) ? (r.omtaler as unknown[]) : [];
  return l
    .flatMap((x): Omtale[] => {
      const o = obj(x);
      const tekst = typeof o.t === "string" ? o.t.trim() : "";
      if (!tekst || !helt(o.b, 1, 5)) return [];
      return [{ navn: initialer(o.n), stjerner: o.b, tekst, ...dagen(o.d), billeder: (Array.isArray(o.i) ? o.i : []).flatMap(tillBild) }];
    })
    .sort((a, b) => Number(b.billeder.length > 0) - Number(a.billeder.length > 0) || (b.dato ?? "").localeCompare(a.dato ?? ""));
}

export const snitTekst = (snit: number): string => snit.toFixed(1).replace(".", ",");
