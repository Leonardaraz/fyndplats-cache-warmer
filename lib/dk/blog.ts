// Bloggens indlæg. Teksten ligger i Wix som almindelig tekst med få tegn: "## " for en
// overskrift, "- " og "1. " for lister, "| a | b |" for tabeller, "? " for et spørgsmål,
// [tekst](/side) for et link og {{adresse, adresse}} for varer. Ren modul.

import { bind, lasVidare } from "../blogg-amnen.ts";
import { bildAdress } from "./billede.ts";
import { tillBild } from "./billedrad.ts";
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

// ── Listen og kortene ────────────────────────────────────────────────

export const EMNER = [
  { id: "boligen", navn: "Boligen" },
  { id: "haven", navn: "Haven" },
  { id: "spil", navn: "Spil og sport" },
  { id: "garage", navn: "Garage og værktøj" },
  { id: "camping", navn: "Camping" },
  { id: "dyr", navn: "Dyr" },
] as const;
type Emne = (typeof EMNER)[number]["id"];

/** Guidens emne, og hvor højt motivet står i det kvadratiske foto: 0 er øverst og 1 nederst. */
export const GUIDER: Record<string, [Emne, number]> = {
  "badevaerelse-opbevaring": ["boligen", 0.6],
  "bedste-sovesofa": ["boligen", 0.6],
  "hjemmekontor-indretning": ["boligen", 0.25],
  "hvor-hoejt-skal-tv-haenge": ["boligen", 0.1],
  "indretning-af-entre": ["boligen", 0.75],
  "indretning-af-lille-sovevaerelse": ["boligen", 0.35],
  "kunstigt-juletrae": ["boligen", 0.25],
  "sofabord-hoejde": ["boligen", 0.6],
  "spisebord-til-8-personer": ["boligen", 0.5],
  "aeblemost-hjemmelavet": ["haven", 0.1],
  "altan-indretning": ["haven", 0.85],
  "byggetilladelse-til-skur-drivhus-og-carport": ["haven", 0.55],
  "drivhus-fundament": ["haven", 0.45],
  "goedning-af-graesplaene": ["haven", 0.95],
  "hegn-i-skel": ["haven", 0.35],
  "hoejbed-jord": ["haven", 0.36],
  "pavillon-til-terrassen": ["haven", 0.5],
  "rensning-af-fliser": ["haven", 0.8],
  "basketkurv-hoejde": ["spil", 0.35],
  "billard-regler": ["spil", 0.4],
  "bordtennisbord-maal": ["spil", 0.33],
  "cornhole-regler": ["spil", 0.35],
  "dartskive-hoejde-og-afstand": ["spil", 0.35],
  "oevelser-med-haandvaegte": ["spil", 0.25],
  "garage-indretning": ["garage", 0.55],
  "hjulbolte-moment": ["garage", 0.85],
  "trailer-regler": ["garage", 0.5],
  "vaerktoejskasse-indhold": ["garage", 0.3],
  "pakkeliste-camping": ["camping", 0.55],
  "vinteropbevaring-af-campingvogn": ["camping", 0.7],
  "hoens-i-haven": ["dyr", 0.6],
  "kradsetrae-til-store-katte": ["dyr", 0.4],
};

export const emneFor = (slug: string): { id: string; navn: string } => EMNER.find((e) => e.id === GUIDER[slug]?.[0]) ?? { id: "", navn: "Guide" };

/** Knapperne over listen: de emner der har guider, i EMNERs rækkefølge. */
export const emnerMedAntal = (alle: readonly Pick<Indlaeg, "slug">[]) =>
  EMNER.map((e) => ({ ...e, namn: e.navn, antal: alle.filter((p) => emneFor(p.slug).id === e.id).length })).filter((e) => e.antal > 0);

/** Fotoet skåret i kortets form 40:21, så motivet er med. */
export function omslag({ slug, billede }: Pick<Indlaeg, "slug" | "billede">): string {
  if (!billede) return "";
  const { b, h } = billede;
  const [B, H] = b * 21 > h * 40 ? [Math.round((h * 40) / 21), h] : [b, Math.round((b * 21) / 40)];
  const y = Math.round((h - H) * (GUIDER[slug]?.[1] ?? 0.5));
  return `${bildAdress(billede)}/v1/crop/x_${Math.round((b - B) / 2)},y_${y},w_${B},h_${H}/fill/w_1200,h_630,al_c,q_85/file.jpg`;
}

export const danskDato = (iso: string): string => new Date(`${iso}T12:00:00Z`).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" });

export function blogkort(p: Indlaeg) {
  const emne = emneFor(p.slug);
  const kort = p.beskrivelse.length > 170 ? `${p.beskrivelse.slice(0, 170).replace(/\s+\S*$/, "")}…` : p.beskrivelse;
  return { url: `/blog/${p.slug}`, titel: bind(p.overskrift), ingress: bind(kort), datum: danskDato(p.dato), iso: p.dato, amne: emne.id, amneNamn: emne.navn, cover: omslag(p) };
}

export const LISTEORD = { alla: "Alle", valj: "Vælg emne", visa: "Vis alle {n} guider", las: "Læs guiden" };

/** Den kategori, teksten henviser mest til, eller tom tekst. */
export function hovedkategori(t: string): string {
  const antal = new Map<string, number>();
  for (const m of t.matchAll(/\]\(\/kategori\/([a-z0-9-]+)\)/g)) antal.set(m[1], (antal.get(m[1]) ?? 0) + 1);
  return [...antal].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

/**
 * Guiderne om det, siden sælger: den, der nævner varen, først, så den med kategorien som
 * hovedemne. En guide, der ikke selv henviser til kategorien, handler om noget andet.
 */
export function guiderOm(alle: readonly Indlaeg[], kategorier: readonly string[], vare?: string, hoejst = 2): Indlaeg[] {
  const point = ({ tekst: t }: Indlaeg): number => {
    const links = [...t.matchAll(/\]\(\/kategori\/([a-z0-9-]+)\)/g)].filter((m) => kategorier.includes(m[1])).length;
    const naevnt = vare !== undefined && blokke(t).some((b) => b.slags === "varer" && b.adresser.includes(vare));
    return links + (naevnt ? 100 : 0) + (links && kategorier.includes(hovedkategori(t)) ? 10 : 0);
  };
  return alle
    .map((p) => ({ p, n: point(p) }))
    .filter((x) => x.n > 0)
    .sort((x, y) => y.n - x.n)
    .slice(0, hoejst)
    .map((x) => x.p);
}

/** To i samme emne og de to næste, i en ring, så hver guide får links ind. */
export const laesMere = (alle: readonly Indlaeg[], slug: string): Indlaeg[] => lasVidare(alle, slug, 4, (s) => emneFor(s).id);
