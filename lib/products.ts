import { cache } from "react";
import { unstable_cache } from "next/cache";
import { categorySignalIsUsable, keepCategory, medForaldrar, medSasong } from "./category-filter";
import { SASONGSKATEGORIER } from "./category-threshold";
import { imgKey } from "./image-alt";
import { agareMedAltText, kopplingarPerOption, medAgareUrAltText, type Kopplingar } from "./variant-bilder";
import { formatPrice } from "./price-range";
import { clipText } from "./clip-text";
import { hamtaAllaKategorier } from "./category-paging";
import { asciiSlug } from "./category-slug";
import { createClient, OAuthStrategy } from "@wix/sdk";
import { products as wixProducts } from "@wix/stores";
import { categories as wixCategories } from "@wix/categories";
import local from "../products.json";
import variantImages from "../data/variant-images.json";
import { imageScoreOf, imageRecordOf } from "./image-scores";
import { getSoldUnits } from "./popularity";
import { getProductColorImages, getProductColors } from "./product-colors";
import { hamtaKatalogSidor } from "./katalog-sidor";
import { lasSpec, specFor, type Nyckel, type Spec } from "./spec-facets";
import { wixMediaKey } from "./wix-image";
import { swedishChoiceValue, swedishOptionName } from "./option-i18n";
import { linkVariantImagesByAltText, colorOf, colorKeysFromName, valbilder, type ValBild, type V3Option } from "./variant-color-image";
import { fargvalKropp, FARGVAL_SIDTAK } from "./product-colors-paging";
import { v3VariantData, v3MultiVariantData } from "./variant-price";
import { PRODUKTSIDA_SEKUNDER, produktTagg } from "./produkt-cache";
import { kortLivslangd } from "./kort-livslangd";
import { markeUrV3, svepaVarumarken } from "./varumarken-svep";
import { forstaVideo, type ProduktVideo } from "./produkt-video";
import { filmForGoogle } from "./feed/google-film";
import { rattaProduktlankar } from "./interna-lankar";
import { behallNy, forGammal, KATALOG_FARSK_MS } from "./katalog-alder";
import { kravHel, ProduktenEjHamtad, TOM_KATEGORILISTA } from "./hel-katalog";
import { lasKatalogKopia, markeraHamtning, pagaendeHamtning, slappHamtning, sparaKatalogKopia, vantaPaKatalogKopia, type Kopia } from "./katalog-kopia";
import { waitUntil } from "@vercel/functions";
import gamlaWixMal from "../data/legacy-wix-redirects.json";

// De gamla Wix-produkterna som next.config.ts skickar till en kategori. En länk
// till dem i en produkttext lämnas som den är (lib/interna-lankar.ts).
const GAMLA_WIX_SLUGGAR = new Set(Object.keys(gamlaWixMal));

export type Product = {
  id: string;
  variants: { id: string; label: string }[];
  collectionIds: string[];
  name: string;
  slug: string;
  // Skapelse-ordning för "nyast först"-sortering (alla-produkter-sidan). Härleds
  // ur Wix numericId (auto-ökande vid skapande) → createdDate-fallback. 0 = okänt
  // (sorteras sist). INTE lastUpdated — den ändras vid varje lager-/pris-sync.
  createdAt: number;
  // Senast-ändrad (Wix updatedDate, epoch-ms). 0 = okänt → sitemapen UTELÄMNAR
  // då lastmod (ärligare än att stämpla render-tid). Att den rör sig vid lager-/
  // pris-sync är RÄTT för sitemap-lastmod (sidans innehåll ändrades faktiskt).
  updatedAt: number;
  /** Märket i Wix fält "brand" (V3), bara där produktsidans rad hämtats (produktGrund). */
  marke?: string;
  price: string;
  currency: string;
  priceNum: number;
  priceFrom?: string;
  /** Lägsta variantpriset som tal — se priceFromNum i mapProduct. */
  priceFromNum?: number;
  /** Högsta variantpriset som tal, bara när varianterna har olika pris. */
  priceToNum?: number;
  /** Ordinariepriset som tal, bara när produkten är nedsatt. */
  originalPriceNum?: number;
  hasRange?: boolean;
  /** Del eller tillbehör på kategorisidan den visas på (ordnaKategorin i lib/list-pages.ts). */
  sist?: boolean;
  img: string;
  gallery: string[];
  blurb: string;
  specs: string;
  // Kuraterad Wix-SEO (seoData.tags) — satt ENBART när merchant manuellt skrivit
  // en egen titel/description i Wix (dvs skiljer sig från rånamnet). Frontenden
  // föredrar dessa i <title>/meta-description (korta, Google-anpassade) och faller
  // annars tillbaka på name/blurb. Tomt för icke-kuraterade produkter.
  seoTitle?: string;
  seoDescription?: string;
  inStock: boolean;
  stockQuantity?: number;
  ribbon?: string;
  originalPrice?: string;
  onSale?: boolean;
  descriptionHtml?: string;
  options?: { name: string; choices: { label: string; image: string; color: string; variantId: string; price: string; priceNum: number; originalPrice: string; inStock?: boolean }[] } | null;
  // Multi-axel-varianter (t.ex. Färg × Storlek): en väljare per axel + en variant-
  // tabell (hel kombination → variant-id/pris/lager/bild). Sätts BARA för ≥2 axlar;
  // då är `options` null och PDP:n renderar per-axel-väljaren. Single-axel använder
  // `options` som förut.
  variantAxes?: { name: string; choices: { label: string; image: string; color: string }[] }[];
  variantTable?: { choices: Record<string, string>; variantId: string; price: string; priceNum: number; originalPrice: string; inStock: boolean; image: string }[];
  // Vilken variant varje galleribild tillhör: mediaKey (Wix fil-id) → variant-etikett.
  // En variant kan ha FLERA bilder (V3 linkedMedia är en lista) → används för att
  // markera ALLA den valda variantens bilder i galleriet. Tom = ingen koppling.
  imageOwners?: Record<string, string>;
  // Alla kopplingar per bild: fil-id → en etikettlista per option som kopplar
  // bilden (lib/variant-bilder.ts, Kopplingar). En bild kopplad till både en
  // färg och en storlek visas bara för den kombinationen. Tom = ingen koppling.
  imageKopplingar?: Kopplingar;
  // Wix alt-texter per bild: mediaKey (fil-id) → altText. Nycklas på fil-id
  // (INTE parallell array) eftersom galleriet dedupas, kapas och kan ersättas av
  // V3-varianten — en index-baserad lista skulle glida isär. Samma mönster som
  // imageOwners ovan. Tom/saknad nyckel → anroparen faller tillbaka på
  // "<produktnamn> – bild N". Se altForImage().
  imageAlts?: Record<string, string>;
  // Bildkvalitets-poäng (Claude vision, se lib/image-scores.ts). Styr ordningen
  // på startsida/kategori/alla-produkter. DEFAULT_SCORE för opoängsatta produkter.
  imageScore: number;
  imageFlags: string[];
  // Sålda enheter senaste 90 dagarna (verkliga Wix-ordrar via lib/popularity).
  // Driver "Populärast" och väger tyngst i "Rekommenderat". 0 = ingen försäljning
  // (eller orderdata otillgänglig — sorteringen faller då tillbaka på nyhet).
  popularity: number;
  /** Kanoniska färgnycklar ("svart", "vinröd") för färgfiltret. Hämtas från V3
   *  som sidovagn (lib/product-colors.ts) eftersom V1-listan plattar bort
   *  optionsnamnen. undefined = ingen färgdata; [] förekommer aldrig. */
  colors?: string[];
  /** Bild per färgnyckel (V3-valens linkedMedia). Kortet visar den färg
   *  kunden filtrerat på i stället för huvudbilden (lib/product-colors.ts). */
  fargBild?: Record<string, string>;
  /** Mått och egenskaper för listsidornas filter, lästa ur beskrivningen
   *  (lib/spec-facets.ts). undefined när inget gick att läsa. */
  spec?: Spec;
  // Betygssammandrag för produktkortet. Sätts INTE av produkthämtningen utan av
  // attachRatings() (lib/review-aggregates.ts) i serverkomponenten, precis innan
  // listan skickas vidare — så att recensionerna aldrig kopplas in i den heta
  // produktvägen. Saknas när produkten inte har omdömen eller när Trustpilot är
  // påslaget (då visar produktsidan inte heller våra egna omdömen).
  rating?: { stars: number; exact: number; value: string; count: number };
  /** Produktens video, när den har en (lib/produkt-video.ts). Sätts bara av
   *  getProduct: listsidorna visar ingen video och ska inte bära den. */
  video?: ProduktVideo | null;
  /** Filmen Google-flödet skickar, "<fil-id>/<storlek>" (lib/feed/google-film.ts). */
  film?: string;
};

// Färgnamn → CSS hex för premium color-swatch när per-choice bilder saknas. Utbruten
// till ./color-hex (testbar; exakt/hel-ord-match, inga lösa delsträngsträffar).

// Public Wix Headless OAuth client ID for wix-vibe-site-u4lp (V3 catalog).
// NOT a secret — it ships client-side via NEXT_PUBLIC_ and is visible to every
// browser visitor. Hardcoded directly (instead of reading process.env) because
// stale Vercel env vars on production pointed at the old Fyndplats V1 site and
// would break the V3 categories API on the new site.
const CLIENT_ID = "3d8fdd09-3b3c-475f-aac2-b6bfa9e05153";

const wix = CLIENT_ID
  ? createClient({ modules: { products: wixProducts, categories: wixCategories }, auth: OAuthStrategy({ clientId: CLIENT_ID }) })
  : null;

// V3-katalogens site-id + admin-nyckel (server-side ONLY). Det publika OAuth-SDK:t
// släpper choice.media för V3 (verifierat 2026-06-01: 0/100 produkter exponerar den),
// så per-färg-variantbilden (linkedMedia) läses autentiserat via V3 REST i getProduct.
// Saknad nyckel → vi faller tillbaka på data/variant-images.json + färg-swatch.
const WIX_API_KEY = process.env.WIX_API_KEY;
const WIX_SITE_ID = process.env.WIX_SITE_ID || "e6d27e90-4749-4720-9afe-0bbe91c1b3d3";

/**
 * Läser per-val variantbilder (V3 `linkedMedia`) live för en produkt och returnerar
 * { [optionName]: { [choiceName]: bild-URL } }. Detta är den ENDA källan som täcker
 * nyimporterade produkter (variant-images.json exporteras från V1-sajten och innehåller
 * dem inte). Fail-open: saknad nyckel / fel / ingen länkad media → {} (statiska filen +
 * colorOf-swatchen tar då över). Samma cachepost som fetchV3ProductRaw nedan.
 */
// Hämtar HELA V3-produkten autentiserat (admin-nyckel) EN gång per request. React
// cache() dedupar så att bild- OCH pris-hydreringen nedan delar samma nätverksanrop.
//
// ☠️ CACHETIDEN STYR HELA SIDAN. Den här hämtningen hade `revalidate: 300`, och
// Next sänker rutten till den lägsta fetch-tiden: produktsidorna byggdes därför om
// var femte minut, fast sidan sade en timme (mätt 2026-09-30, ~24 000 ombyggnader
// per dygn). Nu gäller sidans säkerhetsnät, och posten töms direkt när produkten
// ändras (taggen produkt-<id>, se lib/produkt-cache.ts). En nyimporterad produkts
// linkedMedia (som kopplas sekunder–minuter efter att produkten skapats) syns
// därför när produkten publiceras: publiceringen ändrar updatedDate, och då
// tömmer /api/cron/uppdatera-andrade posten.
//
// Fail-open: ingen nyckel / fel → null. Då får alla varianter baspriset, så
// sidan byggs om efter fem minuter i stället för ett dygn (kortLivslangd).
const fetchV3ProductRaw = cache(async (productId: string): Promise<any | null> => {
  if (!WIX_API_KEY || !productId) return null;
  try {
    const res = await fetch(
      `https://www.wixapis.com/stores/v3/products/${productId}?fields=MEDIA_ITEMS_INFO`,
      {
        headers: { Authorization: WIX_API_KEY, "wix-site-id": WIX_SITE_ID },
        next: { revalidate: PRODUKTSIDA_SEKUNDER, tags: [produktTagg(productId)] },
      },
    );
    if (!res.ok) {
      await kortLivslangd();
      return null;
    }
    return (await res.json())?.product ?? null;
  } catch {
    await kortLivslangd();
    return null;
  }
});

async function fetchV3ChoiceImages(productId: string): Promise<Record<string, Record<string, string>>> {
  const product = await fetchV3ProductRaw(productId);
  if (!product) return {};
  const out: Record<string, Record<string, string>> = {};
  for (const opt of product.options || []) {
    const name = opt?.name;
    if (!name) continue;
    for (const ch of opt?.choicesSettings?.choices || []) {
      const url = ch?.linkedMedia?.[0]?.image?.url;
      if (ch?.name && url) (out[name] ||= {})[ch.name] = url;
    }
  }
  return out;
}

// Wix fil-id ur en media-URL (.../media/<id>...) — samma nyckel som productview/
// gallery deduppar på, så markeringen matchar rätt galleri-slide oavsett transform.
function ownerMediaKey(url: string): string {
  const m = (url || "").match(/\/media\/([^/]+)/);
  return m ? m[1] : url || "";
}

