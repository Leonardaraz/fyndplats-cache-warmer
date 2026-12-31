// lib/category-threshold.ts
//
// EN REGEL för vad antalet produkter i en kategori får betyda. Sitemapen,
// kategorisidans robots-tagg och navigationen läser härifrån, så de kan inte
// säga olika saker om samma kategori.
//
// Bakgrunden är åtgärdslistans punkt 17: hellre färre starka kategorier än
// många nästan tomma. En kategori med en enda produkt är ingen kategori — det
// är en produktsida med extra steg, och den konkurrerar med den riktiga sidan
// i Googles index.
//
// MÄTT PÅ SKARP KATALOG 2026-09-10 (36 kategorier på /butik):
//
//   0 produkter      0 st
//   1–4 produkter    4 st   Mobiltillbehör (1), Pälsvård & Skötsel (1),
//                           Väskor & Necessärer (1), Mode & Accessoarer (3)
//   5–9 produkter    5 st   Laddare & Kablar, Hår & Rakning, Servering & Glas,
//                           Hudvård & Ansikte, Kropp & Välbefinnande
//   10+ produkter   27 st
//
// VARFÖR 5–9 INTE AUTO-NOINDEXAS: punkten säger uttryckligen "gör individuell
// bedömning och indexera bara om kategorin faktiskt fyller ett tydligt
// sökbehov". Det är ett omdöme, inte en tröskel. "Laddare & Kablar" har sex
// produkter och är ett självklart sökord; att tysta den automatiskt vore att
// fatta Leonards beslut åt honom. Bandet finns därför i typen men ändrar
// ingenting — det är till för att kunna lista dem åt honom.
//
// RÄKNINGEN måste komma från samma mängd som kategorisidan visar (forListings,
// alltså utan dolda slutsålda). Annars noindexar vi en kategori som ser full ut
// för kunden, eller tvärtom.

export type CategoryTier =
  /** 0 produkter — ingen sida att indexera. */
  | "tom"
  /** 1–4 — för tunn för att stå på egna ben. */
  | "tunn"
  /** 5–9 — Leonards bedömning; behandlas som full tills han säger annat. */
  | "bedom"
  /** 10+ — full SEO-kategori. */
  | "full";

export function categoryTier(count: number): CategoryTier {
  if (!Number.isFinite(count) || count <= 0) return "tom";
  if (count <= 4) return "tunn";
  if (count <= 9) return "bedom";
  return "full";
}

/** Får kategorin indexeras av sökmotorer? */
export function categoryIndexable(count: number): boolean {
  const t = categoryTier(count);
  return t === "bedom" || t === "full";
}

/** Ska kategorin ligga i sitemapen? Samma gräns som robots — annars ber vi
 *  Google hämta en sida vi samtidigt säger åt den att inte indexera. */
export function categoryInSitemap(count: number): boolean {
  return categoryIndexable(count);
}

/** Får kategorin vara HUVUDkategori i navigationen? */
export function categoryInMainNav(count: number): boolean {
  const t = categoryTier(count);
  return t === "bedom" || t === "full";
}

// ── Säsongskategorierna (Leonard 2026-12-18) ────────────────────────────────
//
// Halloweendekoration låg i snitt på plats 9 i Google under hösten 2026. I
// december hade den en vara i lager och 66 slutsålda. Räkningen här ovanför
// tar bara med varor i lager, så sidan fick noindex och lämnade sitemapen:
// Google ombads glömma den mitt mellan två säsonger. Juldekoration och
// Julgranar hade gått samma väg när julvarorna tog slut. Då får sidan börja om
// från noll några veckor före nästa topp, i stället för att gå in i säsongen
// med sin placering kvar.
//
// För de här kategorierna räknas därför även slutsålda varor, i robots-taggen,
// i sitemapen och i produktsidans brödsmula. Sidan står kvar med sin text, sina
// frågor och rutan "Slut i lager just nu" tills varorna kommer tillbaka.
//
// Listan är kort med flit. En vanlig kategori vars varor tagit slut för gott
// ska fortfarande falla ur index; det är bara en säsong som kommer tillbaka.
//
// ☠️ Räkningen räckte inte. Den 30 december 2026 var alla halloweenvaror
// slutsålda, och då tog getCollections bort kategorin: sidan svarade 307 till
// /butik fast den räknades som indexerbar här. Därför behåller getCollections
// säsongskategorierna så länge de har en enda vara (medSasong i
// lib/category-filter.ts), och sidan visar de slutsålda varorna i stället för
// ett tomt rutnät (components/sasongsslut.tsx).
export const SASONGSKATEGORIER: ReadonlySet<string> = new Set([
  "halloweendekoration",
  "juldekoration",
  "julgranar",
]);

