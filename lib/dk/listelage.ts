// Filtret og sorteringen på en liste, gemt i fanen, så de står der igen, når kunden har set på en
// vare og går tilbage. Pladsen på siden gemmes af lib/sidminne.ts, som i den svenske butik.
// Ren modul.
import { INGEN, type Orden, type Valg } from "./filter.ts";

export interface Listevalg {
  valg: Valg;
  orden: Orden;
}
const NOEGLE = "dk-liste:";
const ORDENER: readonly Orden[] = ["anbefalet", "billigst", "dyrest"];

const tomt = ({ valg: v, orden }: Listevalg): boolean =>
  orden === "anbefalet" && v.lav === undefined && v.hoj === undefined && !v.farver.length && !v.mat.length && !v.lager;
const ord = (x: unknown): x is string[] => Array.isArray(x) && x.every((y) => typeof y === "string");
const tal = (x: unknown): x is number | undefined => x === undefined || (typeof x === "number" && Number.isFinite(x));

export function glemValg(s: Pick<Storage, "removeItem">, sti: string): void {
  try {
    s.removeItem(NOEGLE + sti);
  } catch {
    /* privat vindue: der var intet at glemme */
  }
}

export function gemValg(s: Pick<Storage, "setItem" | "removeItem">, sti: string, v: Listevalg): void {
  if (tomt(v)) return glemValg(s, sti);
  try {
    s.setItem(NOEGLE + sti, JSON.stringify(v));
  } catch {
    /* fuldt eller privat: listen begynder forfra som før */
  }
}

export function laesValg(s: Pick<Storage, "getItem">, sti: string): Listevalg | null {
  try {
    const { valg, orden } = JSON.parse(s.getItem(NOEGLE + sti) ?? "null") as { valg: Valg; orden: Orden };
    if (!ord(valg.farver) || !ord(valg.mat) || !tal(valg.lav) || !tal(valg.hoj) || !ORDENER.includes(orden)) return null;
    return { valg: { ...INGEN, ...valg, lager: valg.lager === true }, orden };
  } catch {
    return null;
  }
}
