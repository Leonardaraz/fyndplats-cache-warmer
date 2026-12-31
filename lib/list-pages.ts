// lib/list-pages.ts
//
// Listsidornas produktlistor — EN källa för både sidan och /api/lista.
//
// /alla-produkter, /rea och /kategori/[slug] ritar de första korten i sidans
// HTML och hämtar resten från /api/lista när kunden behöver dem (se
// lib/list-overview.ts för varför). Då MÅSTE sidan och rutten räkna fram samma
// lista, annars byter korten plats när listan kommer. Därför bor urvalet och
// ordningen här, och båda läser dem härifrån.
//
// ORDNINGEN RÄKNAS PÅ SERVERN, med samma dag som webbläsaren får.
// Uppmätt på skarp sajt 2026-09-27: kategorisidorna skickade sina produkter i
// katalogordning (med de tre bästa bilderna först), men ShopBrowser sorterar på
// "Rekommenderat". När sidan laddat klart byttes därför i stort sett hela
// rutnätet ut — på /kategori/husdjur stod 0 av de 24 korten kvar, på möbler
// och fåtöljer 2. Kunden såg rutnätet blinka om, bilderna som redan laddats
// kastades, och en sökmotor som läste HTML:en såg andra produkter än kunden.
// /alla-produkter och /rea gjorde redan rätt; nu gör alla listsidor det.

import type { Collection, ListProduct, Product } from "./products";
import { dedupeProducts, forClient, forListings, getCollections, getProducts, hideOosFromListings } from "./products";
import { attachRatings } from "./review-aggregates";
import { currentDayMs, orderRecommended, topparPerSortering, type Sortering } from "./sort-products";
import { universalCollectionIds } from "./related-pick";
import { produkterIKategorin } from "./bara-i-underkategorin";
import { arDelPaSidan } from "./feed/djupare-kategori";
import { slutsaldaIKategorinAv, slutsaldaUtanKategorisidaAv, utanKategorisidaAv, utanUnderkategoriAv } from "./slutsalda-lankar";
import { categoryIndexable, seoAntalPerKategori } from "./category-threshold";
import { saleProducts } from "./rea";
import { listOversikt, type ListOversikt } from "./list-overview";
import { listaUrl, type ListNyckel } from "./list-key";
import { specOversikt, type FacettDef, type Nyckel, type SpecFacett } from "./spec-facets";
import { facetterFor } from "./spec-config";
import { moderFor } from "./typsidor";

export type { ListNyckel };

/** Hur många kort sidan bär i sin HTML: 24 synliga + ett "Visa fler"-klick
 *  utan väntan. Matchar PAGE_SIZE × 2 i components/shopbrowser.tsx. */
export const FORSTA_KORT = 48;

/** Hur många kort sidan bär för varje annan sortering: en sida, PAGE_SIZE i
 *  components/shopbrowser.tsx. */
export const TOPP_KORT = 24;

/**
 * Produkterna en kategorisida visar, i katalogordning.
 *
 * Huvudkategori: kategorin OCH alla dess underkategorier, så avdelningssidan
 * blir komplett, utom produkterna i lib/bara-i-underkategorin.ts.
 * Underkategori: bara sina egna. Populära & REA är
 * merchandising-sidor utan egna Wix-tilldelade produkter och fylls från
 * produktflaggorna i stället.
 */
export function kategoriProdukter(active: Collection, collections: Collection[], products: Product[]): Product[] {
  if (active.slug === "rea") return products.filter((p) => p.onSale);
  if (active.slug === "populara") {
    // Populära = bästsäljare (ribbon === "Bestseller"). Efter Kina-utfasningen
    // (2026-06) saknas Bestseller-taggade produkter — alla låg på Kina-lagret —
    // så vi faller tillbaka på de bäst presenterade produkterna (högst bild-
    // poäng) så sidan aldrig blir tom. Re-taggas EU-produkter som Bestseller
    // i Wix tar de över igen automatiskt.
    const tagged = products.filter((p) => p.ribbon === "Bestseller");
    return tagged.length >= 8 ? tagged : [...products].sort((a, b) => b.imageScore - a.imageScore).slice(0, 24);
  }
  // Avdelningen hoppar över produkter som bara ska synas i sin underkategori.
  return produkterIKategorin(products, active, collections);
}

/**
 * Listan i "Rekommenderat"-ordning — exakt den ordning ShopBrowser räknar fram
 * i webbläsaren med samma `dagMs`.
 *
 * attachRatings MÅSTE köra före orderRecommended: recommendedScore läser
 * p.rating, och körs den på en olik lista blir ordningen en annan.
 */