// Vilken variant varje bild tillhör: mediaKey → variant-etikett. Läser ALLA
// linkedMedia per val (inte bara [0]) så en variants samtliga bilder kan markeras
// i galleriet när varianten väljs. Etiketten normaliseras med swedishChoiceValue
// så den matchar väljarens visningsetikett. Första vinnaren per bild behålls (en
// bild som råkar delas av två val tillskrivs det första). Fail-open: {} utan nyckel.
// `etikett` gör om valets namn i Wix till väljarens etikett: swedishChoiceValue på
// en sida med ett val (väljaren översätter), namnet som det är på en sida med två
// val (väljaren visar V3-namnen). Med swedishChoiceValue på en sida med två val
// fick projektorduken ägaren "85 tum (216 cm)" medan väljaren sade "85 tum", och
// storlekarnas bilder visades aldrig.
async function fetchV3ImageOwners(
  productId: string,
  etikett: (namn: string) => string = swedishChoiceValue,
): Promise<Record<string, string>> {
  const product = await fetchV3ProductRaw(productId);
  if (!product) return {};
  const out: Record<string, string> = {};
  for (const opt of product.options || []) {
    for (const ch of opt?.choicesSettings?.choices || []) {
      const label = ch?.name ? etikett(ch.name) : "";
      if (!label) continue;
      for (const lm of ch?.linkedMedia || []) {
        const url = lm?.image?.url;
        if (!url) continue;
        const k = ownerMediaKey(url);
        if (k && !(k in out)) out[k] = label;
      }
    }
  }
  return out;
}

// Alla kopplingar per bild (lib/variant-bilder.ts, kopplingarPerOption), med
// samma etiketter som fetchV3ImageOwners. Delar det cache:ade V3-anropet.
// Fail-open: {} utan nyckel eller data.
async function fetchV3Kopplingar(
  productId: string,
  etikett: (namn: string) => string = swedishChoiceValue,
): Promise<Kopplingar> {
  const product = await fetchV3ProductRaw(productId);
  if (!product) return {};
  type V3Val = { name?: string; linkedMedia?: { image?: { url?: string } }[] };
  const optioner: { choicesSettings?: { choices?: V3Val[] } }[] = product.options || [];
  return kopplingarPerOption(
    optioner.map((opt) =>
      (opt?.choicesSettings?.choices || []).map((ch) => ({
        etikett: ch?.name ? etikett(ch.name) : "",
        bilder: (ch?.linkedMedia || []).map((lm) => lm?.image?.url || "").filter(Boolean),
      })),
    ),
  );
}

// HELA produktgalleriet från V3 (media.itemsInfo.items). Det publika SDK:t
// (queryProducts) ger en kapad delmängd och mapProduct skär dessutom till 6 —
// så importerade produkter med fler än 6 bilder visade bara 6 på PDP:n trots att
// Wix lagrar alla. fetchV3ProductRaw begär redan `?fields=MEDIA_ITEMS_INFO` och
// är cache:ad per request, så detta delar samma nätverksanrop som pris-/bild-
// hydreringen (ingen extra fetch). Fail-open: saknad nyckel/fält → [].
async function fetchV3Gallery(
  productId: string,
): Promise<{ urls: string[]; alts: Record<string, string>; video: ProduktVideo | null }> {
  const product = await fetchV3ProductRaw(productId);
  const items = product?.media?.itemsInfo?.items ?? [];
  // Deduppa på fil-id (imgKey) — V3 kan lista samma foto i olika transform-params.
  const seen = new Set<string>();
  const out: string[] = [];
  // Wix alt-texter följer med samma svep (image.altText) → PDP-galleriet slipper
  // tomma alt="". Nycklas på fil-id så de överlever dedup/kapning nedströms.
  const alts: Record<string, string> = {};
  for (const it of items) {
    const url = it?.image?.url;
    if (typeof url !== "string" || !url) continue;
    const k = imgKey(url);
    const alt = typeof it?.image?.altText === "string" ? it.image.altText.trim() : "";
    if (alt && !(k in alts)) alts[k] = alt;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(url);
  }
  // Videoposter har ingen image.url och hoppas över ovan; den första spelbara
  // blir galleriets videoruta (lib/produkt-video.ts). Samma cache:ade anrop.
  return { urls: out, alts, video: forstaVideo(items) };
}