/**
 * Antalet som robots-taggen, sitemapen och brödsmulan räknar per kategori-id.
 *
 * Samma som countPerCategoryPage(listade) — det kategorisidan listar — utom för
 * SASONGSKATEGORIER, där även slutsålda varor räknas. `listade` är
 * forListings(alla), `alla` hela katalogen. Ett ställe för de tre ytorna, så
 * att de inte kan säga olika saker om samma kategori.
 */
export function seoAntalPerKategori(
  listade: ReadonlyArray<{ collectionIds?: string[] }>,
  alla: ReadonlyArray<{ collectionIds?: string[] }>,
  categories: ReadonlyArray<{ id: string; slug: string; parentId: string | null }>,
): Map<string, number> {
  const antal = countPerCategoryPage(listade, categories);
  const sasong = categories.filter((c) => SASONGSKATEGORIER.has(c.slug));
  if (sasong.length === 0) return antal;
  const medSlutsalda = countPerCategoryPage(alla, categories);
  for (const c of sasong) {
    const n = Math.max(antal.get(c.id) || 0, medSlutsalda.get(c.id) || 0);
    if (n > 0) antal.set(c.id, n);
  }
  return antal;
}

/** Antal produkter per kategori-id, räknat som kategorisidan listar dem
 *  (kategoriProdukter i lib/list-pages.ts): kategorin och dess direkta
 *  underkategorier, varje produkt en gång. Ge den forListings(produkter), samma
 *  mängd som sidan visar, och hela kategorilistan, så att föräldrarna syns.
 *
 *  Förut räknades bara produkter som låg direkt i kategorin. Wix lägger inte en
 *  produkt i avdelningen bara för att den ligger i en underkategori, så en
 *  avdelning med produkter bara i underkategorierna fick noll: noindex och
 *  ingen plats i sitemapen, fast sidan visade hela avdelningen. Uppmätt på
 *  sajten 2026-10-11: Verktyg & Fordon, som i dag heter Verktyg & Maskiner.
 *  Navigationen hade redan samma lagning (medForaldrar, totalt/mainCount). */
export function countPerCategoryPage(
  products: ReadonlyArray<{ collectionIds?: string[] }>,
  categories: ReadonlyArray<{ id: string; parentId: string | null }>,
): Map<string, number> {
  const foralder = new Map<string, string>();
  for (const c of categories) if (c.parentId) foralder.set(c.id, c.parentId);
  const antal = new Map<string, number>();
  for (const p of products) {
    const sidor = new Set<string>();
    for (const cid of p.collectionIds || []) {
      sidor.add(cid);
      const f = foralder.get(cid);
      if (f) sidor.add(f);
    }
    for (const id of sidor) antal.set(id, (antal.get(id) || 0) + 1);
  }
  return antal;
}

/**
 * Antalet kategorier som butiken säger sig ha: underkategorierna i
 * avdelningskorten, alltså precis de länkar som registret på /butik räknar upp.
 *
 * Ett ställe, för att talet ska vara detsamma överallt. /butik räknade så här
 * medan /alla-produkter räknade varje samling i Wix, avdelningarna och de
 * tomma medräknade: "142 kategorier" på den ena sidan och "168 kategorier" på
 * den andra, ett klick ifrån varandra (granskningen 2026-11-18).
 */
export function antalKategorierIRegistret(groups: ReadonlyArray<{ subs: ReadonlyArray<unknown> }>): number {
  return groups.reduce((s, g) => s + g.subs.length, 0);
}
