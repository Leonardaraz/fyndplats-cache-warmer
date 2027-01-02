// lib/seo/programmatic.ts
//
// Datalagret för det programmatiska SEO-ramverket. Löser config (types/interests)
// + LIVE-katalogen (getProducts/getCollections, redan promise-cachade) till
// render-färdiga vy-modeller, OCH bestämmer vilka URL:er som är giltiga (quality-
// guards). app/api/sidkarta/route.ts (/sitemap.xml) → lib/site-urls.ts hämtar URL-listan härifrån, så
// sitemap, IndexNow och sidorna kan aldrig drifta isär.
//
// EN SANNINGSKÄLLA FÖR GILTIGHET: varje mönster har en ren "core"-byggare
// (xCore) som tillämpar ALLA quality-guards (produktantal + ordräkning). Både
// listan över giltiga slugs (→ sitemap/generateStaticParams) OCH resolvern (→
// sidrendering) går via samma core. Då kan en URL aldrig hamna i sitemap men
// 404:a vid rendering (eller tvärtom). Cross-länkarna byggs BARA i resolvern och
// slår mot de cachade valid-listorna — core anropar dem aldrig, så ingen rekursion.
//
// QUALITY-GUARDS (mot thin/duplicate-content-straff):
//   • Min 4 produkter (Pattern 1, 2 & 3) — annars utesluts.
//   • Min 250 ord synlig brödtext i <main> (intro + FAQ + produktnamn/priser).
//     INGEN bypass: alla mönster bär samma ordkrav, oavsett produktantal. Nav/
//     footer räknas aldrig — bara content-modellen som renderas i <main>.
//   • Unik H1 + meta per sida — seedad variation + unika slot-data; verifieras i
//     scripts/verify-programmatic-full.mjs.
import { cache } from "react";
import { getHelaKatalogen, getCollections, dedupeProducts, mixByCategory, type Product, type Collection } from "../products";
import { produkterIKategorin, BARA_I_UNDERKATEGORIN } from "../bara-i-underkategorin";
import { perKatalog } from "../per-katalog";
import { formatPrice } from "../price-range";
import { getPosts, type Post } from "../blog";
import { getLocalPosts } from "../local-blog";
import { buildBlogLinkIndex, type LinkingPost, tipsForVara } from "./blog-link-index";
import { listsidansItemList } from "./item-list";
import typesJson from "./programmatic-types.json";
import interestsJson from "./programmatic-interests.json";
import * as T from "./programmatic-templates";
import * as S from "./programmatic-select";
import { prisgrannar, ringEfter } from "./grannlankar";
import { byggPrisOversikt, type HubCore, prisLista } from "./pris-oversikt";
import { harPrissida } from "../typsidor";
import { getHiddenFromFeatured } from "../image-scores";
import { MOSAIC_DENYLIST } from "../category-groups";
import { productCountLabel, tusental } from "../rating";

export const SITE = "https://www.fyndplats.se";
export const PRICE_TIERS = [200, 500, 1000] as const;

// MIN_PRODUCTS lyftes från 3 → 4 (fix(seo) 2026-06-02): tar bort 6-product
// bypass i tierCore och stramar floor mot thin content. Blast radius mot live
// Wix-katalog (scripts/blast-radius.mjs): 15.0% av sidor faller ur (3/20),
// vilket precis möter 15%-budgeten. Lägre tröskel (T=3) hade ingen blast radius
// men lät tunnare köpguide-sidor leva vidare; högre (T=5) hade tagit 40%.
const MIN_PRODUCTS = 4; // Pattern 1 & 2
const MIN_INTEREST = 4; // Pattern 3
const MIN_BODY_WORDS = 250; // <main>-brödtext; gemensam tröskel för ALLA mönster (ingen bypass)
const MAX_TYPE_LIST = 5; // bäst-i-test: 3–5 produkter
const MAX_TIER_LIST = 24; // pris-tier: produktlista
const MAX_INTEREST_LIST = 8; // för-dig-som: 4–8 produkter

// ── Config-typer ───────────────────────────────────────────────────────────
type TypeConfig = {
  slug: string;
  label: string;
  singular: string;
  keywords: string[];
  exclude: string[];
  category: string;
  /** Handplockade slugs som alltid tas med, även om de ligger utanför `category`.
   *  Stödplåster för produkter som är felkategoriserade i Wix (t.ex. vandrings-
   *  ryggsäckar under Friluftsliv i stället för Väskor & Necessärer). Rätta
   *  kategorin i källan när det går — då kan listan tömmas. */
  productSlugs?: string[];
  audience: string;
  painpoint: string;
  usp: string;
};
type InterestConfig = {
  slug: string;
  verb: string;
  noun: string;
  keywords: string[];
  exclude: string[];
  categories: string[];
  productSlugs: string[];
  audience: string;
  painpoint: string;
  usp: string;
};

const TYPES: TypeConfig[] = (typesJson as { types: TypeConfig[] }).types;
const INTERESTS: InterestConfig[] = (interestsJson as { interests: InterestConfig[] }).interests;

// ── Små hjälpare ─────────────────────────────────────────────────────────────
const lc = (s: string) => (s || "").toLowerCase();
// Samma kronformat som produktkort, PDP och prisreglaget: "1 849 kr".
const fmtKr = (n: number) => formatPrice(n);

