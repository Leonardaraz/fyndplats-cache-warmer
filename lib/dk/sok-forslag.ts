// Det som visas i sökrutan bredvid varorna: sökförslag och kategorier. Ren modul: samma
// kod i webbläsaren och på servern.

import { arEgenskap, borjarMed, EGET, enkel, former, frasnyckel, HUVUD, kant, KATEGORIORD, ordI, prisI, SMAORD, sokMed, type Sokindex } from "./sok.ts";

/** Så många varor ska ordet säga vad de är för att bli ett förslag. */
const MINST_VAROR = 3;

const varor = (index: Sokindex, w: number): number => {
  let n = 0;
  for (let k = index.start[w]; k < index.start[w + 1]; k++) n += index.rad[k] & 1;
  return n;
};

/**
 * Hela sökningar att välja: ord som börjar som det kunden skriver ("sof" → sofabord) och
 * ord som slutar med det ("stol" → kontorstol). Vanligast först, varje ord i en form. Står
 * det ord före ("grå so") prövas sökningen, så att varje förslag ger varor.
 */
export function sokord(index: Sokindex, fraga: string, max = 6): string[] {
  const orden = ordI(fraga);
  const sista = orden.at(-1);
  if (!sista || sista.length < 2 || /\s$/.test(fraga) || /^\d/.test(sista) || prisI(fraga).fraga !== fraga) return [];
  // Före ordet får bara färg och mått stå ("grå so"): "løbegård til hund" är redan en sökning.
  if (orden.slice(0, -1).some((o) => !SMAORD.has(o) && !arEgenskap(o))) return [];
  const kandidater = new Set(borjarMed(index, sista));
  if (sista.length >= 3) for (const x of former(kant(index, sista)).flatMap((f) => index.former.get(f) ?? [])) if ((x & 3) === HUVUD) kandidater.add(x >> 2);
  // "kontorstol" och "kontorstole" är samma förslag: grundformen om vi har den.
  const antal = new Map<string, number>();
  for (const w of kandidater) {
    const o = index.ord[w];
    if (o.length < 3 || /\d/.test(o) || SMAORD.has(o) || arEgenskap(o)) continue;
    const grund = former(o).slice(1).filter((f) => f.length >= 3 && index.former.get(f)?.some((x) => (x & 3) === EGET && index.ord[x >> 2] === f)).sort((a, b) => a.length - b.length)[0] ?? o;
    antal.set(grund, (antal.get(grund) ?? 0) + varor(index, w));
  }
  const skrivet = new Set(former(kant(index, sista)));
  const fore = fraga.trimEnd().slice(0, fraga.trimEnd().length - sista.length);
  const lista = [...antal].filter(([o, n]) => n >= MINST_VAROR && !skrivet.has(o)).sort((a, b) => b[1] - a[1]).map(([o]) => `${fore}${o}`.replace(/\s+/g, " ").trimStart());
  if (orden.length === 1) return lista.slice(0, max);
  return lista.slice(0, 4).filter((f) => {
    const s = sokMed(index, f);
    return s.ids.length > 0 && !s.strukket && !s.rettet;
  });
}

/** Så nära är kategorin ordet: den heter så, har det som huvud eller sökord, slutar med det, börjar med det. */
const NARHET = [1.5, 3.5, 4, 6];
/**
 * Kategorierna för frågan, bäst först: frasen är kategorins sökord, sedan den som heter
 * som ordet, den med ordet som huvud eller sökord, den som slutar med det ("stol" →
 * Kontorstole) och sist den som bara börjar så. Störst först bland lika. En kategori utan
 * varor är aldrig med.
 */
export function sokkategorier(index: Sokindex, fraga: string, max = 3): string[] {
  const alla = ordI(prisI(fraga).fraga).filter((o) => !SMAORD.has(o));
  // Färg och mått säger inget om kategorin, om de inte är allt som står där ("høj" → Højbede).
  const saker = alla.filter((o) => !arEgenskap(o));
  const orden = saker.length > 0 ? saker : alla;
  const sista = orden.at(-1);
  if (!sista || sista.length < 2) return [];
  const halvt = !/\s$/.test(fraga) && sista === ordI(fraga).at(-1);
  // Avdelningarna numreras efter kategorierna.
  const forsta = index.kategorier.length;
  const rader = (k: number) => (k < forsta ? index.katRader[k] : index.avdRader[k - forsta]).length;
  let poang: Map<number, number> | null = null;
  for (const o of orden) {
    const p = new Map<number, number>();
    const satt = (k: number, v: number) => { if ((p.get(k) ?? 0) < v) p.set(k, v); };
    for (const f of former(kant(index, o))) {
      for (const x of index.katFormer.get(f) ?? []) satt(x >> 2, NARHET[x & 3]);
      for (const a of index.avdFormer.get(f) ?? []) satt(forsta + a, NARHET[3]);
    }
    if (halvt && o === sista) index.katNamn.forEach((namn, k) => { if (namn.some((x) => x.startsWith(o) || enkel(x).startsWith(o))) satt(k, 2); });
    // Kategorin ska ha med alla orden att göra.
    for (const [k, v] of p) if (poang === null || poang.has(k)) p.set(k, v + (poang?.get(k) ?? 0)); else p.delete(k);
    poang = p;
  }
  poang ??= new Map();
  // "seng" är sengerammerne, och djurens och barnens kategorier går efter de andras.
  if (orden.length === 1) for (const id of former(kant(index, sista)).flatMap((f) => KATEGORIORD[f] ?? [])) index.kategorier.forEach((k, n) => { if (k.id === id) poang.set(n, 5); });
  for (const [k, p] of poang) if (k < forsta && index.kategorier[k].andra) poang.set(k, p - 1);
  if (alla.length > 1) for (const k of index.fraser.get(frasnyckel(alla)) ?? []) poang.set(k, 100);
  return [...poang]
    .filter(([k]) => rader(k) > 0)
    .sort((a, b) => b[1] - a[1] || rader(b[0]) - rader(a[0]))
    .slice(0, max)
    .map(([k]) => (k < forsta ? index.kategorier[k] : index.avdelningar[k - forsta]).id);
}

// Avdelningarna som den tomma rutans exempel tas ur, en vara från var.
const EXEMPEL = ["moebler", "have", "kaeledyr", "badevaerelse", "sport-og-fritid", "bolig", "koekken", "vaerktoej"];
/** Den tomma rutans exempel: det vanligaste ordet för den största kategorin på varje avdelning. */
export function exempelord(index: Sokindex, max = 6): string[] {
  const ut: string[] = [];
  for (const a of EXEMPEL) {
    const storst = index.kategorier.map((k, i) => ({ k, n: index.katRader[i].length })).filter((x) => x.k.avdelning === a && x.n > 0).sort((x, y) => y.n - x.n)[0];
    const o = storst && (storst.k.sokord.find((x) => ordI(x).length === 1) ?? storst.k.namn.toLowerCase());
    if (o && !ut.includes(o)) ut.push(o);
    if (ut.length === max) break;
  }
  return ut;
}
