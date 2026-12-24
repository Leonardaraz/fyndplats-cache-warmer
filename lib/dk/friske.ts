// Vilka sidor som ska byggas om när en rad i Wix har ändrats. Ren modul.
//
// Sidorna sparas i ett dygn. Jobbet (/api/cron/dk-friske) frågar var 15:e minut efter
// ändrade rader och bygger om just de sidorna, så att priset på sidan stämmer.

import type { Katalog } from "./katalog.ts";

export interface Aendret {
  /** Varor med ändrat pris, lager eller text. */
  varer: string[];
  kategorier: string[];
  /** Läget eller leveranstiden är ändrad: varje sida visar den. */
  alt: boolean;
}
/** Fler än så: allt byggs om. En vanlig dag ändras några hundra varor. */
const FOR_MANGE = 2000;

export function stierAtForny(k: Pick<Katalog, "varor" | "kategorier">, a: Aendret): string[] | "alt" {
  if (a.alt || a.varer.length > FOR_MANGE) return "alt";
  const ud = new Set<string>();
  const kategori = (id: string) => {
    ud.add(`/kategori/${id}`);
    const avd = k.kategorier.get(id)?.avdelning;
    if (avd) ud.add(`/kategori/${avd}`);
  };
  const varer = new Set(a.varer);
  for (const id of varer) {
    const v = k.varor.get(id);
    if (!v) continue;
    ud.add("/");
    ud.add(`/produkt/${v.adress}`);
    if (v.kategori) kategori(v.kategori);
  }
  if (varer.size) for (const x of k.kategorier.values()) if (x.varor.some((id) => varer.has(id))) kategori(x._id);
  a.kategorier.forEach(kategori);
  return [...ud].sort();
}