// Urvalet ligger i programmatic-select.ts — dependency-fri och därmed testbar.
// Här binder vi bara ihop den med katalogens dedupe.
const selectFor = (
  products: Product[],
  collections: Collection[],
  cfg: { categories: string[]; keywords: string[]; exclude: string[]; productSlugs?: string[] },
  limit: number,
): Product[] | null => S.selectProducts(products, collections, cfg, limit, dedupeProducts);

function priceRangeStr(list: Product[]): string {
  const nums = list.map((p) => p.priceNum).filter((n) => n > 0);
  if (nums.length === 0) return "";
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  return min === max ? fmtKr(min) : `${fmtKr(min).replace(/\s*kr$/, "")}–${fmtKr(max)}`;
}

function collByName(collections: Collection[], name: string): Collection | undefined {
  return collections.find((c) => c.name === name);
}

// Produkter i en kategori (huvudkategori → inkl. underkategorier), bara i lager.
// Samma urval som kategorisidan (lib/bara-i-underkategorin.ts).
//
// ☠️ RÄKNAS EN GÅNG PER KATALOG (lib/per-katalog.ts). Listan över giltiga
// prissidor behöver varje kategoris varor, och varje kategorisida och prissida
// behöver listan. Utan minnet gick varje sida igenom alla varor en gång per
// kategori och prisgräns: 1,7 av 2,2 sekunder per kategorisida (mätt 2026-12-30
// med 15 354 varor och 298 kategorier). Listorna delas: ändra aldrig i dem.
const iLagerPerKategori = perKatalog((products: Product[], collections: Collection[]) =>
  new Map(collections.map((c) => [c.id, produkterIKategorin(products, c, collections).filter((p) => p.inStock)])));

function productsInCategory(products: Product[], collections: Collection[], cat: Collection): readonly Product[] {
  return iLagerPerKategori(products, collections).get(cat.id) ?? [];
}

function relatedPosts(posts: Post[], keywords: string[], limit = 3): { title: string; slug: string }[] {
  const kw = keywords.map(lc);
  const scored = posts
    .map((p) => {
      const hay = lc(p.title + " " + p.excerpt);
      const score = kw.reduce((s, k) => (k && hay.includes(k) ? s + 1 : s), 0);
      return { p, score };
    })
    // Bara ÄKTA träffar: noll-poängare gav tidigare topikalt irrelevanta
    // "Läs mer på bloggen"-länkar (senaste inlägget oavsett ämne). Tom lista är
    // bättre än fel lista — ProgCrossLinks hoppar över blocket när den är tom.
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (b.p.date || "").localeCompare(a.p.date || ""));
  return scored.slice(0, limit).map(({ p }) => ({ title: p.title, slug: p.slug }));
}

/**
 * Topikalt matchade blogg-länkar för en godtycklig yta (kategori-/produktsida).
 * Samma äkta-träff-filter som programmatiska sidorna: tom lista när inget inlägg
 * matchar (ProgCrossLinks renderar då inget blogg-block). Ger länkflödet
 * pengasidor → blogg som tidigare helt saknades.
 */
export async function blogLinksFor(keywords: string[], limit = 2): Promise<CrossLink[]> {
  const posts = await getPosts();
  return relatedPosts(posts, keywords, limit).map((b) => ({ href: `/blogg/${b.slug}`, label: b.title }));
}

/**
 * Det omvända länkindexet över lokala inlägg. `cache` = en gång per request
 * (samma mönster som getValidTypeSlugs); getLocalPosts har dessutom sin egen
 * modul-cache i produktion, så kostnaden är en HTML-skanning per bygge.
 * Själva indexbygget bor i blog-link-index.ts, som hålls beroendefri för att
 * kunna testas — inläsningen från disk kan bara ske här.
 */
const blogLinkIndex = cache(async (): Promise<Map<string, LinkingPost[]>> => {
  return buildBlogLinkIndex(await getLocalPosts());
});

/** Inlägg som länkar till en given sökväg (t.ex. "/produkt/stodben-…"). */
async function postsLinkingTo(path: string): Promise<LinkingPost[]> {
  return (await blogLinkIndex()).get(path.toLowerCase()) || [];
}

/**
 * Blogg-länkar för en kategorisida (varusidan: blogLinksForProduct), med ömsesidighet
 * först: inlägg som faktiskt LÄNKAR HIT visas före nyckelordsgissningarna.
 *
 * Varför inte bara nyckelord: `relatedPosts` matchar mot inläggets titel +
 * excerpt, vilket missar det starkaste sambandet vi har. Vinterförvarings-
 * guiden har ett eget avsnitt om dieselvärmaren och länkar till produktsidan —
 * men ordet finns varken i rubriken eller meta-beskrivningen, så produktsidan
 * länkade tillbaka till en helt orelaterad guide. Reverse-indexet läser guidens
 * egen länk baklänges: exakt, aldrig en felträff, och det gäller varje inlägg
 * utan nyckelordsunderhåll.
 *
 * Nyckelorden är kvar som PÅFYLLNING, inte som ersättning: sidor som ingen guide
 * länkar till behåller exakt dagens beteende (och tom lista → inget block alls),
 * och en sida med bara en inlänk får ändå två förslag. Dedupar på href så samma
 * inlägg aldrig visas två gånger när båda vägarna pekar på det.
 */