export async function ordnaLista(list: Product[], dagMs: number): Promise<Product[]> {
  const rated = await attachRatings(list);
  return orderRecommended(rated, universalCollectionIds(rated), dagMs);
}

/**
 * Kategorisidans lista i "Rekommenderat". På sidorna för en sorts vara (pergolor,
 * gungställningar) märks beslag, dukar och överdrag, så att varan själv kommer först.
 */
export async function ordnaKategorin(list: Product[], slug: string, dagMs: number): Promise<Product[]> {
  return ordnaLista(list.map((p) => (arDelPaSidan(slug, p.name) ? { ...p, sist: true } : p)), dagMs);
}

/**
 * Hela listan för en nyckel, ordnad — det /api/lista svarar med. null när
 * nyckeln inte motsvarar någon sida.
 */
export async function listaFor(nyckel: ListNyckel, dagMs: number): Promise<Product[] | null> {
  const produkter = forListings(await getProducts());
  if (nyckel === "alla") return ordnaLista(produkter, dagMs);
  if (nyckel === "rea") return ordnaLista(saleProducts(produkter), dagMs);
  const slug = nyckel.slice("kategori/".length);
  const collections = await getCollections();
  const active = collections.find((c) => c.slug === slug);
  if (!active) return null;
  return ordnaKategorin(dedupeProducts(kategoriProdukter(active, collections, produkter)), active.slug, dagMs);
}

/**
 * Kategorins måttfilter (lib/spec-config.ts), med förfäderna för arvet.
 * Tom för listor över hela sortimentet.
 */
export function specDefsFor(active: Collection, collections: Collection[]): FacettDef[] {
  // En typsida (lib/typsidor.ts) ärver sin samling före avdelningen:
  // Bäddsoffor får soffornas filter, inte hela Möblers.
  const moder = moderFor(active, collections);
  const foraldrar: string[] = moder ? [moder.slug] : [];
  let c: Collection | undefined = active;
  for (let i = 0; i < 5 && c?.parentId; i++) {
    c = collections.find((x) => x.id === c!.parentId);
    if (c) foraldrar.push(c.slug);
  }
  return facetterFor(active.slug, foraldrar);
}

/** Nycklarna som ska följa med produkterna i listan för en nyckel. Samma för
 *  sidan och /api/lista, så filtren räknar på samma värden. */
export async function specNycklarFor(nyckel: ListNyckel): Promise<Set<Nyckel>> {
  if (!nyckel.startsWith("kategori/")) return new Set();
  const slug = nyckel.slice("kategori/".length);
  const collections = await getCollections();
  const active = collections.find((c) => c.slug === slug);
  return new Set(active ? specDefsFor(active, collections).map((d) => d.nyckel) : []);
}

/** Det ShopBrowser behöver för att hämta resten själv. */
export type ListaInfo = {
  url: string;
  oversikt: ListOversikt;
  /** De första korten (slugs) i varje sortering utom Rekommenderat, som är
   *  sidans egen ordning. */
  toppar?: Partial<Record<Sortering, string[]>>;
  /** Produkterna i topparna som inte redan finns bland sidans kort. */
  extra?: ListProduct[];
};

/**
 * De första korten i varje annan sortering, och produkterna i dem som sidan
 * inte redan bär.
 *
 * Utan dem fick den som valde "Nyast" vänta på hela listan, eftersom
 * ordningen inte går att räkna ut ur sidans 48 kort. Uppmätt i produktion
 * 2026-10-14 med mobilprofil (4G, 4× långsammare processor): /api/lista för
 * hela sortimentet är 409 kB komprimerad, och valet tog 3,1 s när listan inte
 * hunnit hämtas. Under tiden stod Rekommenderat-korten kvar, tonade.
 *
 * Ordningen räknas med samma sorteraLista som webbläsaren, på listan i samma
 * form (forClient) och i samma utgångsordning, så korten står kvar när hela
 * listan kommer. Rekommenderat räknas inte här: det är `ordnad` själv, alltså
 * sidans egna kort.
 */
function topparFor(ordnad: Product[], iSidan: ReadonlySet<string>): Pick<ListaInfo, "toppar" | "extra"> {
  const klient = forClient(ordnad);
  const toppar = topparPerSortering(klient, universalCollectionIds(klient), currentDayMs(), TOPP_KORT, "img");
  const behovs = new Set(Object.values(toppar).flat().filter((slug) => !iSidan.has(slug)));
  return { toppar, extra: forClient(ordnad.filter((p) => behovs.has(p.slug))) };
}

