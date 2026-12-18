// lib/site-urls.ts
// Single source of truth for the site's indexable, public URLs.
//
// app/api/sidkarta/route.ts (/sitemap.xml), the IndexNow ping (lib/indexnow.ts) and the SEO health check
// (lib/seo-health.ts) all derive their URL list from here, so the sitemap, the
// search-engine pings and the health dashboard can never drift apart.
//
// What's IN: home, /butik, /alla-produkter, the evergreen info pages, every
// category (/kategori/*), every product (/produkt/*) and every blog post
// (/blogg/*). /blogg index is only listed once at least one post exists (a
// noindex thin index in the sitemap would trip Search Console's
// "submitted URL marked noindex").
//
// What's OUT (deliberately): /sok (search results — thin/duplicate, noindex),
// /tack (transient/private order page), /admin/* (proxy-gated). /sparning is
// IN since 2026-10-02: the page itself shows no order data until the customer
// enters a number, and customers search for "fyndplats spåra paket".
import { getProductSitemapEntries, getCollections, getProducts, getProductsFarska, forListings } from "./products";
import { saleProducts } from "./rea";
import { getPosts } from "./blog";
import { getProgrammaticUrls } from "./seo/programmatic";
import { categoryInSitemap, seoAntalPerKategori } from "./category-threshold";

export const SITE = "https://www.fyndplats.se";

export type SiteUrlType =
  | "home"
  | "butik"
  | "alla-produkter"
  | "sida"
  | "kategori"
  | "produkt"
  | "blogg"
  | "programmatic";

export type SiteUrl = {
  path: string; // "" for home, otherwise leading-slash path
  url: string; // absolute
  type: SiteUrlType;
  /** Bara satt när ett ÄKTA ändringsdatum finns (produkt/blogg) — aldrig "nu". */
  lastModified?: Date;
  changeFrequency: "daily" | "weekly" | "monthly";
  priority: number;
};

// Evergreen static pages (excl. home/butik/alla-produkter which get their own
// type + cadence). Mirrors the curated list that ships in the sitemap (app/api/sidkarta/route.ts).
const STATIC_INFO_PATHS = [
  "/omoss",
  "/omdomen",
  "/kundtjanst",
  "/kontaktaoss",
  "/vanliga-fragor",
  "/returer",
  "/sparning",
  "/angra-kop",
  "/eu-lager-garanti",
  "/kopvillkor",
  "/sekretesspolicy",
  "/vara-butikspolicyer",
  // App-juridiksidorna (/integritetspolicy-app, /anvandarvillkor-app) finns kvar
  // som filer för framtida app-lansering (App Store/Play kräver publika URL:er),
  // men listas INTE i sitemappen förrän appen finns — annars indexeras app-sidor
  // för en app som inte existerar. Länkarna är även borttagna ur footern.
];

/**
 * The full list of indexable URLs, in sitemap order (static → categories →
 * products → blog). Pulls products/categories/posts from the same cached Wix
 * loaders the storefront uses, so it costs nothing extra per request.
 */
export async function getSiteUrls(): Promise<SiteUrl[]> {
  // ☠️ FÖRST EN FÄRSK KATALOG. Instansen håller katalogen i minnet så länge den
  // lever, och sitemapen byggdes om ur samma lista: 2026-11-10 saknade den
  // dagens 15 nya varor och bar en adress som bytts ett dygn tidigare (Semrush:
  // "fel sida i sitemapen"). Laddarna nedan läser sedan den förnyade listan.
  // Sitemapen byggs i bakgrunden, så ingen kund väntar på hämtningen.
  await getProductsFarska();
  const [prodEntries, collections, posts, programmatic] = await Promise.all([
    getProductSitemapEntries(),
    getCollections(),
    getPosts(),
    getProgrammaticUrls(),
  ]);

  // lastModified sätts BARA när vi har ett äkta ändringsdatum (produkternas
  // Wix-updatedDate, blogginläggens publish_date). Tidigare stämplades ALLT med
  // render-tidpunkten → 419/442 URL:er "nyss ändrade" vid varje ISR → Google lär
  // sig ignorera sajtens lastmod helt. Att utelämna är bättre än att ljuga.
  const entry = (
    path: string,
    type: SiteUrlType,
    changeFrequency: SiteUrl["changeFrequency"],
    priority: number,
    lastModified?: Date,
  ): SiteUrl => ({ path, url: `${SITE}${path}`, type, ...(lastModified ? { lastModified } : {}), changeFrequency, priority });

  const urls: SiteUrl[] = [
    entry("", "home", "daily", 1),
    entry("/butik", "butik", "daily", 0.8),
    entry("/alla-produkter", "alla-produkter", "daily", 0.8),
    // Fyndauktionen: indexerbar (index,follow + self-canonical) och innehållet
    // roterar varje timme, men sidan saknades i sitemapen — och därmed även i
    // IndexNow-pingen. daily räcker; auktionen är en återkommande sida, inte
    // en ny URL per drop.
    entry("/fyndauktion", "sida", "daily", 0.7),
  ];

  // /blogg index only once there's at least one post (else it's noindex).
  if (posts.length > 0) urls.push(entry("/blogg", "sida", "weekly", 0.7));

  // /rea på samma villkor: sidan sätter noindex när inget är nedsatt, och en
  // sitemap som ber Google hämta en noindex-sida är en motsägelse. daily —
  // innehållet roterar med prissättningen, men URL:en är permanent.
  if (saleProducts(forListings(await getProducts())).length > 0) {
    urls.push(entry("/rea", "sida", "daily", 0.8));
  }

  for (const p of STATIC_INFO_PATHS) urls.push(entry(p, "sida", "monthly", 0.7));

  // Tunna kategorier (1–4 produkter) utelämnas: kategorisidan sätter noindex
  // på dem, och att samtidigt lista dem här vore att be Google hämta en sida vi
  // säger åt den att inte indexera. Regeln bor i lib/category-threshold.ts så
  // sitemap och robots inte kan säga olika saker. Räkningen använder samma
  // produktmängd som kategorisidan visar.
  // Säsongskategorierna räknar även slutsålda varor (SASONGSKATEGORIER).
  const allaProdukter = await getProducts();
  const catCounts = seoAntalPerKategori(forListings(allaProdukter), allaProdukter, collections);
  for (const c of collections) {
    if (!categoryInSitemap(catCounts.get(c.id) || 0)) continue;
    urls.push(entry(`/kategori/${c.slug}`, "kategori", "weekly", 0.7));
  }
  for (const p of prodEntries) {
    urls.push(
      entry(`/produkt/${p.slug}`, "produkt", "weekly", 0.8, p.updatedAt > 0 ? new Date(p.updatedAt) : undefined),
    );
  }
  for (const post of posts) {
    urls.push(
      entry(`/blogg/${post.slug}`, "blogg", "monthly", 0.6, (post.updated || post.date) ? new Date(post.updated || post.date) : undefined),
    );
  }

  // Programmatiska SEO-landningssidor (Pattern 1–3, lib/seo/programmatic.ts).
  // Bara sidor som klarar quality-guards (>= 3/4 produkter, >= 250 ord) listas
  // här → de pingas automatiskt till IndexNow och syns i sitemap/health-check.
  for (const pg of programmatic) {
    urls.push(entry(pg.path, "programmatic", pg.changeFrequency, pg.priority));
  }

  return urls;
}

/** Just the absolute URL strings (used by IndexNow). */
export async function getSiteUrlStrings(): Promise<string[]> {
  return (await getSiteUrls()).map((u) => u.url);
}
