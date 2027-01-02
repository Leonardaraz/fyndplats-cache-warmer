// Filtren och sorteringen på kategorisidan. Ren modul: listan räknas i webbläsaren.
import type { Kort } from "./katalog.ts";

export type Orden = "anbefalet" | "billigst" | "dyrest";
export interface Valg {
  lav?: number;
  hoj?: number;
  farver: string[];
  mat: string[];
  /** Bara varor som går att köpa. */
  lager: boolean;
}
export const INGEN: Valg = { farver: [], mat: [], lager: false };

/** Färgfamiljerna och hur pricken ser ut. Raderna i Wix bär namnen. */
export const FARVER: Record<string, string> = {
  sort: "#1c1c1c", hvid: "#ffffff", grå: "#9a9a9a", sølv: "#c9ccd1", brun: "#7a4e2d", natur: "#d9b98a", beige: "#e6d8c0", guld: "#c9a24b",
  grøn: "#3f7d4e", blå: "#2f5fa8", rød: "#b3261e", rosa: "#e7a6b5", gul: "#e9c23a", orange: "#d9711c", lilla: "#7b5aa6",
  gennemsigtig: "linear-gradient(135deg,#fff 45%,#cfd6da 50%,#fff 55%)", flerfarvet: "conic-gradient(#b3261e,#e9c23a,#3f7d4e,#2f5fa8,#b3261e)",
};

const NAGON = (vill: string[], har: string[] | undefined) => vill.length === 0 || vill.some((x) => har?.includes(x));
const passar = (k: Kort, v: Valg) =>
  (v.lav === undefined || k.pris >= v.lav) && (v.hoj === undefined || k.pris <= v.hoj) && NAGON(v.farver, k.farver) && NAGON(v.mat, k.mat) && (!v.lager || k.iLager);

export const filtrer = (kort: Kort[], v: Valg): Kort[] => kort.filter((k) => passar(k, v));

/** Så många varor varje färg eller material ger med de andra filtren som de är. Flest först. */
export function antalPer(kort: Kort[], v: Valg, felt: "farver" | "mat"): Map<string, number> {
  const ud = new Map<string, number>();
  for (const k of filtrer(kort, { ...v, [felt]: [] })) for (const x of k[felt] ?? []) ud.set(x, (ud.get(x) ?? 0) + 1);
  return new Map([...ud].sort((a, b) => b[1] - a[1]));
}

export function prisgraenser(kort: Kort[]): { min: number; max: number; trin: number } | null {
  if (kort.length === 0) return null;
  const priser = kort.map((k) => k.pris);
  const lavest = Math.min(...priser);
  const hojest = Math.max(...priser);
  if (hojest - lavest < 50) return null;
  const trin = hojest > 2000 ? 50 : 10;
  const jaemn = trin * 10;
  return { min: Math.floor(lavest / jaemn) * jaemn, max: Math.ceil(hojest / jaemn) * jaemn, trin };
}

/** "2.000 kr." er to tusind. Et tomt felt er ingen grænse (null), og skrald ændrer intet (undefined). */
export function laesBeloeb(s: string): number | null | undefined {
  if (!s.trim()) return null;
  const tal = /\d[\d. ]*(?:,\d+)?/.exec(s)?.[0];
  return tal ? Math.round(Number(tal.replace(/[. ]/g, "").replace(",", "."))) : undefined;
}

/** Prisen fra og til. Yderpunkterne er ingen grænse, og den laveste er altid et trin under den højeste. */
export function medGraenser({ farver, mat, lager }: Valg, g: { min: number; max: number; trin: number }, lav: number, hoj: number): Valg {
  const fra = Math.max(g.min, Math.min(lav, g.max - g.trin));
  const til = Math.min(g.max, Math.max(hoj, fra + g.trin));
  return { ...(fra > g.min ? { lav: fra } : {}), ...(til < g.max ? { hoj: til } : {}), farver, mat, lager };
}

const SOEJLER = 18;
export interface Facetter {
  farver: [string, number][];
  mat: [string, number][];
  pris: { min: number; max: number; trin: number } | null;
  /** Så många varor i varje del av prisskalan, för staplarna över reglaget. */
  soejler: number[];
  udsolgte: boolean;
}
/** Det panelen visar. Servern räknar den på hela listan, webbläsaren när något väljs. */
export function facetter(kort: Kort[], v: Valg): Facetter {
  const val = (felt: "farver" | "mat"): [string, number][] => {
    const antal = antalPer(kort, v, felt);
    return [...new Set(kort.flatMap((k) => k[felt] ?? []))].map((x): [string, number] => [x, antal.get(x) ?? 0]).sort((a, b) => b[1] - a[1]);
  };
  const pris = prisgraenser(kort);
  const soejler = new Array<number>(SOEJLER).fill(0);
  if (pris) for (const k of filtrer(kort, { ...v, lav: undefined, hoj: undefined })) soejler[Math.min(SOEJLER - 1, Math.floor(((k.pris - pris.min) / (pris.max - pris.min)) * SOEJLER))]++;
  return { farver: val("farver"), mat: val("mat"), pris, soejler, udsolgte: kort.some((k) => !k.iLager) };
}

export function sorter(kort: Kort[], orden: Orden): Kort[] {
  if (orden === "anbefalet") return kort;
  return [...kort].sort((a, b) => Number(b.iLager) - Number(a.iLager) || (orden === "billigst" ? a.pris - b.pris : b.pris - a.pris));
}

const stort = (s: string) => s[0].toUpperCase() + s.slice(1);
const tal = (n: number) => n.toLocaleString("da-DK");
/** De valda filtren, med valet som blir kvar när ett tas bort. */
export function valgte(v: Valg): { id: string; tekst: string; farve?: string; uden: Valg }[] {
  const { lav, hoj, ...uden } = v;
  const pris = lav !== undefined && hoj !== undefined ? `${tal(lav)}–${tal(hoj)} kr.` : lav !== undefined ? `Fra ${tal(lav)} kr.` : hoj !== undefined ? `Til ${tal(hoj)} kr.` : "";
  return [
    ...(pris ? [{ id: "pris", tekst: pris, uden }] : []),
    ...v.farver.map((f) => ({ id: `f-${f}`, tekst: stort(f), farve: FARVER[f], uden: { ...v, farver: v.farver.filter((x) => x !== f) } })),
    ...v.mat.map((m) => ({ id: `m-${m}`, tekst: stort(m), uden: { ...v, mat: v.mat.filter((x) => x !== m) } })),
    ...(v.lager ? [{ id: "lager", tekst: "På lager", uden: { ...v, lager: false } }] : []),
  ];
}
