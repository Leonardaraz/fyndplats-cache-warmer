// Fördelningen per betyg bredvid snittet i kundrecensionerna (Leonard
// 2026-12-06). Räknas på ALLA omdömen som snittet bygger på, inte bara de fem
// som visas först. Ren modul utan importer: node --test kör den direkt.

/** Antal omdömen per betyg, ordnat 5, 4, 3, 2, 1. Betyget avrundas och kläms
 *  till 1–5, och ett betyg som inte är ett tal räknas som 5: samma regel som
 *  lib/reviews.ts, så staplarna och snittet räknar på samma tal. */
export function betygsFordelning(betyg: readonly number[]): [number, number, number, number, number] {
  const ut: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const b of betyg) {
    const n = Math.max(1, Math.min(5, Math.round(Number(b) || 5)));
    ut[5 - n]++;
  }
  return ut;
}

/** Stapelns längd i procent av alla omdömen, avrundad till hela procent. */
export function stapelProcent(antal: number, totalt: number): number {
  return totalt > 0 ? Math.round((antal / totalt) * 100) : 0;
}
