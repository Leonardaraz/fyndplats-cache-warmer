// Sökningen i den danska butiken. Ren modul.
//
// Varorna är några hundra, så varje sökning går igenom alla. Danska ord skrivs ihop
// ("badeværelsesskab"), så en del av ett ord räknas som en träff, men efter hela ord.
// æ, ø och å går att skriva på flera sätt: "højbed", "hoejbed" och "hojbed" ger samma.

import { sokform } from "./adress.ts";

export interface Sokpost {
  id: string;
  namn: string;
  kategori: string;
  /** Ord som kunder söker på men som inte står i namnet, som "natbord". */
  sokord: string[];
  val: string[];
  iLager: boolean;
}
interface Rad {
  id: string;
  iLager: boolean;
  namn: string[];
  ovrigt: string[];
}
export interface Sokindex {
  rader: Rad[];
  ordlista: string[];
}

// "hojbed": den som saknar ø på tangentbordet skriver ofta bara o. Då jämförs orden
// utan att skilja på oe och o, aa och a, ae och a.
const enkel = (ord: string) => ord.replace(/oe/g, "o").replace(/aa/g, "a").replace(/ae/g, "a");
const ordI = (text: string) => sokform(text).split(/[^a-z0-9]+/).filter(Boolean).map(enkel);

export function byggSokindex(poster: Sokpost[]): Sokindex {
  const rader = poster.map((p) => ({
    id: p.id,
    iLager: p.iLager,
    namn: ordI(p.namn),
    ovrigt: [...ordI(p.kategori), ...p.sokord.flatMap(ordI), ...p.val.flatMap(ordI)],
  }));
  return { rader, ordlista: [...new Set(rader.flatMap((r) => [...r.namn, ...r.ovrigt]))].filter((o) => o.length > 3) };
}

/** Poäng för ett sökt ord mot en vara, eller 0 när det inte finns där. */
function poang(ord: string, r: Rad): number {
  const mot = (lista: string[], hel: number, borjan: number, inuti: number) => {
    let hogst = 0;
    for (const o of lista) {
      if (o === ord) return hel;
      if (o.startsWith(ord)) hogst = Math.max(hogst, borjan);
      else if (ord.length > 2 && o.includes(ord)) hogst = Math.max(hogst, inuti);
    }
    return hogst;
  };
  return Math.max(mot(r.namn, 12, 9, 6), mot(r.ovrigt, 5, 4, 3));
}

function avstand(a: string, b: string, tak: number): number {
  if (Math.abs(a.length - b.length) > tak) return tak + 1;
  let forra = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const rad = [i];
    for (let j = 1; j <= b.length; j++) rad[j] = Math.min(forra[j] + 1, rad[j - 1] + 1, forra[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...rad) > tak) return tak + 1;
    forra = rad;
  }
  return forra[b.length];
}

function rattat(ord: string, index: Sokindex): string {
  if (ord.length < 5 || index.ordlista.some((o) => o.includes(ord))) return ord;
  const tak = ord.length > 8 ? 2 : 1;
  let bast = ord;
  let kortast = tak + 1;
  for (const o of index.ordlista) {
    const d = avstand(ord, o, tak);
    if (d < kortast) [bast, kortast] = [o, d];
  }
  return bast;
}

/** Varornas id, bäst först. Varje ord måste finnas på varan. */
export function sok(index: Sokindex, fraga: string): string[] {
  const ord = ordI(fraga.slice(0, 120)).slice(0, 8);
  if (ord.length === 0) return [];
  const kor = (lista: string[]) =>
    index.rader
      .map((r, i) => {
        const p = lista.map((o) => poang(o, r));
        return { id: r.id, i, summa: p.every((x) => x > 0) ? p.reduce((a, b) => a + b, 0) + (r.iLager ? 1 : 0) : 0 };
      })
      .filter((x) => x.summa > 0)
      .sort((a, b) => b.summa - a.summa || a.i - b.i)
      .map((x) => x.id);
  const direkt = kor(ord);
  return direkt.length ? direkt : kor(ord.map((o) => rattat(o, index)));
}