function stripHtml(h: string): string {
  return (h || "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapProduct(p: any): Product {
  const mediaItems: any[] = (p.media && p.media.items) || [];
  const gallery: string[] = mediaItems.map((it: any) => it?.image?.url).filter(Boolean);
  const mainMediaImage = p.media && p.media.mainMedia && p.media.mainMedia.image;
  // Wix alt-texter per bild (mediaKey → altText) så galleriet slipper tomma alt="".
  // BEGRÄNSAD till de bilder som faktiskt överlever mappningen (samma 6 som
  // gallery kapas till + huvudbilden): Product-objektet serialiseras i sin helhet
  // till klienten på listsidorna (/alla-produkter, /kategori/*, /sok renderar
  // ~370 produkter), och en okapad karta hade lagt på vikt där ingen läser den.
  // PDP:n fyller ändå på med hela V3-galleriets alt-texter i getProduct.
  const keptImageKeys = new Set(
    [...gallery.slice(0, 6), mainMediaImage?.url].filter(Boolean).map((u: string) => imgKey(u)),
  );
  const imageAlts: Record<string, string> = {};
  for (const it of [...mediaItems, { image: mainMediaImage }]) {
    const url = it?.image?.url;
    const alt = typeof it?.image?.altText === "string" ? it.image.altText.trim() : "";
    if (!url || !alt) continue;
    const k = imgKey(url);
    if (k && keptImageKeys.has(k) && !(k in imageAlts)) imageAlts[k] = alt;
  }
  const specsSection = ((p.additionalInfoSections) || []).find((s: any) => /specifikation/i.test(s.title || ""));
  const firstP = (p.description || "").match(/<p[^>]*>([\s\S]*?)<\/p>/i);
  // label är endast för VISNING (cart/PDP matchar på v.id, inte på texten), så
  // vi översätter varje choice-värde till svenska direkt här. Se lib/option-i18n.
  const variants = ((p.variants) || [])
    .map((v: any) => ({
      id: v._id,
      label: Object.values(v.choices || {}).map((x: any) => swedishChoiceValue(String(x))).join(" / ") || "Standard",
    }))
    .filter((v: any) => v.id);
  // Pris-spann → "Från X kr" på kort/listor när varianter har OLIKA pris.
  // queryProducts() lämnar p.priceRange tomt ({}) för de allra flesta produkter
  // (bara ~10 % har den ifylld) — så vi härleder spannet PRIMÄRT från varianternas
  // egna priser (variant.priceData, alltid med i listfrågan) och faller tillbaka
  // på priceRange bara om inga variantpriser finns. Annars (min === max eller
  // inga varianter) visas det vanliga priset. Defensivt: degraderar utan fel.
  const variantPrices: number[] = ((p.variants) || [])
    .map((v: any) => {
      const pd = v?.variant?.priceData;
      if (!pd) return null;
      return typeof pd.discountedPrice === "number" ? pd.discountedPrice
        : typeof pd.price === "number" ? pd.price : null;
    })
    .filter((x: number | null): x is number => typeof x === "number");
  const pr = p.priceRange || {};
  let minV: number | null = null;
  let maxV: number | null = null;
  if (variantPrices.length > 0) {
    minV = Math.min(...variantPrices);
    maxV = Math.max(...variantPrices);
  } else {
    minV = typeof pr.minValue === "number" ? pr.minValue : null;
    maxV = typeof pr.maxValue === "number" ? pr.maxValue : null;
  }
  const hasRange = minV != null && maxV != null && minV < maxV;
  const pid = p._id || p.id || "";
  // Kuraterad Wix-SEO ur seoData.tags (samma struktur i Stores V1/V3): en
  // <title>-tagg + en <meta name="description">. Vi använder dem BARA när de är
  // manuellt satta (seoTitle skiljer sig från rånamnet) — då är de korta och
  // Google-anpassade. Icke-kuraterade produkter har seoTitle === name → vi låter
  // dem falla tillbaka på dagens name/blurb-beteende (ingen regression).
  const seoTags: any[] = (p.seoData && p.seoData.tags) || [];
  const seoTitleTag = seoTags.find((t) => t && t.type === "title");
  const seoDescTag = seoTags.find((t) => t && t.type === "meta" && t.props && t.props.name === "description");
  const rawSeoTitle = seoTitleTag && typeof seoTitleTag.children === "string" ? seoTitleTag.children.trim() : "";
  const rawSeoDesc = seoDescTag && seoDescTag.props && typeof seoDescTag.props.content === "string" ? seoDescTag.props.content.trim() : "";
  const curatedSeoTitle = rawSeoTitle && rawSeoTitle !== (p.name || "") ? rawSeoTitle : undefined;
  const curatedSeoDesc = curatedSeoTitle && rawSeoDesc ? rawSeoDesc : undefined;
  return {
    id: pid,
    // Skapelse-ordning: numericId (auto-ökande heltal, schema-konsekvent över
    // ALLA produkter) → createdDate-parse → 0. Används av sortByNewest.
    createdAt: Number(p.numericId) || Date.parse(p.createdDate || p._createdDate || "") || 0,
    updatedAt: Date.parse(p.updatedDate || p._updatedDate || p.lastUpdated || "") || 0,
    imageScore: imageScoreOf(pid),
    imageFlags: imageRecordOf(pid)?.flags ?? [],
    popularity: 0, // fylls i av fetchProducts (getSoldUnits) — 0 tills dess

    variants,
    collectionIds: p.collectionIds || [],
    name: p.name || "",
    slug: p.slug || "",
    price: (p.price && p.price.formatted && (p.price.formatted.discountedPrice || p.price.formatted.price)) || "",
    currency: (p.price && p.price.currency) || "SEK",
    priceNum: (p.price && (p.price.discountedPrice ?? p.price.price)) || 0,
    originalPrice: (p.price && p.price.discountedPrice != null && p.price.discountedPrice < p.price.price) ? (p.price.formatted?.price || "") : "",
    onSale: !!(p.price && p.price.discountedPrice != null && p.price.discountedPrice < p.price.price),
    priceFrom: hasRange && minV != null ? minV.toFixed(2).replace(".", ",") + "kr" : "",
    // Råa tal vid sidan av Wix färdigformaterade strängar. Strängarna behålls
    // orörda — feed-parsern i app/api/feed/products.xml läser dem — men det som
    // VISAS formateras från talen med formatPrice(), så butiken skriver
    // "1 369 kr" i stället för Wix "1369,00kr".
    priceFromNum: hasRange && minV != null ? minV : undefined,
    // Kortet säger bara "Från". Det högsta behövs i märkningen (lib/seo/item-list.ts).
    priceToNum: hasRange && maxV != null ? maxV : undefined,
    originalPriceNum:
      p.price && p.price.discountedPrice != null && p.price.discountedPrice < p.price.price ? p.price.price : undefined,
    hasRange,
    img: (p.media && p.media.mainMedia && p.media.mainMedia.image && p.media.mainMedia.image.url) || gallery[0] || "",
    gallery: gallery.slice(0, 6),
    film: filmForGoogle(mediaItems),
    imageAlts,
    blurb: clipText(stripHtml(firstP ? firstP[1] : p.description || ""), 220),
    specs: clipText(stripHtml(specsSection ? specsSection.description : ""), 400),
    spec: lasSpec(String(p.name ?? ""), String(p.description ?? "")),
    seoTitle: curatedSeoTitle,
    seoDescription: curatedSeoDesc,
    inStock: !!(p.stock && p.stock.inStock),
    stockQuantity: (p.stock && typeof p.stock.quantity === "number") ? p.stock.quantity : undefined,
    ribbon: (p.ribbon && (typeof p.ribbon === "string" ? p.ribbon : p.ribbon.name)) || undefined,
  };
}

// Per-choice variant data för variant-pickern. Tre rendering-lägen i productview:
//   1. Bild-cirklar — när varje choice har en bild (ch.media). Föredraget.
//   2. Färg-swatcher — fallback när option heter "Färg"/"Color" men bild saknas.
//   3. Text-pills — sista fallback (storlek/material/etc).
//
// OBS: Wix V1-katalogen HAR per-choice-bilder för i stort sett alla produkter,
// men @wix/stores-SDK:ns listfråga (queryProducts) släpper choice.media (och det
// anonyma/publika API:t exponerar inte kopplingen variant→bild). Därför hydrerar
// getProduct() bilderna från en statisk fil (data/variant-images.json) som är
// exporterad en gång via autentiserat admin-API — ingen WIX_API_TOKEN behövs i
// storefronten (se optionsForProduct). Funktionen accepterar både SDK-shape
// (variant._id) och REST-shape (variant.id) så den fungerar för båda källorna.
function extractOptions(raw: any): Product["options"] {
  const opt = (raw.productOptions || [])[0];
  if (!opt || (opt.choices || []).length < 2) return null;
  const isColor = /färg|color|kulör/i.test(opt.name || "");
  const variants = raw.variants || [];
  const choices = (opt.choices || []).map((ch: any) => {
    const v = variants.find((vv: any) => vv.choices?.[opt.name] === ch.value);
    const pd = v?.variant?.priceData;
    const onSale = pd && pd.discountedPrice != null && pd.discountedPrice < pd.price;
    return {
      label: ch.value,
      image: ch.media?.mainMedia?.image?.url || ch.media?.items?.[0]?.image?.url || "",
      color: isColor ? colorOf(ch.value) : "",
      variantId: v?._id || v?.id || "",
      price: pd?.formatted?.discountedPrice || pd?.formatted?.price || "",
      priceNum: (pd && (pd.discountedPrice ?? pd.price)) || 0,
      originalPrice: onSale ? (pd.formatted?.price || "") : "",
    };
  }).filter((c: any) => c.variantId); // kräver inte längre image — kan vara color eller text
  return choices.length >= 2 ? { name: opt.name, choices } : null;
}

// Statisk variant→bild-mappning (data/variant-images.json), exporterad en gång via
// autentiserat Wix-admin-API. Förberäknas till slug → (choice-värde → bild-URL).
type VariantImageFile = {
  products: Record<string, { options: { name: string; choices: { value: string; image: string | null }[] }[] }>;
};
const variantImageBySlug: Record<string, Record<string, string>> = (() => {
  const out: Record<string, Record<string, string>> = {};
  const all = (variantImages as VariantImageFile).products || {};
  for (const [slug, entry] of Object.entries(all)) {
    const m: Record<string, string> = {};
    for (const o of entry.options || []) {
      for (const c of o.choices || []) {
        if (c.image && !m[c.value]) m[c.value] = c.image;
      }
    }
    out[slug] = m;
  }
  return out;
})();

// Hydrerar per-choice-bilder från den statiska mappningen så variant-pickern kan
// köra bild-läge utan WIX_API_TOKEN. Strikt additivt: saknas produkten i mappen
// (eller ett choice-värde), faller vi tillbaka på SDK-objektets options
// (färg-swatch-/text-läget) → ingen regression.
function optionsForProduct(slug: string, sdkItem: any): Product["options"] {
  const opts = extractOptions(sdkItem);
  if (!opts) return null;
  const imgByValue = variantImageBySlug[slug];
  if (imgByValue) {
    for (const ch of opts.choices) {
      if (!ch.image && imgByValue[ch.label]) ch.image = imgByValue[ch.label];
    }
  }
  return opts;
}

let productsPromise: Promise<Product[]> | null = null;
// Katalogen som den här instansen senast fick färdig (katalogenLaddad).
let laddadKatalog: Product[] | null = null;
// När instansens katalog började hämtas (ms). 0 = aldrig. Se getProductsFarska.
let katalogHamtad = 0;
// En förnyelse åt gången: flödena och sitemapen kan byggas samtidigt.
let fornyelse: Promise<Product[]> | null = null;

// Nödkatalogen products.json är en minimal, GAMMAL snapshot (3 produkter i ett
// äldre schema utan id/createdAt/collectionIds/imageScore). Den släpptes förr in
// rå via en `as Product[]`-cast — och när Wix låg nere 2026-08-01/02 kraschade
// varje yta som rörde de saknade fälten: sortByNewest föll på id.localeCompare
// (3 051 serverfel, 70 besökare fick 500 på /alla-produkter och startsidans
// revalidering) och produktfeeden på collectionIds.map. Alltså: reservvägen som
// finns för att hålla sajten uppe under ett Wix-avbrott var det som fällde den.
// Normalisera därför till KOMPLETT Product-form — tsc tvingar varje
// obligatoriskt fält, så en framtida typutökning bryter bygget här i stället
// för att krascha i produktion — och släpp aldrig igenom en post utan slug+bild.
const FALLBACK_PRODUCTS: Product[] = (local as Array<Record<string, unknown>>)
  .map((p): Product => ({
    id: String(p.id || `local-${String(p.slug ?? "")}`),
    variants: [],
    collectionIds: [],
    name: String(p.name ?? ""),
    slug: String(p.slug ?? ""),
    createdAt: 0,
    updatedAt: 0,
    price: String(p.price ?? ""),
    currency: String(p.currency ?? "SEK"),
    priceNum: Number(p.priceNum) || 0,
    img: String(p.img ?? ""),
    gallery: Array.isArray(p.gallery) ? (p.gallery as string[]).filter((g) => typeof g === "string") : [],
    blurb: String(p.blurb ?? ""),
    specs: String(p.specs ?? ""),
    inStock: p.inStock !== false,
    imageScore: 0,
    imageFlags: [],
    popularity: 0,
  }))
  .filter((p) => p.slug && p.img);

// Kataloger som inte är hela sanningen: reservlistan och en kapad hämtning.
// En sida som byggs på en sådan (tom meny, inga liknande produkter) får bara
// leva fem minuter, inte produktsidans dygn — se getProducts.
const DEGRADERADE = new WeakSet<Product[]>([FALLBACK_PRODUCTS]);

/** Sant för reservlistan och en kapad hämtning. Varukorgens förslag sparar
 *  inget underlag byggt på en sådan katalog (lib/kundvagn-underlag.ts). */
export function katalogenArDegraderad(lista: Product[]): boolean {
  return DEGRADERADE.has(lista);
}

/** Har den här instansen redan hela katalogen i minnet? Då bygger sidhuvudet
 *  menyn ur den; annars läser det den färdiga menyn och väntar inte in de
 *  21–34 sekunderna (lib/sidhuvud-data.ts). */
export function katalogenLaddad(): boolean {
  return laddadKatalog !== null && !DEGRADERADE.has(laddadKatalog);
}

async function fetchProducts(): Promise<Product[]> {
  if (!wix) return FALLBACK_PRODUCTS;
  const start = Date.now();
  // Försäljningen och färgvalen beror inte på sidorna, så de hämtas medan
  // sidorna hämtas i stället för efter (färgfrågan är ett tiotal V3-sidor i rad).
  // De startar först när en sida har svarat: svarar inte Wix ska de inte fråga
  // heller, eftersom de cachar ett misslyckat svar som tomt i 30 minuter. Felen
  // fångas direkt, så att en avvisning aldrig blir ohanterad om sidorna kastar.
  const sidovagnar: {
    salda?: Promise<Map<string, number> | null>;
    farger?: Promise<[Map<string, string[]>, Map<string, Record<string, string>>] | null>;
  } = {};
  const startaSidovagnar = () => {
    if (sidovagnar.salda) return;
    sidovagnar.salda = Promise.resolve().then(() => getSoldUnits()).catch(() => null);
    sidovagnar.farger = Promise.all([getProductColors(), getProductColorImages()]).catch(() => null);
  };
  try {
    // EN KORT SIDA ÄR INTE SAMMA SAK SOM SISTA SIDAN (Leonards rapport
    // 2026-08-16). Loopen bröt förr på `items.length < limit`, så en enda
    // degraderad sida kapade katalogen tyst: uppmätt 716 av 778 produkter på
    // /alla-produkter — sju hela sidor plus en som gav 16 i stället för 78, och
    // 62 produkter försvann ur butiken utan ett enda felmeddelande. Sitemapen,
    // byggd vid en komplett hämtning, listade dem fortfarande.
    //
    // Nu hämtas en kort sida om, och är den fortfarande kort blir raderna färre
    // än Wix totalantal, så att katalogen inte cachas (längre ned).
    //
    // FLERA SIDOR ÅT GÅNGEN SEDAN 2026-10-21 (lib/katalog-sidor.ts). En sida i
    // taget tog 61–75 s per kallstart. Det stoppade morgonmejlet (60 s) och gjorde
    // auktionens varor långsamma i över en minut efter prisbytet. Sex åt gången
    // tog 10–13 s mot skarpa Wix, med samma 5 064 produkter i samma ordning.
    //
    // TAKET VAR 40 SIDOR = 4 000 PRODUKTER, och det var en tickande bomb.
    // Mätt mot Wix 2026-08-28: 3 658 produkter i katalogen (946 synliga plus
    // 2 712 dolda Aosom-produkter som väntar på publicering). Publiceras de
    // ligger butiken 342 produkter från gränsen — och en katalog som växer
    // förbi taket kapas TYST, precis det som hände 2026-08-16 när 62 produkter
    // försvann ur butiken utan ett enda felmeddelande.
    //
    // Nu är taket bara en rundgångsspärr, inte en katalogbegränsning
    // (KATALOG_MAX_SIDOR), och slår hämtningen ändå i taket loggas det som ett
    // FEL i stället för att tyst servera en halv katalog.
    const hamtning = await hamtaKatalogSidor<any>(async (skip, limit) => {
      const res: any = await (wix as any).products.queryProducts().limit(limit).skip(skip).find();
      startaSidovagnar();
      return { items: res.items || [], totalCount: typeof res.totalCount === "number" ? res.totalCount : null };
    });
    const sidtid = Date.now() - start;
    const all = hamtning.items;
    const rapporteratTotalt = hamtning.rapporteratTotalt;
    if (hamtning.slogITaket) {
      console.error(
        `[wix] SIDTAKET SLOG I: hämtade ${all.length} produkter på ${hamtning.sidor} sidor utan att nå slutet `
          + `(totalCount=${rapporteratTotalt ?? "okänt"}). Katalogen kan vara kapad — höj KATALOG_MAX_SIDOR.`,
      );
    }
    const mapped = all.filter((p) => p.visible !== false).map(mapProduct).filter((p) => p.img);
    // Dedupe by product id. After the V3 restructure a product belongs to a main
    // category AND 1–3 subcategories; the catalog query can also return overlapping
    // pages. Collapsing to one entry per id here is the single source of truth, so
    // every downstream list (/butik, /alla-produkter, /kategori, home) renders each
    // product exactly once without each page repeating its own dedupe.
    const byId = new Map<string, Product>();
    for (const p of mapped) if (p.id && !byId.has(p.id)) byId.set(p.id, p);
    const unique = [...byId.values()];
    // Kom försäljningen och färgvalen hem? Bara en sådan katalog sparas som
    // kopia (lib/katalog-kopia.ts): utan dem saknar listorna popularitet och
    // färgfilter, och det ska inte spridas till andra instanser.
    let sidovagnarHela = true;
    // Popularitet (verkliga ordrar, 90 d) → "Populärast"/"Rekommenderat".
    // Fail-open: otillgänglig orderdata → alla 0 (sorteringen faller på nyhet).
    try {
      const sold = await sidovagnar.salda;
      if (!sold) sidovagnarHela = false;
      if (sold?.size) for (const p of unique) p.popularity = sold.get(p.id) ?? 0;
    } catch { sidovagnarHela = false; /* popularitet får aldrig fälla produktlistan */ }
    // Färgval (V3-sidovagn) → färgfiltret på listsidorna. Samma fail-open:
    // uteblir datan renderas facetten helt enkelt inte.
    try {
      const farger = await sidovagnar.farger;
      if (!farger) sidovagnarHela = false;
      if (farger) {
        const [colors, fargBilder] = farger;
        if (colors.size) for (const p of unique) {
          const keys = colors.get(p.id);
          if (keys?.length) p.colors = keys;
          const bild = fargBilder.get(p.id);
          if (bild) p.fargBild = bild;
        }
      }
    } catch { sidovagnarHela = false; /* färger får aldrig fälla produktlistan */ }
    // Reserv: färgen ur produktnamnet. Bara ~130 produktgrupper har färg som
    // variantval, men namnen bär den för över tusen ("…i beige sammet",
    // "…– svart"). Variantvalen vinner alltid: de är kompletta, medan namnet
    // bara nämner en av färgerna på en vara som finns i flera.
    for (const p of unique) {
      if (p.colors?.length) continue;
      const keys = colorKeysFromName(p.name);
      if (keys.length) p.colors = keys;
    }
    // Tiderna står i raden sedan 2026-10-21: så syns en kallstart utan att räkna
    // fram den ur begärans id. "allt" är sidorna plus försäljningen och
    // färgvalen. På förhandsversionen 2026-10-21 var färgvalen klara sist, och
    // hela hämtningen tog 17–19 s.
    console.log(
      `[wix] live products loaded: ${unique.length}${unique.length !== mapped.length ? ` (deduped from ${mapped.length})` : ""}`
        + ` — ${hamtning.sidor} sidor på ${(sidtid / 1000).toFixed(1)} s, allt på ${((Date.now() - start) / 1000).toFixed(1)} s`
        + (hamtning.omforsok ? `, ${hamtning.omforsok} omförsök` : "")
        + (hamtning.kortaSidor ? `, ${hamtning.kortaSidor} korta sidor` : ""),
    );
    // CACHA ALDRIG EN KAPAD KATALOG. productsPromise lever hela lambdans
    // livstid, så en degraderad hämtning frös förr det lägre antalet tills
    // instansen återvanns — och eftersom kategorimenyn byggs ur samma lista
    // kunde den samtidigt tappa kategorier. Rapporterar API:t ett totalantal
    // och vi fick färre: släpp cachen så nästa request hämtar om.
    if (rapporteratTotalt !== null && all.length < rapporteratTotalt) {
      console.error(
        `[wix] KAPAD produkthämtning: fick ${all.length} av ${rapporteratTotalt} `
          + "— cachar INTE, nästa request försöker igen.",
      );
      productsPromise = null;
      DEGRADERADE.add(unique);
    }
    // Bara en hel katalog blir kopia för nästa nya instans (lib/katalog-kopia.ts).
    if (unique.length && !DEGRADERADE.has(unique) && sidovagnarHela) sparaKopianIBakgrunden(unique, start);
    return unique.length ? unique : FALLBACK_PRODUCTS;
  } catch (e) {
    console.error("[wix] live fetch failed, using local fallback:", (e as Error).message);
    productsPromise = null; // allow retry on a later request
    return FALLBACK_PRODUCTS;
  }
}

/**
 * Sparar katalogen som kopia efter svaret (waitUntil håller funktionen vid liv
 * tills sparningen är klar; utanför en förfrågan, som i bygget, går den ändå).
 * `byggd` är när hämtningen från Wix började.
 */
function sparaKopianIBakgrunden(lista: Product[], byggd: number): void {
  const t0 = Date.now();
  const sparning = sparaKatalogKopia(lista, byggd).then((s) => {
    if (s?.status === "sparad") {
      console.log(`[katalog] kopian sparad: ${lista.length} varor, ${(s.gzByte / 1e6).toFixed(1)} MB i ${s.delar} delar på ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    } else if (!s) {
      console.warn("[katalog] kopian sparades inte; nästa hela hämtning försöker igen");
    }
  });
  try {
    waitUntil(sparning);
  } catch {
    /* utanför en förfrågan: sparningen går ändå */
  }
}

/** En vara ur kopian har de fält som listorna och sorteringen läser. */
function arProdukt(x: unknown): x is Product {
  if (!x || typeof x !== "object") return false;
  const p = x as Record<string, unknown>;
  return (
    typeof p.id === "string" && p.id.length > 0 &&
    typeof p.slug === "string" && p.slug.length > 0 &&
    typeof p.name === "string" &&
    typeof p.img === "string" && p.img.length > 0 &&
    typeof p.price === "string" &&
    typeof p.priceNum === "number" &&
    typeof p.inStock === "boolean" &&
    typeof p.createdAt === "number" &&
    typeof p.updatedAt === "number" &&
    typeof p.popularity === "number" &&
    typeof p.imageScore === "number" &&
    Array.isArray(p.gallery) &&
    Array.isArray(p.collectionIds) &&
    Array.isArray(p.variants) &&
    Array.isArray(p.imageFlags)
  );
}

/** Kopians varor som Product, när varje vara har formen. Annars null och katalogen hämtas från Wix. */
function produkterUrKopia(k: Kopia | null): { lista: Product[]; byggd: number } | null {
  if (!k) return null;
  if (!k.lista.every(arProdukt)) {
    console.warn("[katalog] kopian har varor utan de fält listorna läser och används inte. Katalogen hämtas från Wix.");
    return null;
  }
  return { lista: k.lista, byggd: k.byggd };
}

function franKopian(k: { lista: Product[]; byggd: number }, t0: number, hur: string): Product[] {
  // Katalogens ålder är kopians: getProductsFarska hämtar om när den är för gammal.
  katalogHamtad = k.byggd;
  console.info(
    `[katalog] ny instans: katalogen lästes ur kopian${hur} (${k.lista.length} varor, byggd för `
      + `${Math.round((Date.now() - k.byggd) / 60000)} min sedan, ${((Date.now() - t0) / 1000).toFixed(1)} s) i stället för att hämtas från Wix`,
  );
  return k.lista;
}

/**
 * En ny instans katalog (lib/katalog-kopia.ts, mätt 2026-12-02: 93 Wix-anrop
 * och 33 s): först kopian, sedan en annan instans pågående hämtning, sist Wix
 * själv. Förnyelsen (farskEllerBehallen) går alltid till Wix.
 */
async function hamtaKatalog(): Promise<Product[]> {
  if (!wix) return FALLBACK_PRODUCTS;
  const t0 = Date.now();
  const kopia = produkterUrKopia(await lasKatalogKopia());
  if (kopia) return franKopian(kopia, t0, "");
  // En annan instans hämtar redan: vänta på dess kopia i stället för att
  // fråga Wix samtidigt (stormen efter en deploy, lib/hel-katalog.ts).
  const startad = await pagaendeHamtning();
  if (startad !== null) {
    console.info(`[katalog] en annan instans hämtar katalogen sedan ${Math.round((Date.now() - startad) / 1000)} s; väntar på dess kopia`);
    const vantad = produkterUrKopia(await vantaPaKatalogKopia(startad));
    if (vantad) return franKopian(vantad, t0, " efter väntan");
    console.info(`[katalog] ingen kopia kom på ${((Date.now() - t0) / 1000).toFixed(1)} s; hämtar själv från Wix`);
  }
  await markeraHamtning();
  const lista = await fetchProducts();
  // Föll hämtningen ska ingen vänta på den.
  if (DEGRADERADE.has(lista)) await slappHamtning();
  return lista;
}

// Promise-cached so concurrent callers (page + header) share ONE request, not parallel ones.
// React cache() adds per-request memoisation on top of the module-level promise — harmless
// here (the module cache short-circuits the body) but makes the dedupe semantics explicit.
//
// ☠️ EN DEGRADERAD KATALOG FÅR INTE LEVA ETT DYGN PÅ EN SIDA. Hämtningen sker
// en gång per instans, så felet syns bara i den request som gjorde den — men
// varje sida som byggs på reservlistan eller en kapad lista (tom meny, inga
// liknande produkter, fel brödsmulor) hade annars cachats i produktsidans
// dygn. Kollen görs därför på VÄRDET, i varje anropares rendering.
export const getProducts = cache(async (): Promise<Product[]> => {
  if (!productsPromise) {
    // Kopian sätter katalogHamtad till sin egen ålder när den läses.
    katalogHamtad = Date.now();
    productsPromise = hamtaKatalog();
  }
  const lista = await productsPromise;
  laddadKatalog = lista;
  if (DEGRADERADE.has(lista)) await kortLivslangd();
  return lista;
});

/**
 * Kastar när listan är reservkatalogen eller en kapad hämtning. Se
 * lib/hel-katalog.ts för mätningen och skälet.
 */
export function kravHelKatalog(lista: Product[], vad: string): Product[] {
  return kravHel(lista, DEGRADERADE.has(lista), vad);
}

/**
 * Katalogen för en LISTSIDA: hel, eller ett fel.
 *
 * ☠️ En kategorisida, /butik, startsidan och de andra sidorna vars innehåll ÄR
 * katalogen läser den här och aldrig getProducts(). På reservkatalogen blev en
 * kategori tom och fick noindex, och den tomma sidan ersatte den hela i cachen
 * (mätt 2026-11-11, lib/hel-katalog.ts). Kastar ombyggnaden behåller Next den
 * förra sidan.
 *
 * Produktsidan, sidhuvudet och varukorgen läser getProducts() som förut: de
 * ska fungera också på reservlistan.
 */
export const getHelaKatalogen = cache(async (): Promise<Product[]> =>
  kravHelKatalog(await getProducts(), "En listsida"),
);

/**
 * Katalogen, högst `maxAlderMs` gammal. För det som byggs i bakgrunden:
 * flödena, sitemapen och sökindexet.
 *
 * ☠️ getProducts() håller katalogen så länge instansen lever. Ett flöde som
 * byggs om varje timme på en instans som levt ett dygn fick därför gårdagens
 * priser och saknade dagens nya varor (mätt 2026-11-10, lib/katalog-alder.ts).
 * Här hämtas katalogen om när den är för gammal, och den nya listan ersätter
 * instansens, så att också sidorna på samma instans får den.
 *
 * Anroparen VÄNTAR på hämtningen (10–25 s). Använd den därför aldrig på en
 * sidas väg: en kund ska inte vänta på katalogen. Faller hämtningen, eller blir
 * den kapad, behålls den gamla hela katalogen och nästa anrop försöker igen.
 */
async function farskEllerBehallen(maxAlderMs: number): Promise<Product[]> {
  const nuvarande = await getProducts();
  if (!forGammal(katalogHamtad, Date.now(), maxAlderMs)) return nuvarande;
  if (!fornyelse) {
    fornyelse = (async () => {
      const gammal = productsPromise;
      const gamlaKategorier = collectionsPromise;
      const alder = Math.round((Date.now() - katalogHamtad) / 60000);
      try {
        // fetchProducts släpper modulens katalog när hämtningen faller eller
        // blir kapad. Här finns en hel gammal lista att falla tillbaka på.
        const ny = await fetchProducts();
        if (!behallNy(DEGRADERADE.has(ny))) {
          productsPromise = gammal;
          console.warn(`[wix] katalogen var ${alder} min gammal men förnyelsen blev inte hel. Den gamla behålls, nästa bygge försöker igen.`);
          return nuvarande;
        }
        productsPromise = Promise.resolve(ny);
        katalogHamtad = Date.now();
        laddadKatalog = ny;
        // Kategorierna räknas ur katalogen (antal per kategori, vilka som syns).
        // Blir de tomma är det ett fel: behåll de gamla.
        const nyaKategorier = await fetchCollections();
        collectionsPromise = nyaKategorier.length > 0 ? Promise.resolve(nyaKategorier) : gamlaKategorier;
        console.log(`[wix] katalogen förnyad efter ${alder} min: ${nuvarande.length} → ${ny.length} produkter, ${nyaKategorier.length} kategorier`);
        return ny;
      } catch (e) {
        productsPromise = gammal;
        console.error("[wix] katalogens förnyelse föll, den gamla behålls:", (e as Error).message);
        return nuvarande;
      } finally {
        fornyelse = null;
      }
    })();
  }
  return fornyelse;
}

/**
 * ☠️ ALDRIG RESERVKATALOGEN I ETT FLÖDE ELLER I SITEMAPEN. Förnyelsen ovan
 * behåller en hel gammal lista när den nya inte blir hel. Men en ny instans
 * vars FÖRSTA hämtning föll har ingen gammal lista, bara reservkatalogen: 413
 * gamla produkter. Ett flöde byggt på den hade fått läsaren att ta bort resten
 * av sortimentet. Då kastar vi: flödena svarar 503 som inte sparas, och
 * sitemapen och sökindexet behåller sin förra version (lib/hel-katalog.ts).
 */
export async function getProductsFarska(maxAlderMs: number = KATALOG_FARSK_MS): Promise<Product[]> {
  return kravHelKatalog(await farskEllerBehallen(maxAlderMs), "Flöden, sitemap och sökindex");
}

/**
 * Bara huvudbild och galleri för en produkt, direkt från Wix — ETT uppslag.
 *
 * För produktkortens extrabilder (/api/kort-galleri/nya). getProduct gör sex
 * V3-anrop efter varandra (varianter, färgbilder, fullt galleri …) som kortet
 * inte behöver: uppmätt 38 s på en kall instans mot 0,2 s varm. Kortet visar
 * högst sex bilder, och mapProducts galleri bär sex.
 */
export async function getProductImages(slug: string): Promise<Pick<Product, "img" | "gallery"> | undefined> {
  if (!wix) return undefined;
  try {
    const res: any = await (wix as any).products.queryProducts().eq("slug", slug).limit(1).find();
    const item = res.items?.[0];
    if (!item) return undefined;
    const p = mapProduct(item);
    return { img: p.img, gallery: p.gallery };
  } catch (e) {
    console.warn(`[products] getProductImages(${slug}) föll:`, (e as Error).message);
    return undefined;
  }
}

/**
 * Aktuellt pris och lagerstatus för NÅGRA produkter, direkt från Wix: EN fråga
 * per hundra fynd (getProdukterForSluggar), inte en per fynd.
 *
 * För Fyndauktionen. getProducts() håller katalogen i modulen så länge
 * instansen lever, men auktionspriset byts varje timme: en varm instans visade
 * då förra timmens pris på kortet medan nedräkningen gick vidare.
 * Saknas en produkt, eller fallerar frågan två gånger, utelämnas den; anroparen
 * faller då tillbaka på katalogen.
 *
 * ☠️ Förut ställdes en fråga per fynd, alla samtidigt: 100 frågor till Wix vid
 * varje sidbygge med Black Weeks 100 fynd (en obegränsad fan-out, CLAUDE.md).
 * Wix svarar på 100 adresser i en fråga (MAX_SLUGGAR_PER_UPPSLAG, kontrollerat
 * mot butiken 2026-11-26: tre fynd och en påhittad adress gav exakt de tre).
 */
export async function getFreshPrices(
  slugs: string[],
): Promise<Map<string, Pick<Product, "priceNum" | "inStock">>> {
  const out = new Map<string, Pick<Product, "priceNum" | "inStock">>();
  if (!wix || slugs.length === 0) return out;
  const unika = [...new Set(slugs.filter(Boolean))];
  const bitar: string[][] = [];
  for (let i = 0; i < unika.length; i += MAX_SLUGGAR_PER_UPPSLAG) bitar.push(unika.slice(i, i + MAX_SLUGGAR_PER_UPPSLAG));
  await Promise.all(
    bitar.map(async (bit) => {
      const fraga = () => getProdukterForSluggar(bit);
      let hittade: Product[];
      try {
        hittade = await fraga().catch(fraga);
      } catch (e) {
        console.warn(`[products] getFreshPrices: frågan om ${bit.length} fynd föll två gånger:`, (e as Error).message);
        return;
      }
      const efterfragade = new Set(bit);
      for (const p of hittade) {
        if (efterfragade.has(p.slug) && p.priceNum > 0) out.set(p.slug, { priceNum: p.priceNum, inStock: p.inStock });
      }
    }),
  );
  return out;
}

/**
 * Byter valens visningsetiketter och namn mot svenska. Körs sist, efter all
 * matchning på de engelska råvärdena (variant-id, färg, bilder). Wix låser
 * choice-värdena, så detta är enda säkra vägen att visa svenska. Se
 * lib/option-i18n.
 */
function svenskaValnamn(options: NonNullable<Product["options"]>): void {
  for (const ch of options.choices) ch.label = swedishChoiceValue(ch.label);
  options.name = swedishOptionName(options.name);
}

/**
 * Produktens grund ur Wix: SDK-raden, priset per variant och valen (en axel
 * eller flera) ur V3. Utan bilderna och utan katalogens reserv. Delas av
 * produktsidan (getProduct, som lägger på bilderna, galleriet och de svenska
 * valnamnen) och kontaktformuläret (getKontaktProdukt). Null när ingen synlig
 * produkt har slugen; kastar när Wix felar.
 */
async function produktGrund(slug: string): Promise<{ prod: Product; item: any } | null> {
  const res: any = await (wix as any).products.queryProducts().eq("slug", slug).limit(1).find();
  const item = res.items?.[0];
  if (!item) return null;
  const prod = mapProduct(item);
  prod.options = optionsForProduct(slug, item);
  // Länkarna i texten går till /produkt/<slug>, inte till Wix adressform som
  // omdirigeras (lib/interna-lankar.ts).
  prod.descriptionHtml = rattaProduktlankar(item.description || "", (slug) => GAMLA_WIX_SLUGGAR.has(slug));
  // Per-variant PRIS (+ variant-id/bild) autentiserat från V3. Det publika
  // SDK:t (queryProducts) släpper variantpriserna för V3 → annars visas
  // baspriset för ALLA storleksvarianter (bug: 2 L och 30 L fick samma pris).
  // Bygger options om SDK:t inte gav dem; annars överlagras priset på matchande
  // val (rå-etikett, FÖRE svensk-översättningen nedan). Fail-open.
  //
  // V3-raden hämtas EN gång och tolkas här. React cache() delar hämtningen
  // inne i en sidrendering, men inte i en route handler (kontaktrutterna), där
  // envariant- och flerdimensionsvägen annars hämtade samma produkt var för sig.
  const v3 = await fetchV3ProductRaw(prod.id);
  // Märket står i samma V3-rad (brand.name). Produktsidan hämtade förut hela
  // katalogens märkeskarta för att slå upp det, ca 20 anrop som gav Wix 429
  // (lib/varumarken-svep.ts). Saknas raden blir det Fyndplats, som förut.
  const marke = markeUrV3(v3);
  if (marke) prod.marke = marke;
  const v3v = v3 ? v3VariantData(v3) : null;
  if (v3v) {
    const isColorOpt = /färg|color|kulör/i.test(v3v.optionName);
    const buildChoices = () =>
      v3v.choices.map((c) => ({
        label: c.label,
        image: c.image,
        color: isColorOpt ? colorOf(c.label) : "",
        variantId: c.variantId,
        price: c.price,
        priceNum: c.priceNum,
        originalPrice: c.originalPrice,
        inStock: c.inStock,
      }));
    if (!prod.options) {
      prod.options = { name: v3v.optionName, choices: buildChoices() };
    } else {
      const byLabel: Record<string, (typeof v3v.choices)[number]> = {};
      for (const c of v3v.choices) byLabel[c.label] = c;
      let matched = 0;
      for (const ch of prod.options.choices) {
        const c = byLabel[ch.label];
        if (!c) continue;
        matched++;
        ch.price = c.price;
        ch.priceNum = c.priceNum;
        ch.originalPrice = c.originalPrice;
        ch.inStock = c.inStock;
        if (!ch.variantId) ch.variantId = c.variantId;
        if (!ch.image) ch.image = c.image;
      }
      // Namnen matchade inte (SDK-värde ≠ V3-namn) → bygg från V3 (auktoritativt).
      if (matched === 0) prod.options = { name: v3v.optionName, choices: buildChoices() };
    }
  } else {
    // Multi-axel (Färg × Storlek): det publika SDK:t ger bara FÖRSTA axeln →
    // kund kunde inte välja t.ex. storlek och alla kombinationer visade
    // baspriset. Bygg ALLA axlar + en variant-tabell ur V3 (auktoritativ).
    // V3-namnen är redan svenska (importen skriver svenska) → ingen extra
    // översättning (bevarar distinkta namn). prod.options nollas så PDP:n
    // använder per-axel-vägen i stället för SDK:ns enda (buggiga) axel.
    const multi = v3 ? v3MultiVariantData(v3) : null;
    if (multi) {
      prod.variantAxes = multi.axes.map((ax) => {
        const isColorOpt = /färg|color|kulör/i.test(ax.name);
        return {
          name: ax.name,
          choices: ax.choices.map((c) => ({
            label: c.label,
            image: c.image,
            color: isColorOpt ? colorOf(c.label) : "",
          })),
        };
      });
      prod.variantTable = multi.table;
      prod.options = null;
    }
  }
  return { prod, item };
}

// Per-request dedup: if two RSCs on the same product page both call getProduct(slug),
// React reuses the in-flight Promise instead of round-tripping to Wix twice.
export const getProduct = cache(async (slug: string): Promise<Product | undefined> => {
  // Kastade Wix-uppslaget vet vi inte om varan finns (se slutet).
  let wixSvaradeInte = false;
  if (wix) {
    try {
      const grund = await produktGrund(slug);
      if (grund) {
        const { prod, item } = grund;
        // Lägg per-val variantbilder från V3 linkedMedia ÖVERST (mest aktuell källan
        // — täcker nyimporterade produkter som inte finns i variant-images.json).
        // Strikt additivt: live-bild vinner när den finns, annars behålls den
        // statiska/colorOf-bilden → ingen regression för migrerade produkter.
        if (prod.options) {
          const live = await fetchV3ChoiceImages(prod.id);
          // Primärt: matcha på option-NAMN (som förr). Men SDK:ns option-namn/råvärde
          // matchar inte alltid V3:s svenska nycklar ("Färg" → "Blå"/"Gul") — då missade
          // det förut helt (text-läge, ingen bildväxling). Bygg därför även en
          // namn-OBEROENDE flat-map (val → URL, gemener) över alla optioner och matcha
          // varje val på BÅDE råvärdet OCH dess svenska översättning (swedishChoiceValue
          // bryggar engelskt SDK-råvärde "Blue" → V3:s "Blå"). Strikt additivt.
          const byVal = live[prod.options.name] || {};
          const flatImg: Record<string, string> = {};
          for (const m of Object.values(live)) {
            for (const [k, url] of Object.entries(m)) {
              if (k && !(k.toLowerCase() in flatImg)) flatImg[k.toLowerCase()] = url;
            }
          }
          for (const ch of prod.options.choices) {
            const hit =
              byVal[ch.label] ||
              flatImg[swedishChoiceValue(ch.label).toLowerCase()] ||
              flatImg[(ch.label || "").toLowerCase()];
            if (hit) ch.image = hit;
          }
          // LÄGST prioritet (efter ch.media, variant-images.json och linkedMedia):
          // fyll resterande BILDLÖSA färg-val genom att matcha färgnamnet mot
          // galleribildens alt-text (positions-oberoende — per-färg-bilderna ligger
          // ofta sist). Kör FÖRE svensk-översättningen så matchningen sker på
          // råvärdet. Matchar inget → dagens bubbla/text behålls. Se
          // lib/variant-color-image.ts. Detta täcker hela katalogen automatiskt.
          linkVariantImagesByAltText(
            prod.options.choices,
            (item.media?.items || []).map((it: any) => ({ url: it?.image?.url, altText: it?.image?.altText })),
          );
          // SIST, efter ALL intern matchning (variantId/colorOf i extractOptions)
          // och bildhydrering ovan (som matchar på det engelska RÅvärdet).
          svenskaValnamn(prod.options);
        }
        // PDP:n ska visa ALLA importerade bilder, inte SDK-listans kapade 6.
        // Hämta hela galleriet auktoritativt från V3 (delar cache:ade anropet).
        // Strikt additivt: ersätt bara när V3 har FLER bilder → aldrig en regression
        // för migrerade produkter där V3 saknar itemsInfo (då behålls SDK-galleriet).
        const { urls: fullGallery, alts: v3Alts, video } = await fetchV3Gallery(prod.id);
        prod.video = video;
        // V3:s alt-texter slås ihop med SDK-listans (V3 vinner — den är
        // auktoritativ för PDP-galleriet). Sker oavsett om galleriet ersätts
        // nedan, så även produkter där SDK-galleriet behålls får sina alt-texter.
        if (Object.keys(v3Alts).length) {
          prod.imageAlts = { ...(prod.imageAlts || {}), ...v3Alts };
        }
        if (fullGallery.length > prod.gallery.length) {
          // Uteslut den galleribild som är SAMMA FIL som huvudbilden (prod.img).
          // SDK:ns mainMedia-URL och V3:s itemsInfo-URL skiljer sig i transform-params
          // men är samma foto → page.tsx:s [p.img, ...gallery] (Set på exakt URL) skulle
          // annars visa hjältebilden två gånger. Jämför på fil-id (imgKey).
          const mainKey = imgKey(prod.img);
          const deduped = fullGallery.filter((u) => imgKey(u) !== mainKey);
          // Ersätt BARA om V3 lägger till något UTÖVER hjälten. Är deduped tom (enda
          // V3-bilden ÄR hjälten) lämnas galleriet orört → page.tsx visar p.img EN gång
          // (annars hade fallback till fullGallery=[hjälten] gett dubbel hjälte igen).
          if (deduped.length) prod.gallery = deduped;
        }
        // Vilken variant varje galleribild tillhör (mediaKey → etikett) — för att
        // markera ALLA den valda variantens bilder i galleriet. Delar cache:ade V3-
        // anropet. Fail-open: {} om nyckel/data saknas → ingen markering, allt annat
        // oförändrat.
        const etikett = (prod.variantAxes?.length ?? 0) >= 2 ? (namn: string) => namn : swedishChoiceValue;
        prod.imageOwners = await fetchV3ImageOwners(prod.id, etikett);
        // Sammanslagna färger har oftast bara EN länkad bild per val. Olänkade
        // bilder vars alt-text nämner exakt en av färgerna tillskrivs den, så
        // galleriet kan visa varje färgs egna bilder (lib/variant-bilder.ts).
        const fargAxel =
          prod.options?.choices ??
          prod.variantAxes?.find((ax) => ax.choices.filter((c) => c.color).length >= Math.ceil(ax.choices.length / 2))?.choices;
        const fargEtiketter = (fargAxel || []).filter((c) => c.color).map((c) => c.label);
        if (fargEtiketter.length >= 2) {
          prod.imageOwners = agareMedAltText({
            lankade: prod.imageOwners,
            alts: prod.imageAlts || {},
            bilder: [prod.img, ...prod.gallery],
            fargEtiketter,
            huvudbild: prod.img,
          });
        }
        // Alla kopplingar, med ägarna ur alt-texten för de okopplade bilderna.
        // Galleriet visar en bild kopplad till färg OCH storlek bara för den
        // kombinationen (components/productview.tsx).
        prod.imageKopplingar = medAgareUrAltText(await fetchV3Kopplingar(prod.id, etikett), prod.imageOwners);
        return prod;
      }
    } catch (e) {
      wixSvaradeInte = true;
      console.error("[wix] getProduct failed:", (e as Error).message);
    }
  }
  // RESERVVÄGEN: Wix-uppslaget föll eller hittade inget, och instansens
  // katalogkopia får svara. Den kan vara timmar gammal och saknar variantpriserna
  // från V3, så en sida byggd på den ska inte ligga ett dygn.
  await kortLivslangd();
  const list = await getProducts();
  const reserv = list.find((p) => p.slug === slug);
  // ☠️ ALDRIG 404 PÅ ETT WIX SOM INTE SVARADE (mätt 2026-12-02: 37 sparade 404
  // med noindex fast varorna fanns). Saknas varan i kopian och kastade
  // uppslaget, kasta vidare: Next behåller då den förra sidan, och en första
  // rendering blir ett 500 som inte sparas. Startsidan fångar felet själv.
  // Svarar Wix att varan inte finns blir det 404 som förut.
  if (!reserv && wixSvaradeInte) throw new ProduktenEjHamtad(slug);
  return reserv;
});

/**
 * Kontaktformulärets uppslag (lib/kontakt/produkt.ts): samma grund som
 * produktsidan, med valens svenska namn, men utan bilderna och utan katalogens
 * reserv. Reserven laddar hela katalogen på en kall instans (23–26 s, mätt
 * 2026-11-07), och kontaktrutterna anropas sällan och är därför nästan alltid
 * kalla. Null när ingen synlig produkt har slugen; kastar när Wix felar.
 */
export async function getKontaktProdukt(slug: string): Promise<Product | null> {
  if (!wix) return null;
  const grund = await produktGrund(slug);
  if (!grund) return null;
  const { prod } = grund;
  if (prod.options) svenskaValnamn(prod.options);
  return prod;
}

/** Så många produktadresser som ett uppslag tar (Wix sidgräns för frågan). */
export const MAX_SLUGGAR_PER_UPPSLAG = 100;

/**
 * Flera produkter på en gång, slagna på sina adresser i ETT anrop till Wix
 * (favoriterna, lib/favoriter-produkter.ts). Aldrig via hela katalogen:
 * rutten möter ofta en kall instans, och katalogen tar då 20–60 s. Kortens
 * uppgifter (namn, pris, bild, lager, val) kommer ur samma fråga som
 * listsidorna bygger på, så en favorit visar samma pris som sitt kort. En
 * adress utan synlig produkt saknas i svaret. Kastar när Wix felar.
 */
export async function getProdukterForSluggar(sluggar: readonly string[]): Promise<Product[]> {
  if (!wix || sluggar.length === 0) return [];
  const res: any = await (wix as any).products
    .queryProducts()
    .in("slug", sluggar.slice(0, MAX_SLUGGAR_PER_UPPSLAG))
    .limit(MAX_SLUGGAR_PER_UPPSLAG)
    .find();
  return ((res.items as any[]) || []).map(mapProduct);
}

/**
 * Flera produkter på sina Wix-id i ETT anrop (Mina sidor: ordrarnas bilder).
 * Samma skäl som getProdukterForSluggar: en kall instans hade annars väntat in
 * hela katalogen. Mätt 2026-11-15: fem id på 0,3 s. Ett id utan synlig produkt
 * saknas i svaret. Kastar när Wix felar.
 */
export async function getProdukterForId(idn: readonly string[]): Promise<Product[]> {
  if (!wix || idn.length === 0) return [];
  const res: any = await (wix as any).products
    .queryProducts()
    .in("_id", idn.slice(0, MAX_SLUGGAR_PER_UPPSLAG))
    .limit(MAX_SLUGGAR_PER_UPPSLAG)
    .find();
  return ((res.items as any[]) || []).map(mapProduct);
}

export async function getProductSlugs(): Promise<string[]> {
  const list = await getProducts();
  return list.map((p) => p.slug);
}

/** Slug + äkta senast-ändrad för sitemapens lastmod (0 = okänt → utelämnas). */
export async function getProductSitemapEntries(): Promise<{ slug: string; updatedAt: number }[]> {
  const list = await getProducts();
  return list.map((p) => ({ slug: p.slug, updatedAt: p.updatedAt }));
}

// Hybrid slut-i-lager (Feature 1): dölj slutsålda produkter från LISTNINGARNA
// (/butik, /alla-produkter, /kategori/*) men behåll produktsidan nåbar (sidan
// renderar med "Slutsåld"-banner + bevakningsformulär). Wix sätter inventory=0
// på slutsålda produkter via sync-cronen; här filtrerar vi bort dem ur listor.
//
// SEDAN 2026-08-04: PÅ som default. Slutsålda produkter är återvändsgränder när
// man bläddrar (39 av 452 = vart elfte kort), och de bästa butikerna visar dem
// inte i bläddringsflödet. Nödbroms: SHOW_OOS_IN_LISTINGS=1 återställer det
// gamla beteendet utan deploy. (Gamla HIDE_OOS_FROM_LISTINGS=1 accepteras
// fortfarande, men är nu en no-op eftersom det redan är default.)
//
// Vad filtret INTE rör — medvetet:
//   • produktsidan (renderar alltid, med "Slutsåld"-banner + bevakningsformulär)
//   • sitemap + Google/Meta-feeds (feeds ska MARKERA slutsålt, inte utelämna det
//     — utelämnade artiklar tappar sin historik hos Google)
//   • SÖK: en sökning är avsiktsstyrd ("jag vill ha JUST den varan"), så träffen
//     ska hittas — men rankas sist och märkt (se app/sok + components/searchbox).
export function hideOosFromListings(): boolean {
  return process.env.SHOW_OOS_IN_LISTINGS !== "1";
}

/** Filtrerar bort slutsålda produkter ur en listning om flaggan är på. */
export function forListings(products: Product[]): Product[] {
  if (!hideOosFromListings()) return products;
  return products.filter((p) => p.inStock);
}

// Nyast skapade först. Används av /alla-produkter så senast importerade produkter
// hamnar överst (Leonards önskemål 2026-06-14). Stabil tie-break på id så
// produkter med okänt createdAt (0) inte hoppar mellan renderingar.
export function sortByNewest(products: Product[]): Product[] {
  return [...products].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || String(a.id ?? "").localeCompare(String(b.id ?? "")));
}

// Slim produktform för LISTSIDORNA. Samma princip som RecoProduct nedan, men
// för /alla-produkter och /kategori — där den kostar betydligt mer.
//
// MÄTT PÅ SKARP SAJT 2026-08-22: /alla-produkter vägde 2 704 kB, varav 85 %
// var RSC-nyttolast. Hela Product-objektet för 787 produkter serialiserades
// till webbläsaren, och 1 005 kB av det — 46 % — var fält klienten aldrig
// läser: imageAlts 546 kB, gallery 364 kB, variants 74 kB.
//
// Fälten här är kartlagda ur de tre ställen som faktiskt kör i klienten:
// components/productcard.tsx, components/shopbrowser.tsx, och sorteringen i
// lib/sort-products.ts (orderRecommended/orderPopular läser collectionIds,
// createdAt, id, onSale, popularity, rating) plus universalCollectionIds i
// lib/related-pick.ts.
//
// Product är strukturellt tilldelningsbar till den här typen, så komponenter
// som tar emot ListProduct fungerar oförändrat för de anropare som skickar
// hela Product (produktsidans relaterade produkter, price-tier-page,
// for-dig-som). Bara listsidorna mappar ner.
export type ListProduct = {
  id: string;
  slug: string;
  name: string;
  /** SAKNAS FÖR PRODUKTER LÅNGT NER I LISTAN — se `medBild` nedan. Kortet
   *  ritas ändå komplett (namn, pris, betyg, länk); bara fotot fylls i när
   *  det hämtats. */
  img?: string;
  /** Hover-bilden, förberäknad. Kortet plockade tidigare ut ETT element ur
   *  hela gallery[] — att skicka listan kostade 364 kB för de 787 produkterna. */
  altImg?: string;
  /** Behålls valfri så anropare som skickar hela Product fungerar oförändrat. */
  gallery?: string[];
  price: string;
  priceNum: number;
  priceFrom?: string;
  priceFromNum?: number;
  originalPrice?: string;
  originalPriceNum?: number;
  hasRange?: boolean;
  onSale?: boolean;
  /** Efter själva varorna i "Rekommenderat" (lib/sort-products.ts). */
  sist?: boolean;
  inStock: boolean;
  stockQuantity?: number;
  colors?: string[];
  /** Färgnyckel → bildnyckel. Följer med oavsett `medBild`: bara produkter med
   *  färgval har den, och kortet behöver den så fort ett färgfilter väljs. */
  fargBild?: Record<string, string>;
  /** Bara på kategorisidorna, och bara kategorins egna filter (specFor i
   *  forClient). Se lib/spec-facets.ts. */
  spec?: Spec;
  /* INGEN `ribbon` HÄR — MEDVETET. Kortet hade en "Bästsäljare"-bricka som
   * grindade på ribbon === "Bestseller". Mätt på skarp katalog 2026-09-04:
   * fältet var "EU-lager" på 1 618 av 1 619 produkter, "Slut i lager" på en,
   * och "Bestseller" på NOLL — brickan kunde alltså inte visas för någon, men
   * strängen kostade 38 860 B per listsida. Brickan och dess CSS är borttagna
   * (Leonard 2026-09-04). Bestseller lever kvar SERVER-SIDE som utslagsgivare
   * i generateStaticParams och /kategori/populara — de
   * har redan dokumenterade reservregler för att taggen saknas, och kostar
   * klienten ingenting. */
  rating?: { stars: number; exact: number; value: string; count: number };
  collectionIds?: string[];
  createdAt?: number;
  popularity?: number;
};

/** Product → ListProduct. Enda stället som vet vad listsidorna skickar vidare.
 *
 * TOMMA FÄLT SKRIVS INTE UT. En nyckel med värdet undefined är inte gratis i
 * RSC-nyttolasten — flight-formatet serialiserar den som `"colors":"$undefined"`,
 * alltså nyckelnamnet OCH en elva tecken lång platshållare, och varje citattecken
 * kostar två byte i HTML:en eftersom strömmen ligger i en JS-sträng.
 *
 * Mätt på skarp /alla-produkter 2026-09-04 (1 622 produkter): 325 362 byte av
 * sidans HTML var fält med defaultvärde. colors var "$undefined" för samtliga
 * 1 622 (42 172 B), popularity 0 för samtliga (27 574 B), originalPriceNum tomt
 * för 1 581 (56 916 B), priceFromNum för 1 495 (47 840 B), originalPrice 36 363,
 * rating 30 810, priceFrom 28 405, hasRange 28 405, onSale 26 877.
 *
 * Att utelämna dem är inte en beteendeändring: varje läsare grindar redan på
 * ?? eller truthiness (p.popularity ?? 0, p.collectionIds || [], p.onSale &&,
 * typeof p.stockQuantity === "number"), så en saknad nyckel och en nyckel med
 * default-värdet räknas likadant. Lägger du till ett fält här: kontrollera att
 * läsaren tål att det saknas, annars skriv ut det ovillkorligt. */
export function forClient(products: Product[], medBild?: ReadonlySet<string>, specNycklar?: ReadonlySet<Nyckel>): ListProduct[] {
  // KATEGORI-ID:N SKICKAS SOM KORTA TOKENS, INTE SOM GUID:er.
  //
  // Mätt på skarp /alla-produkter 2026-09-04: 4 867 kategorireferenser fördelade
  // på bara 47 unika kategorier. Varje referens är en 36 tecken lång GUID —
  // 231 927 B, det enskilt tyngsta fältet i klient-nyttolasten.
  //
  // Klienten behöver ALDRIG det riktiga id:t. Auditen gick igenom varje läsare:
  //   · universalCollectionIds (lib/related-pick) räknar FREKVENS per id
  //   · groupKeyForMix (lib/sort-products) tar FÖRSTA icke-universella id:t
  //   · interleaveByGroup bucketar på nyckeln och ordnar bucketarna efter
  //     insättningsordning, eller vikt + ursprungsindex — ALDRIG efter
  //     nyckelns textvärde
  // Ingen av dem jämför mot ett känt GUID, och ShopBrowser rör inte fältet alls
  // (underkategori-chipsen är länkar, inget klientfilter). En bijektiv
  // omdöpning ger därför exakt samma gruppering och exakt samma ordning — se
  // testet i lib/sort-products.test.ts som låser det.
  //
  // Det spelar roll att ordningen är BEVISAT identisk: /alla-produkter
  // förberäknar orderRecommended på servern med de riktiga GUID:erna och låter
  // klienten räkna om den. Skilde sig de två skulle rutnätet kastas om vid
  // hydrering (uppmätt 25,9 % omflyttning när server och klient var oense).
  //
  // Tokens är rena siffror; groupKeyForMix reservnyckel är "__egen:<id>" —
  // de kan alltså aldrig krocka. Numreringen är per anrop, vilket räcker: den
  // ska bara särskilja kategorier INOM den lista sidan skickar.
  // BILDERNA SKICKAS SOM MEDIA-NYCKEL, INTE SOM HEL URL.
  //
  // Varenda produktbild börjar med samma 35 tecken —
  // "https://static.wixstatic.com/media/". Mätt 2026-09-04: 3 238 bild-URL:er
  // på /alla-produkter (img + altImg), alltså 113 330 B ren upprepning.
  //
  // Det kostar ingenting att stryka den, för den kastas bort ändå: kortets enda
  // konsument är tightFillUrl (lib/wix-image), som plockar ut media-nyckeln med
  // wixMediaKey och BYGGER OM URL:en från den. wixMediaKey känner numera igen en
  // naken nyckel och släpper igenom den oförändrad, så både listsidornas smala
  // form och de anropare som skickar hela Product (startsidan, produktsidans
  // relaterade, price-tier) fungerar genom samma kod.
  //
  // Nyckeln behåller kontoprefixet (b379ce_). Utan det svarar Wix CDN 403 — se
  // lib/review-images.ts, som fick reparera exakt det felet på importerade
  // recensionsbilder.
  const bildnyckel = (url: string | undefined): string | undefined =>
    url ? (wixMediaKey(url) ?? url) : undefined;

  // BILDERNA SKICKAS BARA FÖR DE PRODUKTER SOM KAN HAMNA I VYN DIREKT.
  //
  // Sidan ritar 24 kort men bär hela katalogen, för filtren och sorteringen
  // räknas i webbläsaren. Mätt 2026-09-04: av produktlistans 877 kB var
  // 471 kB renderingsdata för kort som aldrig ritades — och bilderna var
  // 313 kB av dem.
  //
  // `medBild` är de slugs anroparen förberäknat som "kan synas utan att
  // användaren hinner blinka" (se lib/list-payload.ts: de första sidorna i
  // visningsordningen plus toppen av varje sorteringsval). Övriga produkter
  // skickas UTAN bild; ShopBrowser hämtar dem från /api/kort-bilder när de
  // faktiskt närmar sig vyn.
  //
  // Kortet blir inte tomt under tiden: namn, pris, betyg, lagerstatus och
  // länken ligger kvar i listan, så bara fotorutan väntar — samma tillstånd
  // som varje bild redan har medan den laddas ner. Utelämnas `medBild` får
  // alla produkter sin bild (oförändrat beteende).
  const barBild = (slug: string): boolean => !medBild || medBild.has(slug);

  const token = new Map<string, string>();
  const tokenFor = (id: string): string => {
    let t = token.get(id);
    if (t === undefined) {
      t = String(token.size);
      token.set(id, t);
    }
    return t;
  };
  return products.map((p) => {
    // De sju fälten varje kort behöver oavsett produkt.
    const lp: ListProduct = {
      id: p.id,
      slug: p.slug,
      name: p.name,
      price: p.price,
      priceNum: p.priceNum,
      inStock: p.inStock,
    };
    if (barBild(p.slug)) {
      if (p.img) lp.img = bildnyckel(p.img) ?? p.img;
      // Jämförelsen sker på HELA URL:er, före komprimeringen — gallery bär hela
      // URL:er och p.img likaså, så en naken nyckel här hade aldrig matchat.
      const altImg = p.gallery?.find((g) => g !== p.img);
      if (altImg) lp.altImg = bildnyckel(altImg);
    }
    if (p.priceFrom) lp.priceFrom = p.priceFrom;
    if (p.priceFromNum) lp.priceFromNum = p.priceFromNum;
    if (p.originalPrice) lp.originalPrice = p.originalPrice;
    if (p.originalPriceNum) lp.originalPriceNum = p.originalPriceNum;
    if (p.hasRange) lp.hasRange = true;
    if (p.onSale) lp.onSale = true;
    if (p.sist) lp.sist = true;
    // 0 kvar i lager är ett riktigt värde, inte en avsaknad — typkollen, inte
    // truthiness, avgör här.
    if (typeof p.stockQuantity === "number") lp.stockQuantity = p.stockQuantity;
    if (p.colors?.length) lp.colors = p.colors;
    if (p.fargBild) {
      const fb: Record<string, string> = {};
      for (const [k, url] of Object.entries(p.fargBild)) fb[k] = bildnyckel(url) ?? url;
      lp.fargBild = fb;
    }
    // MÅTTEN FÖLJER BARA MED DÄR DE FILTRERAS. Kategorisidan skickar sina
    // egna nycklar (lib/spec-config.ts); alla andra anropare skickar inga, och
    // då följer inget med — ingen extra byte på /alla-produkter eller /sok.
    if (specNycklar?.size) {
      const spec = specFor(p.spec, specNycklar);
      if (spec) lp.spec = spec;
    }
    if (p.rating) lp.rating = p.rating;
    if (p.collectionIds?.length) lp.collectionIds = p.collectionIds.map(tokenFor);
    if (p.createdAt) lp.createdAt = p.createdAt;
    if (p.popularity) lp.popularity = p.popularity;
    return lp;
  });
}

// Slim produktform för varukorgens förslag — bara de fält klienten behöver, så
// vi inte serialiserar hela Product[] in i klient-payloaden.
export type RecoProduct = { id: string; slug: string; name: string; img: string; price: string };

// Varukorgens förslag väljs i lib/related-pick.ts (kundvagnsForslag), utifrån
// varorna i varukorgen. Här görs de om till det varukorgen visar.
export function tillRecoProdukt(p: Product): RecoProduct {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    img: p.img,
    // RecoProduct är en ren visnings-DTO — strängen här renderas rakt av i
    // cart-drawern. Den formateras därför som överallt annars ("1 929 kr"),
    // annars hade varukorgen varit den enda ytan kvar med Wix "1 929,00kr".
    price: p.hasRange
      ? `Från ${p.priceFromNum ? formatPrice(p.priceFromNum) : p.priceFrom}`
      : p.priceNum
        ? formatPrice(p.priceNum)
        : p.price,
  };
}

// Wixstatic-bildens fil-id (samma fil kan levereras med olika transform-params,
// w_400 vs w_800), så vi jämför på id:t — inte hela URL:en. Exporterad så
// produktfeeden kan deduppa extra-bilder mot huvudbilden på samma nyckel.
// imgKey bor i lib/image-alt (beroendefri, delas med klientkomponenter) men
// re-exporteras här eftersom flera moduler redan importerar den härifrån.
export { imgKey };

// HELA katalogens gallerier i EN batchad svep — för produktfeeden
// (/feed/products.xml). List-frågans galleri kapas till 6 bilder (mapProduct),
// så feeden kunde bara skicka max 5 extra-bilder trots att Wix lagrar upp till
// 15. V3-query med fields MEDIA_ITEMS_INFO ger allt på ~4 cursor-paginerade
// anrop (100/sida) i stället för ett GET per produkt (378 st). Returnerar
// produkt-id → galleri-URL:er i Wix-ordning (dedupade på fil-id; första =
// huvudbilden). Fail-open: tom Map vid saknad nyckel/fel → feeden faller
// tillbaka på det kapade galleriet (dagens beteende, aldrig sämre).
// ALLA varianter i katalogen (Read-Only Variants V3) — för Google Merchant-
// feeden (/feed/google.xml) som listar EN item per variant. Cursor-paginerat
// med 1000/anrop (~2 anrop för hela katalogen) och retry/backoff: den gamla
// externa feed-tjänsten gjorde många små Wix-anrop per request, slog i rate
// limit och levererade olika många produkter varje gång. Fail-open: [] vid
// fel — feed-rutten svarar då med tom kanal hellre än 500 (Google behåller
// senast lyckade hämtningen).
export async function fetchAllVariantsRaw(): Promise<any[]> {
  if (!WIX_API_KEY) return [];
  const out: any[] = [];
  // TAKET VAR 10 SIDOR = 10 000 VARIANTER, och det kapade TYST. Katalogen hade
  // 7 006 varianter 2026-09-24 och växer med ~60 produkter per natt: taket hade
  // nåtts runt mitten av november, och varianterna bortom det hade fallit ur
  // Google Shopping utan ett enda fel. Nu är taket bara en rundgångsspärr, och
  // slår det i loggas det som ett FEL.
  //
  // Höjt igen 2026-12-22: katalogen hade 23 904 varianter, så taket på 30 000
  // hade nåtts i slutet av januari.
  const MAX_VARIANTSIDOR = 200; // 200 000 varianter
  let slogITaket = true;
  try {
    let cursor: string | undefined;
    for (let page = 0; page < MAX_VARIANTSIDOR; page++) {
      let data: any = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const res = await fetch("https://www.wixapis.com/stores/v3/products/query-variants", {
            method: "POST",
            headers: { Authorization: WIX_API_KEY, "wix-site-id": WIX_SITE_ID, "Content-Type": "application/json" },
            body: JSON.stringify({ query: { cursorPaging: cursor ? { limit: 1000, cursor } : { limit: 1000 } } }),
          });
          if (res.ok) { data = await res.json(); break; }
          // 429/5xx → backoff och försök igen; 4xx i övrigt är permanent
          if (res.status !== 429 && res.status < 500) break;
        } catch { /* nätverksfel → backoff */ }
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1) ** 2));
      }
      if (!data) {
        slogITaket = false;
        console.error(`[wix] fetchAllVariantsRaw: sida ${page + 1} svarade inte efter tre försök — flödet får ${out.length} varianter`);
        break;
      }
      out.push(...(data.variants || []));
      cursor = data?.pagingMetadata?.cursors?.next || undefined;
      if (!cursor || !data?.pagingMetadata?.hasNext) { slogITaket = false; break; }
    }
  } catch (e) {
    slogITaket = false;
    console.error("[wix] fetchAllVariantsRaw failed:", (e as Error).message);
  }
  if (slogITaket) {
    console.error(
      `[wix] fetchAllVariantsRaw: SIDTAKET SLOG I efter ${out.length} varianter på ${MAX_VARIANTSIDOR} sidor — `
        + "Google-flödet saknar resten. Höj MAX_VARIANTSIDOR.",
    );
  }
  return out;
}

/**
 * Produkt-id → märket som står i Wix fält "brand", för de produkter som har ett.
 * Bara för flödena: produktsidan läser varans eget märke ur sin V3-rad
 * (`marke`, produktGrund) och anropar inte det här.
 *
 * Hela kartan är EN cachepost i ett dygn (unstable_cache). Inne i cachen
 * hämtar Next varje sida utan egen cache (patch-fetch.js, 'unstable-cache'), så
 * markörkedjan ger inga cache-missar längre. Svepet (lib/varumarken-svep.ts)
 * kastar vid fel i stället för att lämna en delvis karta: då står den förra
 * hela kartan kvar, och förnyelsen görs om vid nästa anrop. Bara utan någon
 * sparad karta alls blir svaret tomt, alltså Fyndplats överallt som förut.
 * Vad märket blir avgör lib/varumarke.ts — Aosoms märken blir Fyndplats.
 */
const varumarkenCachat = unstable_cache(
  () =>
    svepaVarumarken((search) =>
      fetch("https://www.wixapis.com/stores/v3/products/search", {
        method: "POST",
        // fetchVarumarken anropar bara cachen när nyckeln finns.
        headers: { Authorization: WIX_API_KEY ?? "", "wix-site-id": WIX_SITE_ID, "Content-Type": "application/json" },
        body: JSON.stringify({ search }),
        cache: "no-store",
      }),
    ),
  ["varumarken-v2"],
  { revalidate: PRODUKTSIDA_SEKUNDER, tags: ["varumarken"] },
);

export async function fetchVarumarken(): Promise<Map<string, string>> {
  if (!WIX_API_KEY) return new Map();
  try {
    return new Map(await varumarkenCachat());
  } catch (e) {
    console.error("[wix] fetchVarumarken failed:", (e as Error).message);
    await kortLivslangd();
    return new Map();
  }
}

/**
 * Huvudbild och galleri för produkter som ändrats i Wix efter `sedan`, nyast
 * först, högst `maxSidor` × 100. Läses direkt från Wix V3, inte ur katalogen i
 * minnet: den kan vara flera timmar gammal (den hämtas en gång per instans).
 * För produktkortens extrabilder (/api/kort-galleri/andrade). Dolda produkter
 * tas inte med. Kastar vid fel, så att rutten inte cachar ett tomt svar länge.
 */
export async function fetchAndradeKortbilder(sedan: string, maxSidor = 2): Promise<Map<string, { img: string; gallery: string[] }>> {
  const out = new Map<string, { img: string; gallery: string[] }>();
  if (!WIX_API_KEY) return out;
  let cursor: string | undefined;
  for (let sida = 0; sida < maxSidor; sida++) {
    const res = await fetch("https://www.wixapis.com/stores/v3/products/query", {
      method: "POST",
      headers: { Authorization: WIX_API_KEY, "wix-site-id": WIX_SITE_ID, "Content-Type": "application/json" },
      // Filtret och sorteringen bara på första sidan: markören bär frågan
      // (CLAUDE.md, "Filtret går bara med på första sidan").
      body: JSON.stringify({
        fields: ["MEDIA_ITEMS_INFO"],
        query: cursor
          ? { cursorPaging: { limit: 100, cursor } }
          : { filter: { updatedDate: { $gt: sedan } }, sort: [{ fieldName: "updatedDate", order: "DESC" }], cursorPaging: { limit: 100 } },
      }),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Wix V3 query ${res.status}`);
    const data = await res.json();
    for (const p of data?.products || []) {
      if (!p?.slug || p.visible === false) continue;
      const seen = new Set<string>();
      const urls: string[] = [];
      for (const it of p?.media?.itemsInfo?.items || []) {
        const url = it?.image?.url;
        if (typeof url !== "string" || !url) continue;
        const k = imgKey(url);
        if (seen.has(k)) continue;
        seen.add(k);
        urls.push(url);
      }
      const main = typeof p?.media?.main?.image?.url === "string" ? p.media.main.image.url : urls[0];
      if (main) out.set(p.slug, { img: main, gallery: urls });
    }
    cursor = data?.pagingMetadata?.cursors?.next || undefined;
    if (!cursor || !data?.pagingMetadata?.hasNext) break;
  }
  return out;
}

export async function fetchFeedGalleries(): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!WIX_API_KEY) return out;
  try {
    let cursor: string | undefined;
    // Hård gräns ~1 200 produkter, räknat nyast först. Katalogen har över
    // 6 000, så de flesta produkter får sitt galleri ur listningen i stället
    // (upp till 6 bilder, se reserven i /feed/google.xml och /feed/products.xml).
    for (let page = 0; page < 12; page++) {
      const res = await fetch("https://www.wixapis.com/stores/v3/products/query", {
        method: "POST",
        headers: { Authorization: WIX_API_KEY, "wix-site-id": WIX_SITE_ID, "Content-Type": "application/json" },
        body: JSON.stringify({
          fields: ["MEDIA_ITEMS_INFO"],
          query: { cursorPaging: cursor ? { limit: 100, cursor } : { limit: 100 } },
        }),
      });
      if (!res.ok) break;
      const data = await res.json();
      for (const p of data?.products || []) {
        const seen = new Set<string>();
        const urls: string[] = [];
        for (const it of p?.media?.itemsInfo?.items || []) {
          const url = it?.image?.url;
          if (typeof url !== "string" || !url) continue;
          const k = imgKey(url);
          if (seen.has(k)) continue;
          seen.add(k);
          urls.push(url);
        }
        if (p?.id && urls.length) out.set(p.id, urls);
      }
      cursor = data?.pagingMetadata?.cursors?.next || undefined;
      if (!cursor || !data?.pagingMetadata?.hasNext) break;
    }
  } catch (e) {
    console.error("[wix] fetchFeedGalleries failed:", (e as Error).message);
  }
  return out;
}

/**
 * Bild per variantval för Google-flödet: produkt-id → (choiceId → bild).
 *
 * Varianternas egen `media` i query-variants är produktens huvudbild på varje
 * variant, så flödet kan inte ta bilden därifrån (se valbilder i
 * lib/variant-color-image.ts). Här läses i stället produkternas optioner med
 * sina länkade bilder — bara de produkter som HAR optioner, filtrerat i frågan
 * (lib/product-colors-paging.ts: 239 av 6 067 produkter 2026-09-24, tre sidor).
 * Ett ofiltrerat svep nyast först hade inte nått dem (se CLAUDE.md, "Ett
 * sidtak räknat nyast först ser inte katalogen").
 *
 * Fail-open mot flödet: en produkt som saknas i kartan får huvudbilden, alltså
 * samma bild som förut. Men ett fel eller ett tak loggas — en halv karta ser
 * frisk ut.
 */
export async function fetchVariantImageMaps(): Promise<Map<string, Map<string, ValBild>>> {
  const out = new Map<string, Map<string, ValBild>>();
  if (!WIX_API_KEY) return out;
  let cursor: string | undefined;
  try {
    for (let sida = 1; ; sida++) {
      if (sida > FARGVAL_SIDTAK) {
        console.error(`[wix] fetchVariantImageMaps: sidtaket ${FARGVAL_SIDTAK} slog i efter ${out.size} produkter — resten av flödets varianter får huvudbilden`);
        break;
      }
      const res = await fetch("https://www.wixapis.com/stores/v3/products/query", {
        method: "POST",
        headers: { Authorization: WIX_API_KEY, "wix-site-id": WIX_SITE_ID, "Content-Type": "application/json" },
        // Filtret bara på första sidan — markören bär frågan. Fälten får följa
        // med markören (verifierat mot V3 2026-09-27).
        body: JSON.stringify({ ...fargvalKropp(cursor), fields: ["MEDIA_ITEMS_INFO"] }),
      });
      if (!res.ok) {
        console.error(`[wix] fetchVariantImageMaps: HTTP ${res.status} på sida ${sida} — ${out.size} produkter hann läsas, resten får huvudbilden`);
        break;
      }
      const data = await res.json();
      for (const p of data?.products || []) {
        if (!p?.id) continue;
        const media = (p?.media?.itemsInfo?.items || []).map((it: any) => ({ url: it?.image?.url, altText: it?.altText ?? it?.image?.altText }));
        const karta = valbilder(p.options as V3Option[], variantImageBySlug[p.slug], media);
        if (karta.size) out.set(p.id, karta);
      }
      cursor = data?.pagingMetadata?.cursors?.next || undefined;
      if (!cursor || !data?.pagingMetadata?.hasNext) break;
    }
  } catch (e) {
    console.error(`[wix] fetchVariantImageMaps failed efter ${out.size} produkter:`, (e as Error).message);
  }
  return out;
}

// Defensiv render-lags-dedup för produktrader. getProducts() kollapsar redan
// dubbletter per id (källan), men en enskild rad kan fortfarande råka rendera
// SAMMA produkt eller SAMMA bild två gånger om den byggs ihop av flera urval
// (t.ex. curated-front + poäng-sorterad svans, eller två importer som delar
// samma foto). Detta var Leonards "samma produktbild två gånger i rad" i
// Mobiltillbehör. Vi släpper igenom varje produkt-id OCH varje bild-fil bara en
// gång, så två kort aldrig kan visa samma foto bredvid varandra.
export function dedupeProducts(list: Product[]): Product[] {
  const seenId = new Set<string>();
  const seenImg = new Set<string>();
  const out: Product[] = [];
  for (const p of list) {
    const k = imgKey(p.img);
    if (seenId.has(p.id) || (k && seenImg.has(k))) continue;
    seenId.add(p.id);
    if (k) seenImg.add(k);
    out.push(p);
  }
  return out;
}

// Re-order products so categories are INTERLEAVED (round-robin) instead of clustered —
// gives a varied "mix" for "Veckans fynd" and the default butik order instead of e.g.
// 50 toys in a row. Each product is bucketed by its first matching collection (collections
// are main-category-first ordered), then we round-robin across buckets.
export function mixByCategory(products: Product[], collections: Collection[]): Product[] {
  const buckets = new Map<string, Product[]>();
  for (const c of collections) buckets.set(c.id, []);
  const placed = new Set<string>();
  for (const p of products) {
    const col = collections.find((c) => (p.collectionIds || []).includes(c.id));
    if (col) { buckets.get(col.id)!.push(p); placed.add(p.slug); }
  }
  const out: Product[] = [];
  const idx = new Map<string, number>();
  collections.forEach((c) => idx.set(c.id, 0));
  let added = true;
  while (added) {
    added = false;
    for (const c of collections) {
      const arr = buckets.get(c.id)!;
      const i = idx.get(c.id)!;
      if (i < arr.length) { out.push(arr[i]); idx.set(c.id, i + 1); added = true; }
    }
  }
  for (const p of products) if (!placed.has(p.slug)) out.push(p); // uncategorised → end
  return out;
}

// `parentId` mirrors Wix V3 `parentCategory._id` (null for the 8 top-level
// categories); `index` is the merchant-defined sibling order within the parent.
// These let lib/category-groups#buildCategoryTree reconstruct the real two-level
// hierarchy straight from the catalog instead of a hardcoded name map.
export type Collection = { id: string; name: string; slug: string; parentId: string | null; index: number };

// Top-level (parentless) categories shown first; everything else follows. The
// Wix V3 restructure (2026-05-31) made the 8 mains exactly the parentless
// categories, ordered here by catalog size (largest first).
//
// Inte menyns ordning: menyn ordnas med AVDELNINGSORDNING i lib/meny-grupper.ts.
// Den här ordningen avgör 404-sidans "Populära kategorier" (de sex första) och
// i vilken ordning mixByCategory blandar kategorierna. VEVOR-trädet 2026-10-31
// döpte om Verktyg & Fordon till Verktyg & Maskiner och lade till tre
// avdelningar sist, så att de räknas som avdelningar före underkategorierna.
export const MAIN_ORDER = [
  "Möbler", "Hem & Inredning", "Kök & Husgeråd", "Trädgård & Utemöbler", "Jul & Högtider",
  "Barn & Familj", "Husdjur", "Sport & Fritid", "Skönhet & Hälsa", "Verktyg & Maskiner",
  "Bygg & Renovering", "Bil & Garage", "Företag & Proffs",
];

let collectionsPromise: Promise<Collection[]> | null = null;

// Första sidan av kategorifrågan. Resten hämtas av hamtaAllaKategorier via
// SDK:ts next(), så den här är enda stället frågan byggs (lib/category-paging.ts).
// V3 Categories API (the new site is on Catalog V3). The query requires at
// least one filter clause, so we use an always-true ne() against a fake id.
function forstaKategorisidan(): Promise<any> {
  return (wix as any).categories
    .queryCategories({ treeReference: { appNamespace: "@wix/stores" } })
    .ne("_id", "00000000-0000-0000-0000-000000000000")
    .limit(100)
    .find();
}

async function fetchCollections(): Promise<Collection[]> {
  if (!wix) return [];
  try {
    const [kategorier, products] = await Promise.all([
      hamtaAllaKategorier<any>(forstaKategorisidan),
      getProducts(),
    ]);
    // Collection ids som innehåller ≥1 KÖPBAR produkt (tomma kategorier tas bort
    // helt). forListings gör att en kategori vars enda produkter är slutsålda
    // också försvinner ur navigationen — annars leder menyn till en sida utan
    // ett enda köpbart kort. Kategorisidan 307:ar då till /butik och SJÄLVLÄKER:
    // fylls varan på finns kategorin här igen vid nästa revalidate.
    // Undantaget är säsongskategorierna, som står kvar året runt (medSasong).
    const used = new Set<string>();
    for (const p of forListings(products)) for (const cid of (p.collectionIds || [])) used.add(cid);

    // TOM-FILTRET FÅR ALDRIG BLANKA NAVIGATIONEN (Leonards rapport 2026-08-16:
    // "0 kategorier" på startsidan och /alla-produkter, som kom och gick).
    //
    // Filtret finns för att dölja ENSKILDA kategorier utan köpbara produkter.
    // Men `used` byggs ur produktlistan, och när den kommer tillbaka utan
    // collectionIds — nödkatalogen har alltid tomma, och SDK:ns queryProducts
    // har visat sig tappa fält — blir `used` tom och då sållas ALLA kategorier
    // bort. "Vi vet inte vilka kategorier som används" är inte samma sak som
    // "ingen kategori används", och skillnaden syntes direkt för kunden: hela
    // kategorimenyn försvann.
    //
    // Kan vi inte se en enda kategorianvändning är signalen värdelös → hoppa
    // över filtret och visa kategorierna. Hellre en kategori som råkar vara tom
    // än ingen navigation alls.
    const kategoriSignalFinns = categorySignalIsUsable(used.size);
    if (!kategoriSignalFinns) {
      console.error(
        `[wix] getCollections: ${products.length} produkter men NOLL collectionIds — `
          + "tom-filtret hoppas över för att inte blanka kategorimenyn.",
      );
    }

    const seen = new Set<string>();
    const raa = kategorier.map((c: any) => ({
      id: c._id || c.id,
      name: c.name,
      slug: asciiSlug(c.name || ""),
      parentId: (c.parentCategory && c.parentCategory._id) || null,
      index: (c.parentCategory && typeof c.parentCategory.index === "number") ? c.parentCategory.index : 0,
    }));
    // En avdelning med bara underkategorier (Jul & Högtider, Verktyg & Maskiner,
    // Bil & Garage) har inga egna produkter i Wix. Den räknas som använd när en
    // underkategori är det.
    const anvanda = medForaldrar(medSasong(used, products, raa, SASONGSKATEGORIER), raa);
    const list: Collection[] = raa
      .filter((c: { id: string; name: string }) =>
        c.id && c.name && !/all products/i.test(c.name) && keepCategory(c.id, anvanda))
      .map((c: { id: string; name: string; parentId: string | null; index: number }) => {
        let slug = asciiSlug(c.name);
        while (!slug || seen.has(slug)) slug = (slug || "kategori") + "-" + c.id.slice(-4);
        seen.add(slug);
        return { id: c.id, name: c.name, slug, parentId: c.parentId, index: c.index };
      });
    list.sort((a, b) => {
      const ia = MAIN_ORDER.indexOf(a.name), ib = MAIN_ORDER.indexOf(b.name);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.name.localeCompare(b.name, "sv");
    });
    // CACHA ALDRIG EN TOM KATEGORILISTA. collectionsPromise lever hela lambdans
    // livstid, så en enda dålig hämtning frös förr "0 kategorier" tills just den
    // instansen återvanns — därav att menyn försvann, kom tillbaka och försvann
    // igen beroende på vilken instans som svarade. Katalogen har alltid
    // kategorier; tomt betyder att något gick fel, inte att de är borta.
    if (list.length === 0) {
      console.error(
        `[wix] getCollections gav 0 kategorier (${kategorier.length} råa, `
          + `${products.length} produkter) — cachar INTE, nästa request försöker igen.`,
      );
      collectionsPromise = null;
    }
    return list;
  } catch (e) {
    console.error("[wix] getCollections failed:", (e as Error).message);
    collectionsPromise = null; // allow retry on a later request
    return [];
  }
}

export const getCollections = cache(async (): Promise<Collection[]> => {
  if (!collectionsPromise) collectionsPromise = fetchCollections();
  const lista = await collectionsPromise;
  // Tomt betyder fel (se ovan). Sidan byggs då om efter fem minuter, inte ett dygn.
  if (lista.length === 0) await kortLivslangd();
  return lista;
});

/**
 * ☠️ KATEGORISIDAN BYGGS ALDRIG PÅ EN TOM KATEGORILISTA. Tomt betyder att
 * hämtningen föll (se fetchCollections). Kategorin "finns" då inte, och sidan
 * svarade förr med en 307 till /butik som sparades i den hela sidans ställe.
 * Nu kastar läsningen, och den förra sidan ligger kvar (lib/hel-katalog.ts).
 * Sidhuvudet och de andra listsidorna läser getCollections() som förut: de
 * klarar sig utan kategorier i fem minuter.
 */
export const getHelaKategorier = cache(async (): Promise<Collection[]> => {
  const lista = await getCollections();
  return kravHel(lista, lista.length === 0, "En kategorisida", TOM_KATEGORILISTA);
});

// Alla KÄNDA kategorislugs — även tomma kategorier (getCollections filtrerar
// bort kategorier utan produkter, vilket självåterupplivnings-designen bygger
// på). Kategorisidan använder denna för att skilja "känd men just nu tom"
// (→ självläkande redirect till /butik, som idag) från "okänd/skräp-slug"
// (→ riktig 404). Utan distinktionen kan /kategori/<vadsomhelst> aldrig 404:a
// → oändligt "giltigt" URL-utrymme som Google återcrawlar för evigt.
// Returnerar null vid API-fel (fail-open: hellre redirect än felaktig 404).
let allCategorySlugsPromise: Promise<Set<string> | null> | null = null;
async function fetchAllCategorySlugs(): Promise<Set<string> | null> {
  if (!wix) return null;
  try {
    const kategorier = await hamtaAllaKategorier<any>(forstaKategorisidan);
    const out = new Set<string>();
    for (const c of kategorier) {
      const id = c && (c._id || c.id);
      if (!c || !c.name || !id) continue;
      const base = asciiSlug(c.name) || "kategori";
      out.add(base);
      // fetchCollections suffixar kolliderande slugs med -{id-svans} — täck
      // även den varianten så en känd-men-tom suffixad kategori redirectar
      // (i stället för att felaktigt 404:a) tills den självåterupplivas.
      out.add(`${base}-${String(id).slice(-4)}`);
    }
    return out;
  } catch (e) {
    console.error("[wix] fetchAllCategorySlugs failed:", (e as Error).message);
    allCategorySlugsPromise = null; // tillåt retry vid senare request
    return null;
  }
}
export const getAllCategorySlugs = cache((): Promise<Set<string> | null> => {
  if (!allCategorySlugsPromise) allCategorySlugsPromise = fetchAllCategorySlugs();
  return allCategorySlugsPromise;
});
