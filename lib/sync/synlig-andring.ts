// Ser kunden skillnad på produktsidan när lagret ändras?
//
// Butikens produktsida skriver "Endast 3 kvar i lager" när högst fem är kvar
// (components/productview.tsx på headless-site), "Slutsåld" vid noll, och
// annars bara att varan finns. Sidan ligger i cache i ett dygn och töms när
// produktens `updatedDate` flyttas i Wix.
//
// ☠️ EN LAGERSKRIVNING FLYTTAR `updatedDate` BARA NÄR VARAN TAR SLUT ELLER
// KOMMER TILLBAKA. Uppmätt 2026-12-25: alla 23 synliga varor som tagit slut hade
// fått ett nytt datum, men bara 6 av de 271 vars lager ändrats under samma
// timmar. Antalet på en sida kunde alltså vara upp till ett dygn gammalt. Synken
// säger därför själv till butiken (lib/headless/lagersidor.ts), och bara när
// svaret här är ja: nästan alla lagerändringar är 300 som blir 298, och en
// ombyggd sida kostar pengar.

/** Butikens gräns för att skriva ut antalet. Ändras den i butiken ska den ändras här. */
export const FA_KVAR = 5;

/** Vad sidan säger om ett saldo: slut (0), ett antal (1–5) eller bara att varan finns. */
function visat(saldo: number): number {
  return Math.min(Math.max(saldo, 0), FA_KVAR + 1);
}

/**
 * Ändrade skrivningen något kunden ser? `poster` är butikens lagerrader före,
 * `skrivna` är rad-id → saldot som Wix bekräftade.
 *
 * Räknas per rad, inte per produkt: på en sida med flera färger visas varje
 * färg som slut eller inte. Ett saldo som inte gick att läsa är okänt, aldrig
 * oförändrat.
 */
export function andringSyns(
  poster: readonly { id: string; quantity?: number }[],
  skrivna: ReadonlyMap<string, number>,
): boolean {
  return poster.some((x) => {
    const nytt = skrivna.get(x.id);
    if (nytt === undefined) return false;
    return typeof x.quantity !== "number" || visat(x.quantity) !== visat(nytt);
  });
}