export async function blogLinksForPage(
  path: string,
  fallbackKeywords: string[],
  limit = 2,
): Promise<CrossLink[]> {
  const linking = await postsLinkingTo(path);
  const out: CrossLink[] = linking
    .slice(0, limit)
    .map((b) => ({ href: `/blogg/${b.slug}`, label: b.title }));
  if (out.length >= limit) return out;
  const seen = new Set(out.map((l) => l.href));
  // Hämta med marginal: fallbacken kan innehålla samma inlägg som redan ligger
  // i listan, och utan marginal hade dedupen kunnat lämna en lucka.
  const filler = await blogLinksFor(fallbackKeywords, limit + out.length);
  for (const l of filler) {
    if (out.length >= limit) break;
    if (seen.has(l.href)) continue;
    seen.add(l.href);
    out.push(l);
  }
  return out;
}

/** "Läs mer på bloggen" på varusidan. Regeln och skälet står i tipsForVara (blog-link-index.ts). */
export async function blogLinksForProduct(vara: Parameters<typeof tipsForVara>[2]): Promise<CrossLink[]> {
  const [index, posts] = await Promise.all([blogLinkIndex(), getPosts()]);
  return tipsForVara(index, posts, vara).map((t) => ({ href: `/blogg/${t.slug}`, label: t.title }));
}

const wordCount = (parts: string[]): number => T.countWords(parts.join(" "));
const listWords = (list: Product[]): number => T.countWords(list.map((p) => `${p.name} ${p.price}`).join(" "));

// ── Gemensam vy-typer ────────────────────────────────────────────────────────
export type CrossLink = { href: string; label: string };
export type ResolvedProduct = Product & { role: string; paragraph: string };

export type KopguideView = {
  path: string;
  label: string;
  category: string;
  categorySlug: string | null;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  intro: string[];
  priceRange: string;
  products: ResolvedProduct[];
  faqs: { q: string; a: string }[];
  related: CrossLink[];
  blogLinks: CrossLink[];
  schemas: object[];
  bodyWords: number;
};

export type PriceTierView = {
  path: string;
  categoryName: string;
  categorySlug: string;
  price: number;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  intro: string[];
  minPrice: string;
  products: Product[];
  related: CrossLink[];
  schemas: object[];
  bodyWords: number;
};

export type InterestView = {
  path: string;
  verb: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  intro: string[];
  products: Product[];
  faqs: { q: string; a: string }[];
  related: CrossLink[];
  blogLinks: CrossLink[];
  schemas: object[];
  bodyWords: number;
};

// ── Schema-byggare ───────────────────────────────────────────────────────────
// Bara länk och namn per rad, ingen varudata (lib/seo/item-list.ts).
function itemListSchema(name: string, url: string, products: Product[]): object {
  return listsidansItemList(SITE, name, url, products);
}

function faqSchema(faqs: { q: string; a: string }[]): object {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

// Versalisera enbart första bokstaven, resten orört ("massagepistoler" →
// "Massagepistoler", men "Under 500 kr" lämnas oförändrat). Inte full Title Case —
// vi vill inte versalisera "kr"/övriga ord.
function capitalizeFirst(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

function breadcrumbSchema(crumbs: { name: string; path: string }[]): object {
  const lastIndex = crumbs.length - 1;
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      // Leaf-crumben kan komma som lowercase type/verb-slug (t.ex. cfg.label
      // "massagepistoler") — versalisera första bokstaven så breadcrumben visas
      // korrekt i SERP. Övriga crumbs är redan rättkasade.
      name: i === lastIndex ? capitalizeFirst(c.name) : c.name,
      item: `${SITE}${c.path}`,
    })),
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// PATTERN 1 — /kopguider/{type}
// ─────────────────────────────────────────────────────────────────────────────
type TypeCore = {
  cfg: TypeConfig;
  path: string;
  seed: number;
  products: ResolvedProduct[];
  priceRange: string;
  topName: string;
  intro: string[];
  faqs: { q: string; a: string }[];
  bodyWords: number;
};

// Ren core: urval + texter + ALLA guards. Inga cross-länkar (→ ingen rekursion).
function typeCore(products: Product[], collections: Collection[], cfg: TypeConfig): TypeCore | null {
  // Kategorin först, nyckelorden sedan — INOM den. Saknas kategorin som collec-
  // tion finns inget vi kan avgränsa mot, och sidan får inte existera: att falla
  // tillbaka på hela katalogen är exakt det som gjorde en byrå till en laddare.
  const selected = selectFor(products, collections, { ...cfg, categories: [cfg.category] }, MAX_TYPE_LIST);
  if (!selected || selected.length < MIN_PRODUCTS) return null;

  const path = `/kopguider/${cfg.slug}`;
  const seed = T.hashSeed(path);
  const ordered = [...selected].sort((a, b) => a.priceNum - b.priceNum); // budget → premium
  const roles = T.assignRoles(ordered.length);
  const resolved: ResolvedProduct[] = ordered.map((p, i) => ({
    ...p,
    role: roles[i],
    paragraph: T.productParagraph({
      name: p.name,
      blurb: p.blurb,
      role: roles[i],
      price: p.priceNum ? formatPrice(p.priceNum) : p.price,
      label: cfg.label,
      seed: T.hashSeed(p.slug + ":" + cfg.slug),
    }),
  }));
  const priceRange = priceRangeStr(ordered) || "olika prisklasser";
  const topName = (resolved.find((p) => p.role === "Mest för pengarna") || resolved[0]).name;
  const intro = T.kopguideIntro({
    label: cfg.label,
    audience: cfg.audience,
    painpoint: cfg.painpoint,
    usp: cfg.usp,
    count: resolved.length,
    priceRange,
    topName,
    seed,
  });
  const faqs = T.kopguideFaq({
    label: cfg.label,
    singular: cfg.singular,
    count: resolved.length,
    priceRange,
    topName,
    category: cfg.category,
    seed,
  });
  const bodyWords = wordCount([...intro, ...resolved.map((p) => p.paragraph), ...faqs.flatMap((f) => [f.q, f.a])]);
  if (bodyWords < MIN_BODY_WORDS) return null;
  return { cfg, path, seed, products: resolved, priceRange, topName, intro, faqs, bodyWords };
}

