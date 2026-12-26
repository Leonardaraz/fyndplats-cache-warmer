// Vad en sökning ger: varorna i ordning och de kategorier vars namn passar. Ren modul.

import { sokform } from "./adress.ts";
import type { Bild, Katalog, Kort } from "./katalog.ts";
import { sok, type Sokindex } from "./sok.ts";

export interface Forslag {
  antal: number;
  kategorier: { navn: string; href: string }[];
  varer: { navn: string; href: string; bild?: Bild; pris: number; fran: boolean; iLager: boolean }[];
}
type Butik = Pick<Katalog, "kort" | "kategorier" | "listor"> & { index: Sokindex };

export const soegVarer = (b: Butik, q: string): Kort[] => sok(b.index, q).flatMap((id) => b.kort.get(id) ?? []);

/** Så mange varer visar söksidan. "Stol" ger över 900, och hela listan i sidan är 700 kB. */
const SIDENS_VARER = 240;
export function soegeside(b: Butik, q: string): { varer: Kort[]; iAlt: number } {
  const alle = soegVarer(b, q);
  return { varer: alle.slice(0, SIDENS_VARER), iAlt: alle.length };
}

/** Kategorier där ett ord i namnet eller sökorden börjar som frågan. */
export function soegKategorier(b: Butik, q: string, max = 3): { navn: string; href: string }[] {
  const f = sokform(q.trim());
  if (f.length < 2) return [];
  const rang = (text: string) => {
    const t = sokform(text);
    return t.startsWith(f) ? 3 : t.split(/[^a-z0-9]+/).some((o) => o.startsWith(f)) ? 2 : 0;
  };
  return [...b.kategorier.values()]
    .filter((k) => (b.listor.get(k._id)?.length ?? 0) > 0)
    .map((k) => ({ k, p: Math.max(rang(k.namn) * 2, ...(k.sokord ?? []).map(rang)) }))
    .filter((x) => x.p > 0)
    .sort((a, c) => c.p - a.p || a.k.namn.localeCompare(c.k.namn, "da"))
    .slice(0, max)
    .map(({ k }) => ({ navn: k.namn, href: `/kategori/${k._id}` }));
}

export function forslagFor(b: Butik, q: string, max = 6): Forslag {
  const traeffer = soegVarer(b, q);
  return {
    antal: traeffer.length,
    kategorier: soegKategorier(b, q),
    varer: traeffer.slice(0, max).map((k) => ({ navn: k.namn, href: `/produkt/${k.adress}`, ...(k.bild ? { bild: k.bild } : {}), pris: k.pris, fran: k.fran, iLager: k.iLager })),
  };
}
