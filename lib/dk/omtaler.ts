// Købernes omtaler, oversat til dansk. En række per vare i Wix. Ren modul.
//
// ☠️ Navnet er kun initialer. Alt andet bliver til "Køber", så et rigtigt navn aldrig
// kan komme ud på siden.

import type { Bild } from "./katalog.ts";
import { tillBild } from "./rader.ts";

export interface Omtale {
  navn: string;
  stjerner: number;
  tekst: string;
  dato?: string;
  billeder: Bild[];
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

export function tillSum(r: Raa | null | undefined): Omtalesum | null {
  if (!r || !helt(r.antal, 1, 100_000) || typeof r.snit !== "number" || r.snit < 1 || r.snit > 5) return null;
  return { antal: r.antal, snit: Math.round(r.snit * 10) / 10 };
}

export const snitTekst = (snit: number): string => snit.toFixed(1).replace(".", ",");

/** Betyget per vare, sådan som motoren svarer: `{ betyg: { id: { antal, snitt } } }`. */
export function tillBetyg(j: unknown): Map<string, Omtalesum> {
  const ud = new Map<string, Omtalesum>();
  for (const [id, v] of Object.entries(obj(obj(j).betyg))) {
    const sum = tillSum({ antal: obj(v).antal, snit: obj(v).snitt });
    if (sum) ud.set(id, sum);
  }
  return ud;
}

/** De oversatte omtalers id hos motoren (`r`), så de ikke vises to gange. */
export const oversatteId = (r: Raa | null | undefined): Set<string> => new Set((Array.isArray(r?.omtaler) ? r.omtaler : []).flatMap((x) => (typeof obj(x).r === "string" ? [obj(x).r as string] : [])));

/** Omtalerne på svensk, sådan som motoren svarer, uden dem, der allerede er oversat. */
export function tillSvenske(j: unknown, oversatte: ReadonlySet<string>): Omtale[] {
  const l = obj(j).reviews;
  return (Array.isArray(l) ? l : []).flatMap((x): Omtale[] => {
    const o = obj(x);
    const tekst = typeof o.text === "string" ? o.text.trim() : "";
    if (!tekst || !helt(o.rating, 1, 5) || oversatte.has(String(o.reviewIdAE))) return [];
    const billeder = (Array.isArray(o.imageUrls) ? o.imageUrls : []).flatMap((u): Bild[] => {
      const id = /^https:\/\/static\.wixstatic\.com\/media\/([\w~.-]+)/.exec(String(u))?.[1];
      return id ? [{ id, b: 96, h: 96 }] : [];
    });
    return [{ navn: initialer(o.displayName), stjerner: o.rating, tekst, ...dagen(o.date), billeder }];
  });
}