const kopguidesidor = perKatalog((products: Product[], collections: Collection[]) =>
  TYPES.filter((cfg) => typeCore(products, collections, cfg)).map((c) => c.slug));

export const getValidTypeSlugs = cache(async (): Promise<string[]> => {
  const [products, collections] = await Promise.all([getHelaKatalogen(), getCollections()]);
  return kopguidesidor(products, collections);
});

export const resolveKopguide = cache(async (slug: string): Promise<KopguideView | null> => {
  const cfg = TYPES.find((c) => c.slug === slug);
  if (!cfg) return null;
  const [products, collections, posts, validSlugs, tierParams] = await Promise.all([
    getHelaKatalogen(),
    getCollections(),
    getPosts(),
    getValidTypeSlugs(),
    getValidPriceTierParams(),
  ]);
  const core = typeCore(products, collections, cfg);
  if (!core) return null;
  const cat = collByName(collections, cfg.category);

  const related: CrossLink[] = [];
  if (cat) related.push({ href: `/kategori/${cat.slug}`, label: `Alla ${cfg.category}` });
  const others = TYPES.filter((c) => c.slug !== slug && validSlugs.includes(c.slug));
  const sameCat = others.filter((c) => c.category === cfg.category);
  for (const c of [...sameCat, ...others.filter((c) => !sameCat.includes(c))].slice(0, 3)) {
    related.push({ href: `/kopguider/${c.slug}`, label: `Köpguide: ${c.label}` });
  }
  if (cat) {
    const tier = tierParams.find((t) => t.categorySlug === cat.slug);
    if (tier) related.push({ href: `/under-${tier.price}-kr/${cat.slug}`, label: `${cfg.category} under ${tier.price} kr` });
  }
  const blogLinks: CrossLink[] = relatedPosts(posts, [cfg.label, cfg.singular, ...cfg.keywords]).map((b) => ({
    href: `/blogg/${b.slug}`,
    label: b.title,
  }));

  // Mellansmulan MÅSTE matcha den synliga brödsmulan (Hem → Butik → sida) och
  // får inte peka på /kopguider — den hub-routen finns inte (404), vilket
  // både bryter Googles breadcrumb-krav och matar crawlern en död URL.
  const crumbs = [
    { name: "Hem", path: "/" },
    { name: "Butik", path: "/butik" },
    { name: cfg.label, path: core.path },
  ];
  const schemas = [
    breadcrumbSchema(crumbs),
    itemListSchema(`Köpguide: ${cfg.label}`, `${SITE}${core.path}`, core.products),
    faqSchema(core.faqs),
  ];

  return {
    path: core.path,
    label: cfg.label,
    category: cfg.category,
    categorySlug: cat?.slug ?? null,
    h1: T.kopguideH1(cfg.label, core.seed),
    metaTitle: T.kopguideMetaTitle(cfg.label, core.seed),
    metaDescription: T.kopguideMetaDesc(cfg.label, core.products.length, core.priceRange, core.seed),
    intro: core.intro,
    priceRange: core.priceRange,
    products: core.products,
    faqs: core.faqs,
    related,
    blogLinks,
    schemas,
    bodyWords: core.bodyWords,
  };
});

// ─────────────────────────────────────────────────────────────────────────────
// PATTERN 2 — /under-{price}-kr/{category}
// ─────────────────────────────────────────────────────────────────────────────
type TierCore = {
  cat: Collection;
  price: number;
  path: string;
  seed: number;
  /** Korten som står på sidan: de MAX_TIER_LIST första i `alla`. */
  products: Product[];
  /** Hela listan i sidans ordning. Resten hämtar "Visa fler" (resolvePriceTierList). */
  alla: Product[];
  minPrice: string;
  intro: string[];
  bodyWords: number;
};

