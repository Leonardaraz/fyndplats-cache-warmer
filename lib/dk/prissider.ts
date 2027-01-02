// "Drivhuse under 1.500 kr.": en kategoris varer under et beløb. Ren modul.
//
// En grænse bliver kun en side, når den skiller varerne ad: mindst fem kan købes
// under den, og mindst en fjerdedel af kategorien koster mere. Ellers er siden den
// samme som kategoriens. Google får den højeste grænse (synlighed.ts); de lavere
// peger på den, for de er dele af den.

import { MINST_FOR_GOOGLE, type Kort } from "./katalog.ts";
import { kr } from "./pris.ts";

export const GRAENSER = [500, 1000, 1500, 2000, 3000, 5000];

export const stiAf = (graense: number): string => `under-${graense}-kr`;
export const graenseAf = (sti: string): number | null => GRAENSER.find((g) => stiAf(g) === sti) ?? null;
export const under = (liste: Kort[], graense: number): Kort[] => liste.filter((k) => k.pris < graense);

export function graenser(liste: Kort[]): number[] {
  const koebes = liste.filter((k) => k.iLager);
  return GRAENSER.filter((g) => {
    const n = under(koebes, g).length;
    return n >= MINST_FOR_GOOGLE && n <= koebes.length * 0.75;
  });
}

/** "Drivhuse" → "drivhuse", men "TV-borde" bliver stående. */
export const midtI = (navn: string): string => (/^.[A-ZÆØÅ]/.test(navn) ? navn : navn[0].toLowerCase() + navn.slice(1));

export function prissideTekst(navn: string, liste: Kort[], graense: number): { titel: string; beskrivelse: string } {
  const l = under(liste, graense).filter((k) => k.iLager);
  const billigst = Math.min(...l.map((k) => k.pris));
  return {
    titel: `${navn} under ${kr(graense)}`,
    beskrivelse: `${l.length} ${midtI(navn)} under ${kr(graense)} med moms og levering.${l.length ? ` Den billigste koster ${kr(billigst)}` : ""}`,
  };
}
