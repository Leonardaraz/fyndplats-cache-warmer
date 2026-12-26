// Tidligere pris: hvornår den må vises, og hvilken. Reglerne er de danske, efter
// prismærkningsbekendtgørelsens § 9 a og Forbrugerombudsmandens retningslinjer:
//
//   - Førprisen er den laveste pris i de 30 dage før nedsættelsen (§ 9 a).
//   - Uden en slutdato må prisen kaldes nedsat i højst 10 dage (punkt 4.2 og 4.3).
//     Derefter er den varens normale pris.
//
// ☠️ VI LOVER ALDRIG EN SLUTDATO. Prisen følger leverandøren og kan blive stående, og så
// ville "gælder til søndag" være usandt.
//
// ☠️ TIDEN FØR ÅBNINGEN TÆLLER IKKE: ingen kunne købe varen til prisen. Prisminderne
// skrives af motoren (`hist` på hver variant).

import type { Kort } from "./katalog.ts";

export type Prispunkt = [dag: string, pris: number];

const DOEGN = 86_400_000;
const PERIODE = 30;
/** En dag færre end reglen: varens side kan være et døgn gammel. */
const VISES = 9;
/** Mindre end det her er en prisændring og ikke et tilbud. */
const MINDST = 0.05;

const dag = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const plus = (d: string, n: number) => dag(Date.parse(`${d}T00:00:00Z`) + n * DOEGN);

/** Førprisen, der må stå ved varen i dag, eller null. */
export function foerpris(hist: readonly Prispunkt[] | undefined, nuMs: number, aabnet: string | null): number | null {
  const nu = hist?.at(-1);
  if (!hist || !nu || !aabnet) return null;
  const [nedsat, pris] = nu;
  if (dag(nuMs) >= plus(nedsat, VISES)) return null;
  const fra = plus(nedsat, -PERIODE);
  if (aabnet > fra || hist[0][0] > fra) return null;
  // Prisen, der gjaldt, da perioden begyndte, hører med.
  const foer = hist.slice(0, -1);
  const laveste = Math.min(...foer.filter((_, i) => (foer[i + 1]?.[0] ?? nedsat) > fra).map(([, p]) => p));
  return Number.isFinite(laveste) && pris <= laveste * (1 - MINDST) ? laveste : null;
}

/** Varerne på tilbudssiden: dem, der kan købes, med den største besparelse først. */
export function tilbud(kort: Iterable<Kort>): Kort[] {
  const del = (k: Kort) => k.pris / (k.foer ?? k.pris);
  return [...kort].filter((k) => k.foer && k.iLager).sort((a, b) => del(a) - del(b));
}