function tierCore(products: Product[], collections: Collection[], cat: Collection, price: number): TierCore | null {
  if (!harPrissida(cat.slug)) return null;
  const inCat = productsInCategory(products, collections, cat).filter((p) => p.priceNum > 0 && p.priceNum <= price);
  // Leonard 2026-11-29: "Alla kategorier med under 1000 kr kategori måste ha en
  // visa mer knapp så man kan bläddra mellan alla produkter under 1000 kr och
  // inte bara första biten". Sidan bär de första korten; hela listan står i
  // samma ordning, så att knappen fortsätter där sidan slutar.
  const alla = dedupeProducts([...inCat].sort((a, b) => b.imageScore - a.imageScore || a.priceNum - b.priceNum));
  const list = alla.slice(0, MAX_TIER_LIST);
  if (list.length < MIN_PRODUCTS) return null;

  const path = `/under-${price}-kr/${cat.slug}`;
  const seed = T.hashSeed(path);
  // Antalet och lägsta priset gäller hela listan: med "Visa fler" når besökaren
  // alla, och texten ska inte säga 24 när knappen säger att det finns fler.
  const minPrice = fmtKr(Math.min(...alla.map((p) => p.priceNum)));
  const intro = T.priceTierIntro({ categoryName: cat.name, price, count: alla.length, minPrice, seed });
  const bodyWords = wordCount(intro) + listWords(list);
  // Samma ordkrav som alla andra mönster — INGEN bypass för långa produktlistor.
  // En lista med ≥6 produkter men tunn brödtext är fortfarande thin content
  // i Googles ögon och ska 404:a + falla ur sitemap.
  if (bodyWords < MIN_BODY_WORDS) return null;
  return { cat, price, path, seed, products: list, alla, minPrice, intro, bodyWords };
}

const prissidor = perKatalog((products: Product[], collections: Collection[]) => {
  const out: { price: number; categorySlug: string }[] = [];
  for (const price of PRICE_TIERS) {
    for (const cat of collections) {
      if (tierCore(products, collections, cat, price)) out.push({ price, categorySlug: cat.slug });
    }
  }
  return out;
});

export const getValidPriceTierParams = cache(async (): Promise<{ price: number; categorySlug: string }[]> => {
  const [products, collections] = await Promise.all([getHelaKatalogen(), getCollections()]);
  return prissidor(products, collections);
});

export const resolvePriceTier = cache(async (price: number, categorySlug: string): Promise<PriceTierView | null> => {
  if (!PRICE_TIERS.includes(price as (typeof PRICE_TIERS)[number])) return null;
  const [products, collections, allTiers, validTypes, hubPrices] = await Promise.all([
    getHelaKatalogen(),
    getCollections(),
    getValidPriceTierParams(),
    getValidTypeSlugs(),
    getValidPriceHubs(),
  ]);
  const cat = collections.find((c) => c.slug === categorySlug);
  if (!cat) return null;
  const core = tierCore(products, collections, cat, price);
  if (!core) return null;

  const related: CrossLink[] = [
    { href: "/alla-produkter", label: "Se alla produkter" },
    { href: `/kategori/${cat.slug}`, label: `Allt inom ${cat.name}` },
  ];
  // Översikten för samma prisgräns (Pattern 2b), när den finns.
  if (hubPrices.includes(price)) related.push({ href: `/under-${price}-kr`, label: `Alla fynd under ${prisText(price)}` });
  for (const t of PRICE_TIERS) {
    if (t === price) continue;
    if (allTiers.some((x) => x.price === t && x.categorySlug === cat.slug)) {
      related.push({ href: `/under-${t}-kr/${cat.slug}`, label: `${cat.name} under ${t} kr` });
    }
  }
  for (const cfg of TYPES.filter((c) => c.category === cat.name && validTypes.includes(c.slug)).slice(0, 2)) {
    related.push({ href: `/kopguider/${cfg.slug}`, label: `Köpguide: ${cfg.label}` });
  }
  // ☠️ Utan grannarna hade en prissida EN intern länk, den från sin egen
  // kategorisida (50 sidor i Semrush 2026-11-11, lib/seo/grannlankar.ts).
  for (const granne of prisgrannar(cat, collections, allTiers)) {
    if (!related.some((r) => r.href === granne.href)) related.push(granne);
  }

  const crumbs = [
    { name: "Hem", path: "/" },
    { name: cat.name, path: `/kategori/${cat.slug}` },
    { name: `Under ${price} kr`, path: core.path },
  ];
  const schemas = [breadcrumbSchema(crumbs), itemListSchema(`${cat.name} under ${price} kr`, `${SITE}${core.path}`, core.products)];

  return {
    path: core.path,
    categoryName: cat.name,
    categorySlug: cat.slug,
    price,
    h1: T.priceTierH1(cat.name, price, core.seed),
    metaTitle: T.priceTierMetaTitle(cat.name, price, core.seed),
    metaDescription: T.priceTierMetaDesc(cat.name, price, core.alla.length, core.seed),
    intro: core.intro,
    minPrice: core.minPrice,
    products: core.products,
    related,
    schemas,
    bodyWords: core.bodyWords,
  };
});

/** Så många kort står redan på en kategorisida under ett pris (Pattern 2). */
export const PRIS_TIER_PA_SIDAN = MAX_TIER_LIST;

/**
 * Hela listan för /under-{pris}-kr/{kategori}, i sidans ordning, eller null när
 * sidan inte finns. "Visa fler" (components/pris-fler.tsx) hämtar resten härifrån
 * via /api/pris-lista. Samma tierCore som sidan, sitemapen och resolvePriceTier,
 * så listan börjar alltid med sidans egna kort.
 */
export const resolvePriceTierList = cache(async (price: number, categorySlug: string): Promise<Product[] | null> => {
  if (!PRICE_TIERS.includes(price as (typeof PRICE_TIERS)[number])) return null;
  const [products, collections] = await Promise.all([getHelaKatalogen(), getCollections()]);
  const cat = collections.find((c) => c.slug === categorySlug);
  if (!cat) return null;
  return tierCore(products, collections, cat, price)?.alla ?? null;
});

