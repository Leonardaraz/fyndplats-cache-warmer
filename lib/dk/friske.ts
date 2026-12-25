// Vilka sidor som ska byggas om när en rad i Wix har ändrats. Ren modul.
//
// Sidorna sparas i ett dygn. Jobbet (/api/cron/dk-friske) frågar var 15:e minut efter
// ändrade rader och bygger om just de sidorna, så att priset på sidan stämmer.

import type { Katalog } from "./katalog.ts";
import { graenser, stiAf } from "./prissider.ts";

export interface Aendret {
  /** Varor med ändrat pris, lager eller text. */
  varer: string[];
  kategorier: string[];
  /** Läget eller leveranstiden är ändrad: varje sida visar den. */
  alt: boolean;
  /** Varor bland dagens fynd vars pris fallit, eller som sålts. Bara deras egna sidor visar det. */
  fund?: string[];
  /** Adresserna på ändrade varurader, också dem katalogen inte har än. */
  adresser?: string[];
}
/** Fler än så: allt byggs om. En vanlig dag ändras några hundra varor. */
const FOR_MANGE = 2000;

export function stierAtForny(k: Pick<Katalog, "varor" | "kategorier"> & Partial<Pick<Katalog, "listor">>, a: Aendret): string[] | "alt" {
  if (a.alt || a.varer.length > FOR_MANGE) return "alt";
  const ud = new Set<string>((a.adresser ?? []).map((x) => `/produkt/${x}`));
  const temaer = [...k.kategorier.values()].filter((x) => x.samler);
  const kategori = (id: string) => {
    if (ud.has(`/kategori/${id}`)) return;
    ud.add(`/kategori/${id}`);
    for (const g of graenser(k.listor?.get(id) ?? [])) ud.add(`/kategori/${id}/${stiAf(g)}`);
    const avd = k.kategorier.get(id)?.avdelning;
    if (avd) kategori(avd);
    for (const t of temaer) if (t.samler!.includes(id)) kategori(t._id);
  };
  const varer = new Set(a.varer.filter((id) => k.varor.has(id)));
  for (const id of varer) {
    const v = k.varor.get(id)!;
    ud.add(`/produkt/${v.adress}`);
    if (v.kategori) kategori(v.kategori);
  }
  if (varer.size) {
    ud.add("/").add("/tilbud");
    for (const x of k.kategorier.values()) if (x.varor.some((id) => varer.has(id))) kategori(x._id);
  }
  a.kategorier.forEach(kategori);
  if (a.kategorier.length) ud.add("/").add("/kategorier");
  const fund = (a.fund ?? []).flatMap((id) => k.varor.get(id)?.adress ?? []);
  if (a.fund?.length) for (const s of ["/", "/dagens-fund", ...fund.map((x) => `/produkt/${x}`)]) ud.add(s);
  return [...ud].sort();
}

type Rad = { _id?: unknown; adress?: unknown };
/** Siderne, Bing får besked om: nye tekster, eller alt, når læget er skiftet. Priser tæller ikke. */
export function attAnmaela(sider: string[], a: { alt: boolean; varor: Rad[]; kategorier: Rad[] }): string[] {
  if (a.alt) return sider;
  const findes = new Set(sider);
  return [...a.varor.map((r) => `/produkt/${r.adress}`), ...a.kategorier.map((r) => `/kategori/${r._id}`)].filter((s) => findes.has(s));
}
