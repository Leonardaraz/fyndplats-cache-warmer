// Vad en sökning ger: varorna i ordning, sökförslagen, kategorierna och beskedet. Ren
// modul: samma kod i webbläsaren (components/dk/soege-arbejder.ts) och på servern.

import type { Kategorirad, Kort, Vararad } from "./katalog.ts";
import { byggSokindex, EGET, enkel, FORLED, former, HUVUD, kant, ordI, SMAORD, sok, sokMed, type Sokindex, type Sokkategori, type Sokpost, type Soksvar } from "./sok.ts";
import { exempelord, sokkategorier, sokord } from "./sok-forslag.ts";

export interface Vareforslag {
  navn: string;
  href: string;
  /** Filens namn i Wix. */
  bild?: string;
  pris: number;
  fran: boolean;
  iLager: boolean;
  /** Namnet i delar, där varannan (1, 3, 5 …) är det kunden sökte. */
  dele?: string[];
}
export interface Forslag {
  antal: number;
  /** Hela sökningar att välja. */
  ord: string[];
  kategorier: { navn: string; href: string }[];
  varer: Vareforslag[];
  besked?: string;
  /** Den tomma rutan: det mest omtyckta, inga träffar. */
  populaer?: true;
}
/** Det sökningen läser ur butiken. */
export interface Soegebutik {
  kort: Map<string, Kort>;
  varor: Map<string, Pick<Vararad, "val">>;
  kategorier: Map<string, Pick<Kategorirad, "_id" | "namn" | "avdelning" | "sokord">>;
}
export interface Soegekilde {
  index: Sokindex;
  vare: (id: string) => Vareforslag | undefined;
}

const forslaget = (k: Kort): Vareforslag => ({ navn: k.namn, href: `/produkt/${k.adress}`, ...(k.bild ? { bild: k.bild.id } : {}), pris: k.pris, fran: k.fran, iLager: k.iLager });

/** En vara som förslag, ur butiken. */
export const vareUr = (b: Pick<Soegebutik, "kort">): Soegekilde["vare"] => (id) => {
  const k = b.kort.get(id);
  return k && forslaget(k);
};

/** Varorna som sökningen läser dem, det mest omtyckta först, och kategorierna utom temasidorna. */
export function soegeposter(b: Soegebutik): { poster: Sokpost[]; kategorier: Sokkategori[]; vare: Soegekilde["vare"] } {
  const poster = [...b.kort.values()].map((k): Sokpost => {
    const v = b.varor.get(k.id);
    return { id: k.id, namn: k.namn, kategori: k.kategori, val: [...(k.farver ?? []), ...(v?.val ?? []).flatMap((x) => x.varden.map((w) => w.namn))], iLager: k.iLager, omtalt: k.omt && k.omt.snit >= 4 ? k.omt.antal : 0, pris: k.pris };
  });
  return {
    poster: poster.map((p, i) => ({ p, i })).sort((x, y) => y.p.omtalt - x.p.omtalt || x.i - y.i).map((x) => x.p),
    kategorier: [...b.kategorier.values()].filter((k) => k.avdelning !== "tema").map((k) => ({ id: k._id, namn: k.namn, sokord: k.sokord ?? [], avdelning: k.avdelning ?? null })),
    vare: vareUr(b),
  };
}
export const byggIndex = (b: Soegebutik): Sokindex => {
  const { poster, kategorier } = soegeposter(b);
  return byggSokindex(poster, kategorier);
};

/** Så mange varer visar söksidan. "Stol" ger över 1 000, och hela listan i sidan är 700 kB. */
const SIDENS_VARER = 240;
export function soegeside(b: Soegebutik & { index: Sokindex }, q: string): { varer: Kort[]; iAlt: number; besked: string | null } {
  const svar = q ? sokMed(b.index, q) : { ids: [] };
  const alle = svar.ids.flatMap((id) => b.kort.get(id) ?? []);
  return { varer: alle.slice(0, SIDENS_VARER), iAlt: alle.length, besked: besked(svar) };
}
export const soegVarer = (b: Soegebutik & { index: Sokindex }, q: string): Kort[] => sok(b.index, q).flatMap((id) => b.kort.get(id) ?? []);

/** Kategorierna för frågan, som länkar. */
export function soegKategorier(index: Sokindex, q: string, max = 3): { navn: string; href: string }[] {
  const navn = new Map([...index.kategorier, ...index.avdelningar].map((k) => [k.id, k.namn]));
  return sokkategorier(index, q, max).map((id) => ({ navn: navn.get(id)!, href: `/kategori/${id}` }));
}

