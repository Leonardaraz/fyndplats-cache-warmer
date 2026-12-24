// Bloggens indlæg. Teksten ligger i Wix som almindelig tekst med få tegn: "## " for en
// overskrift, "- " og "1. " for lister, "| a | b |" for tabeller, "? " for et spørgsmål,
// [tekst](/side) for et link og {{adresse, adresse}} for varer. Ren modul.

import { tillBild } from "./rader.ts";
import type { Bild } from "./katalog.ts";

export interface Indlaeg {
  slug: string;
  titel: string;
  /** Overskriften på siden, når den er længere end titlen i Google. */
  overskrift: string;
  beskrivelse: string;
  dato: string;
  tekst: string;
  billede?: Bild;
}
export type Blok =
  | { slags: "afsnit"; tekst: string }
  | { slags: "overskrift"; niveau: 2 | 3; tekst: string }
  | { slags: "liste"; ordnet: boolean; punkter: string[] }
  | { slags: "tabel"; hoved: string[]; raekker: string[][] }
  | { slags: "varer"; adresser: string[] };
export type Bid = string | { fed: string } | { tekst: string; til: string };

const tekst = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export function tillIndlaeg(r: Record<string, unknown> | null | undefined): Indlaeg | null {
  const x = r ?? {};
  const slug = tekst(x._id);
  const titel = tekst(x.titel);
  const dato = tekst(x.dato).slice(0, 10);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || !titel || !/^\d{4}-\d{2}-\d{2}$/.test(dato)) return null;
  const [billede] = tillBild(x.billede);
  return { slug, titel, overskrift: tekst(x.overskrift) || titel, beskrivelse: tekst(x.beskrivelse), dato, tekst: tekst(x.tekst), ...(billede ? { billede } : {}) };
}

const stykker = (t: string): string[][] =>
  t
    .split(/\n\s*\n/)
    .map((s) => s.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((s) => s.length > 0);
const celler = (l: string) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());

export const sporgsmaal = (t: string): [string, string][] =>
  stykker(t).flatMap((s): [string, string][] => (s[0].startsWith("? ") && s.length > 1 ? [[s[0].slice(2), s.slice(1).join(" ")]] : []));

export function blokke(t: string): Blok[] {
  return stykker(t).flatMap((s): Blok[] => {
    const [f] = s;
    if (f.startsWith("? ")) return [];
    if (f.startsWith("### ")) return [{ slags: "overskrift", niveau: 3, tekst: f.slice(4) }];
    if (f.startsWith("## ")) return [{ slags: "overskrift", niveau: 2, tekst: f.slice(3) }];
    const varer = /^\{\{(.+)\}\}$/.exec(s.join(" "));
    if (varer) return [{ slags: "varer", adresser: varer[1].split(",").map((a) => a.trim()).filter(Boolean) }];
    if (s.every((l) => l.startsWith("- "))) return [{ slags: "liste", ordnet: false, punkter: s.map((l) => l.slice(2)) }];
    if (s.every((l) => /^\d+\. /.test(l))) return [{ slags: "liste", ordnet: true, punkter: s.map((l) => l.replace(/^\d+\. /, "")) }];
    if (s.length > 1 && s.every((l) => l.startsWith("|"))) return [{ slags: "tabel", hoved: celler(f), raekker: s.slice(1).map(celler) }];
    return [{ slags: "afsnit", tekst: s.join(" ") }];
  });
}

/** Links og fed skrift. Et link må kun gå til butikkens egne sider. */
export function indeni(t: string): Bid[] {
  const ud: Bid[] = [];
  let sidst = 0;
  for (const m of t.matchAll(/\*\*([^*]+)\*\*|\[([^\]]+)\]\((\/[a-z0-9/-]*)\)/g)) {
    if (m.index > sidst) ud.push(t.slice(sidst, m.index));
    ud.push(m[1] ? { fed: m[1] } : { tekst: m[2], til: m[3] });
    sidst = m.index + m[0].length;
  }
  if (sidst < t.length) ud.push(t.slice(sidst));
  return ud;
}
