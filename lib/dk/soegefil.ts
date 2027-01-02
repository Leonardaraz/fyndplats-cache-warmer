// Sökfilen: det webbläsaren hämtar när någon rör sökrutan. Ren modul.
//
// Sökningen görs i webbläsaren, som i den svenska butiken (lib/sok-fil.ts). Ett anrop per
// tangent hade kostat en rundtur på nätet för varje bokstav, och en server som just
// startat måste läsa hela varulistan ur Wix innan den kan svara. Filen ligger i stället
// färdig hos CDN:t.
//
// Varje fält står i en egen lista. Adressen skrivs bara när den inte är namnet
// (danskAdress), bildens namn delas i det som är lika för alla och de 32 tecken som
// skiljer. Filen är två rader: allt sökningen läser, och sist bilderna, som är hälften av
// det som går över nätet och inte behövs för att söka.

import { danskAdress } from "./adress.ts";
import type { Sokkategori, Sokpost } from "./sok.ts";
import { soegeposter, type Soegebutik, type Vareforslag } from "./soegesvar.ts";

interface Fil {
  v: 1;
  /** Namn, pris och kategorins plats, en per vara. */
  n: string[];
  p: number[];
  k: number[];
  /** Adresserna som inte är namnet: [plats, adress]. */
  a: [number, string][];
  /** Platserna för varor med olika pris, och för de slutsålda. */
  f: number[];
  o: number[];
  /** Valens ord en gång, och per vara vilka den har. */
  vd: string[];
  vi: (number[] | 0)[];
  /** Id, namn, avdelning och sökord. */
  kat: [string, string, string | null, string[]][];
  /** Bildnamnens former: det före och efter de 32 tecknen. */
  bf: [string, string][];
  /** De första varornas bilder, för den tomma rutan. */
  i: string[];
}
export interface Laestfil {
  poster: Sokpost[];
  kategorier: Sokkategori[];
  /** Varan på platsen, med bild när den har kommit. */
  vare: (plats: number) => Vareforslag | undefined;
  bilder: string[];
  former: [string, string][];
}

/** Så många av de första varorna bär sin bild i första raden. */
const BILD_DIREKT = 48;
const BILD = /^(.*?)([0-9a-f]{32})(.*)$/;

/** Filens text. JSON har aldrig en rå radbrytning i sig. */
export function soegefilText(b: Soegebutik, direkt = BILD_DIREKT): string {
  const { poster, kategorier, vare } = soegeposter(b);
  const plats = new Map(kategorier.map((k, i) => [k.id, i]));
  const former = new Map<string, number>();
  const bilder = poster.map((p) => {
    const id = vare(p.id)?.bild ?? "";
    const m = BILD.exec(id);
    if (!m) return id;
    const form = `${m[1]}\n${m[3]}`;
    if (!former.has(form)) former.set(form, former.size);
    return m[2] + (former.get(form) || "");
  });
  const ord = new Map<string, number>();
  const fil: Fil = {
    v: 1,
    n: poster.map((p) => p.namn),
    p: poster.map((p) => p.pris ?? 0),
    k: poster.map((p) => plats.get(p.kategori) ?? -1),
    a: poster.flatMap((p, r) => {
      const adress = vare(p.id)!.href.slice("/produkt/".length);
      return adress === danskAdress(p.namn) ? [] : [[r, adress] as [number, string]];
    }),
    f: poster.flatMap((p, r) => (vare(p.id)!.fran ? [r] : [])),
    o: poster.flatMap((p, r) => (p.iLager ? [] : [r])),
    vi: poster.map((p) => {
      if (p.val.length === 0) return 0;
      return p.val.map((o) => ord.get(o) ?? (ord.set(o, ord.size), ord.size - 1));
    }),
    vd: [],
    kat: kategorier.map((k) => [k.id, k.namn, k.avdelning, k.sokord]),
    bf: [...former.keys()].map((x) => x.split("\n") as [string, string]),
    i: bilder.slice(0, direkt),
  };
  fil.vd = [...ord.keys()];
  return `${JSON.stringify(fil)}\n${JSON.stringify(bilder)}`;
}

const lista = (x: unknown, antal: number): boolean => Array.isArray(x) && x.length === antal;
function las(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Filens första rad, eller null när den inte har rätt form. */
export function lasSoegefil(text: string): Laestfil | null {
  const f = las(text) as Partial<Fil> | null;
  if (!f || f.v !== 1 || !Array.isArray(f.n)) return null;
  const { n, p, k, a, f: fran, o, vd, vi, kat, bf, i } = f;
  if (!lista(p, n.length) || !lista(k, n.length) || !lista(vi, n.length) || ![a, fran, o, vd, kat, bf, i].every(Array.isArray)) return null;
  const adresser = new Map(a);
  const olika = new Set(fran);
  const slut = new Set(o);
  const kategorier = kat!.map(([id, namn, avdelning, sokord]) => ({ id, namn, avdelning, sokord }));
  const ut: Laestfil = {
    poster: n.map((namn, r) => ({ id: String(r), namn, kategori: kategorier[k![r]]?.id ?? "", val: vi![r] ? (vi![r] as number[]).map((x) => vd![x]) : [], iLager: !slut.has(r), omtalt: 0, pris: p![r] })),
    kategorier,
    bilder: i!,
    former: bf!,
    vare: (r) => {
      if (!(r in n)) return undefined;
      const b = ut.bilder[r] ?? "";
      const form = b.length < 32 || b.includes(".") ? null : ut.former[Number(b.slice(32) || 0)];
      const bild = form ? form[0] + b.slice(0, 32) + form[1] : b;
      return { navn: n[r], href: `/produkt/${adresser.get(r) ?? danskAdress(n[r])}`, ...(bild ? { bild } : {}), pris: p![r], fran: olika.has(r), iLager: !slut.has(r) };
    },
  };
  return ut;
}

/** Filens andra rad: alla bilder. Falskt när den inte kom hel. */
export function lasBilder(fil: Laestfil, text: string): boolean {
  const i = las(text);
  if (!lista(i, fil.poster.length)) return false;
  fil.bilder = i as string[];
  return true;
}