// ─────────────────────────────────────────────────────────────────────────────
// PATTERN 2b — /under-{200,500,1000}-kr (översikten för en prisgräns)
// ─────────────────────────────────────────────────────────────────────────────
// Genvägarna på /butik pekade hit innan sidorna fanns, och båda gav 404
// (Leonard 2026-11-13). Översikten visar ett urval varor under gränsen i hela
// sortimentet och länkar till varje kategori som har en egen prissida. Därmed
// får prissidorna ännu en länk in. Samma regel som de andra mönstren: core
// avgör giltigheten, och både sitemapen och sidan går via den.
const MAX_HUB_LIST = 24;

/** "500 kr", "1 000 kr": tusental och "kr" med hårda mellanslag, så att beloppet
 *  aldrig bryts över två rader. */
const HART = String.fromCharCode(160);
export const prisText = (kronor: number) => `${tusental(kronor)}${HART}kr`;

export type PriceHubView = HubCore<Product> & { schemas: object[] };

function hubCore(
  products: Product[],
  collections: Collection[],
  tierParams: { price: number; categorySlug: string }[],
  price: number,
  andraSidor: readonly number[],
  gomda: Set<string>,
): HubCore<Product> | null {
  return byggPrisOversikt({
    price,
    granser: PRICE_TIERS,
    andraSidor,
    products,
    kategorier: collections,
    prissidor: tierParams,
    iKategorin: (slug) => {
      const cat = collections.find((c) => c.slug === slug);
      return cat ? [...productsInCategory(products, collections, cat)] : [];
    },
    dedupe: dedupeProducts,
    blanda: (lista) => mixByCategory(lista, collections),
    // Samma spärrar som /butiks "Populärt just nu", plus varorna som bara får
    // synas i sin underkategori (lib/bara-i-underkategorin.ts): urvalet är en
    // bredare lista än en avdelningssida.
    iUrvalet: (p) => !gomda.has(p.id) && !MOSAIC_DENYLIST.has(p.slug) && !BARA_I_UNDERKATEGORIN.has(p.id),
    raknaOrd: T.countWords,
    produkterText: productCountLabel,
    prisText,
    minProdukter: MIN_PRODUCTS,
    minOrd: MIN_BODY_WORDS,
    maxLista: MAX_HUB_LIST,
  });
}

// Om en översikt finns beror inte på länkarna till de andra gränserna, så
// giltigheten räknas utan dem.
export const getValidPriceHubs = cache(async (): Promise<number[]> => {
  const [products, collections, tierParams, gomda] = await Promise.all([getHelaKatalogen(), getCollections(), getValidPriceTierParams(), getHiddenFromFeatured()]);
  return PRICE_TIERS.filter((price) => hubCore(products, collections, tierParams, price, [], gomda) !== null);
});

export const resolvePriceHub = cache(async (price: number): Promise<PriceHubView | null> => {
  const [products, collections, tierParams, giltiga, gomda] = await Promise.all([getHelaKatalogen(), getCollections(), getValidPriceTierParams(), getValidPriceHubs(), getHiddenFromFeatured()]);
  const core = hubCore(products, collections, tierParams, price, giltiga, gomda);
  if (!core) return null;
  const namn = `Fynd under ${prisText(price)}`;
  const schemas = [
    breadcrumbSchema([
      { name: "Hem", path: "/" },
      { name: namn, path: core.path },
    ]),
    itemListSchema(namn, `${SITE}${core.path}`, core.products),
  ];
  return { ...core, schemas };
});

/** Så många kort hämtar "Visa fler" per tryck. Högst FORSTA_MED_BILD (lib/list-payload.ts), så att varje kort har sin bild. */
export const PRIS_SIDA = 48;
/** Så många kort står redan på översikten. */
export const PRIS_PA_SIDAN = MAX_HUB_LIST;

/**
 * Hela listan under en prisgräns, eller null när översikten inte finns.
 * Samma varor och samma ordning i början som översikten (prisLista).
 */