const kr = (n: number) => `${n.toLocaleString("da-DK")} kr.`;
const citat = (ord: string[]) => ord.map((o) => `”${o}”`).join(" og ");
/** Vad kunden behöver veta om listan: ett rättat ord, ett struket, eller ett pris som inget är inom. */
export function besked({ rettet, strukket, pris, utenPris, ids }: Partial<Soksvar>): string | null {
  if (utenPris && pris) {
    const graense = pris.min !== undefined && pris.max !== undefined ? `mellem ${kr(pris.min)} og ${kr(pris.max)}` : pris.max !== undefined ? `under ${kr(pris.max)}` : `over ${kr(pris.min!)}`;
    return `Vi har ${utenPris.toLocaleString("da-DK")} af dem, men ingen ${graense}`;
  }
  if (ids && ids.length === 0) return null;
  if (strukket?.length) return `Ingen vare passer på hele søgningen. Her er varerne uden ${citat(strukket)}.`;
  if (rettet) return `Her er varerne for ${citat([rettet])}.`;
  return null;
}

/** "2.000" er ét ord. ☠️ Uden bagudblik: filen læses også af Safari før 16.4. */
const NAVNEORD = /\d{1,3}(?:\.\d{3})+(?!\d)|[a-zæøåäöé0-9]+/gi;
/** Namnet i delar, där varannan är ett ord kunden sökte. Bara riktiga träffar: "reb" i skuffegreb är ingen. */
export function markeret(index: Sokindex, navn: string, q: string): string[] {
  const skrivna = ordI(q).filter((o) => !SMAORD.has(o) && (o.length >= 2 || /\d/.test(o)));
  const orden = skrivna.map((o) => ({ o, f: former(kant(index, o)) }));
  const halvt = /\s$/.test(q) ? undefined : skrivna.at(-1);
  const ut: string[] = [""];
  let slut = 0;
  for (const m of navn.matchAll(NAVNEORD)) {
    const w = m[0].replaceAll(".", "").toLowerCase();
    let fra = -1, til = -1;
    for (const { o, f } of orden) {
      let klass = 0;
      for (const x of f) for (const y of index.former.get(x) ?? []) if (index.ord[y >> 2] === w) klass = Math.max(klass, y & 3);
      const lang = f.filter((x) => w.includes(x)).sort((a, b) => b.length - a.length)[0];
      if (klass === EGET || w === o) [fra, til] = [0, m[0].length];
      else if (klass === HUVUD && lang) [fra, til] = [w.lastIndexOf(lang), w.lastIndexOf(lang) + lang.length];
      else if (klass === FORLED && lang) [fra, til] = [w.indexOf(lang), w.indexOf(lang) + lang.length];
      else if (o === halvt && enkel(w).startsWith(enkel(o))) [fra, til] = [0, Math.min(w.length, o.length)];
      if (fra >= 0) break;
    }
    if (fra < 0) continue;
    ut[ut.length - 1] += navn.slice(slut, m.index + fra);
    ut.push(navn.slice(m.index + fra, m.index + til), "");
    slut = m.index + til;
  }
  ut[ut.length - 1] += navn.slice(slut);
  return ut;
}

/**
 * Det mest omtyckta som går att köpa: en vara från var avdelning, sedan en från var
 * kategori, sedan resten. Rakt av hade det varit tolv dieselvarmere.
 */
function populaere(index: Sokindex, max: number): string[] {
  const nycklar: ((r: number) => string | number | null | undefined)[] = [(r) => index.kategorier[index.kat[r]]?.avdelning, (r) => index.kat[r], (r) => r];
  const valda = new Set<number>();
  for (const nyckel of nycklar) {
    const visade = new Set([...valda].map(nyckel));
    for (let r = 0; r < index.ids.length && valda.size < max; r++) {
      if (!index.iLager[r] || visade.has(nyckel(r))) continue;
      visade.add(nyckel(r));
      valda.add(r);
    }
  }
  return [...valda].map((r) => index.ids[r]);
}

export function forslagFor({ index, vare }: Soegekilde, q: string, max = 6): Forslag {
  if (q.trim().length < 2) {
    return { antal: 0, ord: exempelord(index), kategorier: [], varer: populaere(index, max).flatMap((id) => vare(id) ?? []), populaer: true };
  }
  const svar = sokMed(index, q);
  const text = besked(svar);
  return {
    antal: svar.ids.length,
    ord: sokord(index, q),
    kategorier: soegKategorier(index, q),
    varer: svar.ids.slice(0, max).flatMap((id) => {
      const v = vare(id);
      return v ? [{ ...v, dele: markeret(index, v.navn, q) }] : [];
    }),
    ...(text ? { besked: text } : {}),
  };
}