/**
 * Sidans del av listan: de första korten och sammanfattningen. `ordnad` ska
 * vara listan i visningsordning (ordnaLista).
 */
export function listaForSidan(
  ordnad: Product[],
  nyckel: ListNyckel,
  specDefs: readonly FacettDef[] = [],
  /** Ställer om sidans egna kort. De står kvar när resten av listan kommer. En kort lista
   *  lämnas som den är: där räknar webbläsaren ordningen själv. */
  forst?: (lista: Product[]) => Product[],
): { products: ListProduct[]; lista?: ListaInfo; facetter?: SpecFacett[] } {
  // Måttfiltren räknas på HELA listan, här på servern, så panelen öppnas
  // färdig (skalor och staplar) innan resten av listan hämtats.
  const facetter = specDefs.length ? specOversikt(ordnad, specDefs) : [];
  const nycklar = new Set(facetter.map((f) => f.nyckel));
  const medFacetter = facetter.length ? { facetter } : {};
  // Ryms hela listan i sidans kort (rean, de flesta underkategorier) finns
  // inget att hämta: sidan får hela listan och ShopBrowser räknar allt själv —
  // då behöver korten sina mått.
  if (ordnad.length <= FORSTA_KORT) return { products: forClient(ordnad, undefined, nycklar), ...medFacetter };
  if (forst) return listaForSidan(forst(ordnad), nyckel, specDefs);
  // Längre listor: måtten följer med listan från /api/lista, inte med sidans
  // första kort — filtren väntar ändå på hela listan.
  const forsta = ordnad.slice(0, FORSTA_KORT);
  return {
    products: forClient(forsta),
    lista: {
      url: listaUrl(nyckel),
      oversikt: listOversikt(ordnad),
      ...topparFor(ordnad, new Set(forsta.map((p) => p.slug))),
    },
    ...medFacetter,
  };
}

/**
 * Produkter som INTE finns på någon kategorisida.
 *
 * A–Ö-listan på /alla-produkter togs bort 2026-09-27: den var 1,2 MB av sidans
 * 2,8 MB, och en PageRank-modell över sajtens egna länkar (4 015 sidor) gav
 * produkterna samma interna värde utan den (median 0,320 → 0,319) — sidan har
 * bara 66 interna länkar in, medan kategorisidorna, som har egna A–Ö-listor,
 * hör till sajtens starkaste. Uppmätt samma dag låg alla 3 478 produkter i
 * någon kategoris lista.
 *
 * En produkt som bara ligger i "Övrigt" (som omdirigeras hit, se
 * next.config.ts) eller i en kategori utan sida hade då tappat sin enda
 * ankarlänk. Den här funktionen fångar just dem, så /alla-produkter kan lista
 * dem och ingen produkt blir utan länk.
 */
export function utanKategorisida(products: Product[], collections: Collection[]): Product[] {
  return utanKategorisidaAv(products, collections);
}

/**
 * Raderna i kategorisidans A–Ö-lista: allt på en underkategori, och på en
 * avdelning bara det som ingen underkategori listar (lib/slutsalda-lankar.ts).
 * `listade` är forListings(alla), samma mängder som robots-taggen räknar på.
 */
export function utanUnderkategori(rader: Product[], active: Collection, collections: Collection[], listade: Product[], alla: Product[]): Product[] {
  // De flesta sidor är underkategorier och listar allt: räkna inte hela katalogen för dem.
  if (active.parentId || rader.length === 0) return rader;
  const antal = seoAntalPerKategori(listade, alla, collections);
  return utanUnderkategoriAv(rader, active, collections, (id) => categoryIndexable(antal.get(id) || 0));
}

/** Kategorins slutsålda produkter, till listan "Slut i lager just nu" (lib/slutsalda-lankar.ts). */
export function slutsaldaIKategorin(active: Collection, collections: Collection[], allaProdukter: Product[]): Product[] {
  return slutsaldaIKategorinAv(active, collections, allaProdukter, hideOosFromListings(), produkterIKategorin);
}

/** Slutsålda produkter som ingen kategorisida kan länka till (lib/slutsalda-lankar.ts). */
export function slutsaldaUtanKategorisida(allaProdukter: Product[], collections: Collection[]): Product[] {
  return slutsaldaUtanKategorisidaAv(allaProdukter, collections, hideOosFromListings());
}
