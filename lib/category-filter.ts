// lib/category-filter.ts
//
// Ren regel för när kategorimenyns "dölj tomma kategorier"-filter får användas.
// Ligger separat (utan Wix-SDK-import) så den går att enhetstesta.
//
// Bakgrund (Leonards rapport 2026-08-16): startsidan och /alla-produkter visade
// "0 kategorier", och det kom och gick mellan sidladdningar. Orsaken var att
// filtret byggs ur produkternas collectionIds — och när produktlistan kommer
// tillbaka UTAN dem (nödkatalogen har alltid tomma collectionIds, och SDK:ns
// queryProducts har visat sig tappa fält) blev mängden tom och då sållades
// ALLA kategorier bort. Hela navigationen försvann.
//
// Skillnaden regeln fångar: "vi vet inte vilka kategorier som används" är inte
// samma sak som "ingen kategori används".

/**
 * true när produktdatan faktiskt bär kategoriinformation, dvs. när det går att
 * lita på att en kategori utan träffar verkligen är tom.
 *
 * Noll observerade kategorianvändningar betyder i praktiken alltid trasig eller
 * degraderad produktdata — en katalog med hundratals produkter där INGEN ligger
 * i någon kategori finns inte. Då är filtret meningslöst och ska hoppas över.
 */
export function categorySignalIsUsable(usedCategoryIdCount: number): boolean {
  return usedCategoryIdCount > 0;
}

/**
 * Ska den här kategorin visas? `used` är mängden kategori-id som minst en
 * köpbar produkt ligger i.
 *
 * Utan användbar signal visas alla kategorier — hellre en kategori som råkar
 * vara tom än ingen navigation alls.
 */
export function keepCategory(categoryId: string, used: ReadonlySet<string>): boolean {
  if (!categorySignalIsUsable(used.size)) return true;
  return used.has(categoryId);
}

/**
 * `used` plus varje förälder till en använd kategori.
 *
 * Wix lägger inte en produkt i föräldern bara för att den ligger i en
 * underkategori. Jul & Högtider och Verktyg & Fordon (2026-10-01, i dag
 * Verktyg & Maskiner) har bara underkategorier och inga egna produkter, så de
 * sållades bort: menyn saknade båda avdelningarna och /kategori/jul-hogtider
 * gick till /butik, fast
 * avdelningssidan själv räknar med underkategoriernas produkter.
 */
export function medForaldrar(
  used: ReadonlySet<string>,
  kategorier: ReadonlyArray<{ id: string; parentId: string | null }>,
): Set<string> {
  const ut = new Set(used);
  for (const k of kategorier) if (k.parentId && used.has(k.id)) ut.add(k.parentId);
  return ut;
}

/**
 * `used` plus varje säsongskategori som har en vara, också när alla är slutsålda.
 *
 * Halloween är över i november och varorna säljer slut. Utan den här raden
 * försvann kategorin då ur listan, och sidan svarade 307 till /butik i tio
 * månader (mätt 2026-12-30: /kategori/halloweendekoration, som låg på plats 9
 * i Google under hösten). Nu svarar den 200 året runt. Menyn, startsidan och
 * avdelningens knappar räknar bara köpbara varor, så där syns den först när
 * det finns något att köpa igen.
 *
 * Utan signal (`used` tom) görs inget: då visas ändå alla kategorier.
 */
export function medSasong(
  used: ReadonlySet<string>,
  alla: ReadonlyArray<{ collectionIds?: string[] }>,
  kategorier: ReadonlyArray<{ id: string; slug: string }>,
  sasong: ReadonlySet<string>,
): Set<string> {
  const ut = new Set(used);
  if (!categorySignalIsUsable(used.size)) return ut;
  for (const k of kategorier) {
    if (sasong.has(k.slug) && alla.some((p) => (p.collectionIds || []).includes(k.id))) ut.add(k.id);
  }
  return ut;
}