export const resolvePriceList = cache(async (price: number): Promise<Product[] | null> => {
  const [products, collections, giltiga, gomda] = await Promise.all([getHelaKatalogen(), getCollections(), getValidPriceHubs(), getHiddenFromFeatured()]);
  if (!giltiga.includes(price)) return null;
  return prisLista({
    price,
    products,
    dedupe: dedupeProducts,
    blanda: (lista) => mixByCategory(lista, collections),
    iUrvalet: (p) => !gomda.has(p.id) && !MOSAIC_DENYLIST.has(p.slug) && !BARA_I_UNDERKATEGORIN.has(p.id),
    // Varor som bara får synas i sin underkategori står inte här heller.
    iListan: (p) => !BARA_I_UNDERKATEGORIN.has(p.id),
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PATTERN 3 — /for-dig-som/{interest}
// ─────────────────────────────────────────────────────────────────────────────
type InterestCore = {
  cfg: InterestConfig;
  path: string;
  seed: number;
  products: Product[];
  intro: string[];
  faqs: { q: string; a: string }[];
  bodyWords: number;
};

function interestProducts(products: Product[], collections: Collection[], cfg: InterestConfig): Product[] {
  // Tom `categories` = hela katalogen. Tillåtet, men det är den lösa varianten —
  // det var tomma listor som lät fem projektordukar hamna under "mysig belysning".
  return selectFor(products, collections, cfg, MAX_INTEREST_LIST) || [];
}

function interestCore(products: Product[], collections: Collection[], cfg: InterestConfig): InterestCore | null {
  const list = interestProducts(products, collections, cfg);
  if (list.length < MIN_INTEREST) return null;

  const path = `/for-dig-som/${cfg.slug}`;
  const seed = T.hashSeed(path);
  const topName = list[0].name;
  const intro = T.interestIntro({
    verb: cfg.verb,
    noun: cfg.noun,
    audience: cfg.audience,
    painpoint: cfg.painpoint,
    usp: cfg.usp,
    count: list.length,
    seed,
  });
  const faqs = T.interestFaq({ verb: cfg.verb, noun: cfg.noun, count: list.length, topName, seed });
  const bodyWords = wordCount([...intro, ...faqs.flatMap((f) => [f.q, f.a])]) + listWords(list);
  if (bodyWords < MIN_BODY_WORDS) return null;
  return { cfg, path, seed, products: list, intro, faqs, bodyWords };
}

const intressesidor = perKatalog((products: Product[], collections: Collection[]) =>
  INTERESTS.filter((cfg) => interestCore(products, collections, cfg)).map((c) => c.slug));

export const getValidInterestSlugs = cache(async (): Promise<string[]> => {
  const [products, collections] = await Promise.all([getHelaKatalogen(), getCollections()]);
  return intressesidor(products, collections);
});

export const resolveInterest = cache(async (slug: string): Promise<InterestView | null> => {
  const cfg = INTERESTS.find((c) => c.slug === slug);
  if (!cfg) return null;
  const [products, collections, posts, validSlugs] = await Promise.all([
    getHelaKatalogen(),
    getCollections(),
    getPosts(),
    getValidInterestSlugs(),
  ]);
  const core = interestCore(products, collections, cfg);
  if (!core) return null;

  const related: CrossLink[] = [];
  // Mappa varje produkts kategorier till sin TOPP-kategori (huvudkategorin) och
  // länka till de 2 vanligaste — produkter taggas ofta bara med subkategori-id,
  // så vi vandrar upp till föräldern för relevant huvudkategori-länk.
  const byId = new Map(collections.map((c) => [c.id, c]));
  const rootOf = (c: Collection): Collection => (c.parentId && byId.get(c.parentId)) || c;
  const rootCount = new Map<string, number>();
  for (const p of core.products) {
    const roots = new Set((p.collectionIds || []).map((cid) => byId.get(cid)).filter(Boolean).map((c) => rootOf(c!).id));
    for (const r of roots) rootCount.set(r, (rootCount.get(r) || 0) + 1);
  }
  const linkedCats = [...rootCount.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => byId.get(id))
    .filter((c): c is Collection => !!c && !c.parentId)
    .slice(0, 2);
  for (const c of linkedCats) related.push({ href: `/kategori/${c.slug}`, label: `Allt inom ${c.name}` });
  // ☠️ En RING, inte de tre första: med `.slice(0, 3)` fick de första
  // intressesidorna alla länkar och de sista inga (lib/seo/grannlankar.ts).
  const giltiga = INTERESTS.filter((c) => validSlugs.includes(c.slug));
  for (const other of ringEfter(giltiga, giltiga.findIndex((c) => c.slug === slug), 3)) {
    related.push({ href: `/for-dig-som/${other.slug}`, label: `För dig som ${other.verb}` });
  }
  const blogLinks: CrossLink[] = relatedPosts(posts, [cfg.verb, cfg.noun, ...cfg.keywords], 2).map((b) => ({
    href: `/blogg/${b.slug}`,
    label: b.title,
  }));

  // Samma regel som bäst-i-test: mellansmulan matchar synliga brödsmulan
  // (Hem → Butik → sida); /for-dig-som-hubben finns inte (404).
  const crumbs = [
    { name: "Hem", path: "/" },
    { name: "Butik", path: "/butik" },
    { name: cfg.verb, path: core.path },
  ];
  const schemas = [
    breadcrumbSchema(crumbs),
    itemListSchema(`För dig som ${cfg.verb}`, `${SITE}${core.path}`, core.products),
    // FAQ:n renderas synligt (ProgFaq) → markup med perfekt paritet, som Pattern 1.
    faqSchema(core.faqs),
    {
      "@context": "https://schema.org",
      // CollectionPage, inte AboutPage: sidan ÄR en produktlista — AboutPage är
      // för "om oss"-innehåll och var semantiskt fel typ här.
      "@type": "CollectionPage",
      name: `För dig som ${cfg.verb}`,
      url: `${SITE}${core.path}`,
      description: core.intro.join(" ").slice(0, 300),
    },
  ];

  return {
    path: core.path,
    verb: cfg.verb,
    h1: T.interestH1(cfg.verb, core.seed),
    metaTitle: T.interestMetaTitle(cfg.verb, core.seed),
    metaDescription: T.interestMetaDesc(cfg.verb, core.products.length, core.seed),
    intro: core.intro,
    products: core.products,
    faqs: core.faqs,
    related,
    blogLinks,
    schemas,
    bodyWords: core.bodyWords,
  };
});

// ─────────────────────────────────────────────────────────────────────────────
// Kategorisid-länkar + sitemap-projektion
// ─────────────────────────────────────────────────────────────────────────────

// För-dig-som-sidorna var föräldralösa i länkgrafen (enda inlänkar = syskon-
// sidor). cfg.categories är dessutom TOM för de flesta intressen (produkterna
// väljs via nyckelord över hela katalogen), så kopplingen kategori→intresse
// härleds ur de FAKTISKA produkterna: varje giltigt intresse hör hemma i den
// huvudkategori där flest av dess produkter bor. Garanterar ≥1 kategorisk
// inlänk per giltigt intresse; subkategorisidor ärver toppens intressen.
const intressenPerAvdelning = perKatalog((products: Product[], collections: Collection[]): Map<string, InterestConfig[]> => {
  const topOf = new Map<string, string>();
  for (const c of collections) topOf.set(c.id, c.parentId ?? c.id);
  const out = new Map<string, InterestConfig[]>();
  for (const cfg of INTERESTS) {
    const core = interestCore(products, collections, cfg);
    if (!core) continue; // ogiltigt intresse (skulle 404:a/redirecta) → länka aldrig
    const counts = new Map<string, number>();
    for (const p of core.products) {
      const tops = new Set((p.collectionIds || []).map((cid) => topOf.get(cid)).filter((t): t is string => !!t));
      for (const t of tops) counts.set(t, (counts.get(t) || 0) + 1);
    }
    let best: string | null = null;
    let bestN = 0;
    for (const [t, n] of counts) if (n > bestN) { best = t; bestN = n; }
    if (!best) continue;
    out.set(best, [...(out.get(best) || []), cfg]);
  }
  return out;
});

const interestsByTopCategory = cache(async (): Promise<Map<string, InterestConfig[]>> => {
  const [products, collections] = await Promise.all([getHelaKatalogen(), getCollections()]);
  return intressenPerAvdelning(products, collections);
});

// Programmatiska länkar att visa PÅ en kategorisida (/kategori/{slug}). Bara
// giltiga (icke-404) länkar. Tom array → kategorisidan renderar inget block.
export const categoryProgrammaticLinks = cache(async (categorySlug: string): Promise<CrossLink[]> => {
  const [collections, tierParams, typeSlugs, interestsByTop] = await Promise.all([
    getCollections(),
    getValidPriceTierParams(),
    getValidTypeSlugs(),
    interestsByTopCategory(),
  ]);
  const cat = collections.find((c) => c.slug === categorySlug);
  if (!cat) return [];
  const links: CrossLink[] = [];
  for (const price of PRICE_TIERS) {
    if (tierParams.some((t) => t.price === price && t.categorySlug === categorySlug)) {
      links.push({ href: `/under-${price}-kr/${categorySlug}`, label: `${cat.name} under ${price} kr` });
    }
  }
  for (const cfg of TYPES.filter((c) => c.category === cat.name && typeSlugs.includes(c.slug)).slice(0, 3)) {
    links.push({ href: `/kopguider/${cfg.slug}`, label: `Köpguide: ${cfg.label}` });
  }
  // Intressesidorna är knutna till en hel avdelning, inte till en underkategori.
  // På underkategorierna gav det svaga par: tvättkorgarna länkade till "mysig
  // belysning" (språkgranskningen 2026-10-03). De visas därför bara på
  // avdelningssidan.
  for (const cfg of (cat.parentId ? [] : interestsByTop.get(cat.id) || []).slice(0, 2)) {
    links.push({ href: `/for-dig-som/${cfg.slug}`, label: `För dig som ${cfg.verb}` });
  }
  return links;
});
export type ProgrammaticUrl = { path: string; changeFrequency: "daily" | "weekly" | "monthly"; priority: number };

export const getProgrammaticUrls = cache(async (): Promise<ProgrammaticUrl[]> => {
  const [typeSlugs, tierParams, interestSlugs, hubPrices] = await Promise.all([
    getValidTypeSlugs(),
    getValidPriceTierParams(),
    getValidInterestSlugs(),
    getValidPriceHubs(),
  ]);
  const urls: ProgrammaticUrl[] = [];
  for (const s of typeSlugs) urls.push({ path: `/kopguider/${s}`, changeFrequency: "weekly", priority: 0.6 });
  // Bara HÖGSTA giltiga pristrappan per kategori i sitemapen: /under-500 är en
  // strikt delmängd av /under-1000 (samma sortering) → nästlade dubbletter som
  // kannibaliserar. Lägre trappor renderar fortfarande men kanonaliserar till
  // den högsta (se priceTierMetadata) — sitemapen ska bara bära kanoniska URL:er.
  const highestByCat = new Map<string, number>();
  for (const t of tierParams) {
    if ((highestByCat.get(t.categorySlug) || 0) < t.price) highestByCat.set(t.categorySlug, t.price);
  }
  for (const [catSlug, price] of highestByCat) {
    urls.push({ path: `/under-${price}-kr/${catSlug}`, changeFrequency: "weekly", priority: 0.6 });
  }
  // Översikterna per prisgräns (Pattern 2b) har var sitt eget innehåll och
  // kanoniserar till sig själva.
  for (const price of hubPrices) urls.push({ path: `/under-${price}-kr`, changeFrequency: "daily", priority: 0.6 });
  for (const s of interestSlugs) urls.push({ path: `/for-dig-som/${s}`, changeFrequency: "weekly", priority: 0.6 });
  return urls;
});
