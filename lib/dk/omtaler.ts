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
const helt = (v: unknown, fra: number, til: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= fra && v <= til;

export function tillOmtaler(r: Raa | null | undefined): Omtale[] {
  const l = Array.isArray(r?.omtaler) ? (r.omtaler as unknown[]) : [];
  return l
    .flatMap((x): Omtale[] => {
      const o = (x && typeof x === "object" ? x : {}) as Raa;
      const tekst = typeof o.t === "string" ? o.t.trim() : "";
      if (!tekst || !helt(o.b, 1, 5)) return [];
      const navn = typeof o.n === "string" && /^(\p{Lu}\.){1,3}$/u.test(o.n) ? o.n : "Køber";
      const dato = typeof o.d === "string" && /^\d{4}-\d{2}-\d{2}/.test(o.d) ? o.d.slice(0, 10) : undefined;
      return [{ navn, stjerner: o.b, tekst, ...(dato ? { dato } : {}), billeder: (Array.isArray(o.i) ? o.i : []).flatMap(tillBild) }];
    })
    .sort((a, b) => Number(b.billeder.length > 0) - Number(a.billeder.length > 0) || (b.dato ?? "").localeCompare(a.dato ?? ""));
}

export function tillSum(r: Raa | null | undefined): Omtalesum | null {
  if (!r || !helt(r.antal, 1, 100_000) || typeof r.snit !== "number" || r.snit < 1 || r.snit > 5) return null;
  return { antal: r.antal, snit: Math.round(r.snit * 10) / 10 };
}

export const snitTekst = (snit: number): string => snit.toFixed(1).replace(".", ",");
