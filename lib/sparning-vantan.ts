// lib/sparning-vantan.ts
//
// När /sparning slutar säga "Registrerat". Ren modul utan importer, så att
// node --test kan ladda den.
//
// Ett paket utan händelser visade "Registrerat … den första skanningen brukar
// synas här inom ett dygn" hur länge som helst. Order 10398 (styckegods med
// Hellmann) stod så i fyra dagar fast den var levererad (2026-12-13). Har
// paketet varit skickat i VANTAN_DYGN utan en enda händelse säger sidan i
// stället att den inte kan visa händelser för paketet.
//
// Tiden räknas från raden i tracking_mapping, som skrivs när ordern skickas.
// Ett nummer utan rad (inte vårt, eller inskrivet för hand) behåller den
// vanliga texten: vi vet inte när det skickades.

/** Dygn utan händelser innan sidan säger att den inte kan visa några. */
export const VANTAN_DYGN = 2;

/**
 * Hela dygn sedan paketet skickades, när det är minst VANTAN_DYGN. Null när
 * tiden saknas, inte går att läsa eller ligger närmare än så.
 */
export function dagarUtanHandelser(skickadIso: string | null | undefined, nuMs: number): number | null {
  if (!skickadIso) return null;
  const skickad = Date.parse(skickadIso);
  if (!Number.isFinite(skickad)) return null;
  const dygn = Math.floor((nuMs - skickad) / 86_400_000);
  return dygn >= VANTAN_DYGN ? dygn : null;
}
