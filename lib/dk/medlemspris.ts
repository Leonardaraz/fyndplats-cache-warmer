/**
 * Medlemmets pris i hele kroner, eller null når rabatten ikke giver noget.
 * ☠️ Aldrig under gulvet: det er, hvad varen koster os (motorens `land-pris`).
 */
export function medlemspris(pris: number | null, golv: number | null | undefined, procent: number): number | null {
  if (pris === null || !golv || !(procent > 0)) return null;
  const nyt = Math.max(Math.ceil((pris * (100 - procent)) / 100 - 1e-9), golv);
  return nyt < pris ? nyt : null;
}
