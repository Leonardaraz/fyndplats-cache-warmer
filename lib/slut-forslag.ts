// lib/slut-forslag.ts
//
// Varor av samma sort i lager, direkt under beskedet "Slutsåld" (2026-12-24).
//
// Var fjärde som Google eller ChatGPT skickar till en produktsida hamnar på en
// slutsåld vara. Förut stod där en länk ner till "Liknande produkter", under
// hela beskrivningen. Nu står upp till tre varor i rutan.
//
// ☠️ Bara varor av samma sort (SAMMA_TYP i lib/related-pick.ts). Sektionen
// längre ner fylls med det kategorin har, och i rutan hade det blivit fel:
// lasertag, butikens mest besökta slutsålda varor, fick klätterställningar för
// småbarn. Mätt på 1 500 slutsålda varor: 1 282 får en till tre av samma sort,
// och 218 får ingen ruta alls.

/** Högst så många står i rutan. */
export const I_RUTAN = 3;
/** Så många står i "Liknande produkter" längre ner. */
export const I_SEKTIONEN = 4;

/**
 * Sektionens varor: förslagen utom de som redan står i rutan. Räcker de inte
 * till två, som sektionen kräver för att visas, upprepar den hellre rutans.
 */
export function nedanfor<T extends { slug: string }>(forslag: T[], iRutan: T[]): T[] {
  const visade = new Set(iRutan.map((v) => v.slug));
  const rest = forslag.filter((v) => !visade.has(v.slug));
  return (rest.length >= 2 ? rest : forslag).slice(0, I_SEKTIONEN);
}

/** En rad i rutan: bara det den visar, för raderna skickas till webbläsaren. */
export type SlutForslag = { slug: string; namn: string; bild: string; pris: string };
