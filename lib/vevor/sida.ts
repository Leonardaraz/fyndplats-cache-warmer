// En VEVOR-produktsida, tolkad. Ren modul: ingen IO.
//
// VARFÖR SIDAN OCH INTE ETT FLÖDE (Leonard 2026-10-28). VEVOR har inget
// B2B-flöde som Aosom. Vi får läsa de publika produktsidorna, en i taget.
// Varje sida läses på svenska och i kronor (`?lang=sv&currency=SEK`), och
// allt läses ur det sidan själv skickar: JSON-LD, sidans inbäddade
// `window.`-objekt och tabellerna i HTML:en. Ingenting hämtas från /api/*.
//
// Uppmätt 2026-10-29 på 36 slumpade adresser ur VEVOR:s produktkarta:
//
//   34 produktsidor   alla lang="sv", "LANG":"sv" och priceCurrency SEK
//    2 borttagna      riktig 404 ("404 Ej Hittad"), ingen produktdata
//    6 slutsålda      stock 0 OCH availability OutOfStock, alltid överens
//
// ☠️ EN SIDA SOM INTE KLARAR VARJE KONTROLL ÄR OKÄND, INTE SLUT. Fel språk,
// fel valuta, saknat pris, saknat lager eller två uppgifter som säger emot
// varandra ger ett tolkningsfel, och ett tolkningsfel rör aldrig lagret
// (lib/sync/leverantorsrad.ts). En sida som "nästan" gick att läsa är exakt
// den som ljuger: VEVOR kan ha bytt layout, valuta eller språk för just oss.
//
// ☠️ UTGÅNGEN ÄR SLUT, INTE OKÄND (2026-12-10). VEVOR märker en vara som inte
// säljs längre med availability `Discontinued` och visar "Avbryta" i stället
// för köpknappen. Läsaren kände bara InStock och OutOfStock, så en utgången
// sida blev ett tolkningsfel, och tolkningsfelet rörde aldrig lagret. Uppmätt
// 2026-12-10 (Leonards knappmaskin): 257 sidor, 135 av dem med 115 av våra
// produkter, och 36 av de produkterna stod i lager, nio av dem synliga, fast
// den utgångna artikeln inte gick att beställa. Alla 135 sidorna bar
// `Discontinued`, och 28 av dem `stock` över noll (upp till 1 360). Tre av
// dem renderade i Chromium, två med lager kvar (stock 192 och 115): ingen
// köpknapp, bara "Avbryta". Siffran på en utgången sida är alltså inget
// lager: saldot blir 0 och avläsningen bär `utgatt`. Allt annat än InStock,
// OutOfStock och Discontinued är fortfarande okänt.
//
// ☠️ PRISET LÄSES UR JSON-LD:s `price` MED `priceCurrency: "SEK"`, ALDRIG UR
// `shopPrice` (sidans `PRODUCT_DATA_PRICE` är euro i base64). Leonard 2026-10-28.

/** VEVOR:s EU-sajt. Produktsidorna ligger direkt under den. */
export const VEVOR_BAS = "https://eur.vevor.com";

/** Varje sida läses på svenska och i kronor. */
export const SIDFRAGA = "?lang=sv&currency=SEK";

/** Produktadressens sista led: `…-p_<webbid>`. Webb-id:t är inte artikelnumret. */
const WEBB_ID_RE = /-p_(\d{6,20})$/;

/** Webb-id:t ur en produktadress eller sökväg, eller null. */
export function webbIdUr(sokvagEllerUrl: string): string | null {
  const sokvag = sokvagEllerUrl.replace(/^https?:\/\/[^/]+/i, "").replace(/[?#].*$/, "");
  return WEBB_ID_RE.exec(sokvag)?.[1] ?? null;
}

/** Sökvägen ur en adress på VEVOR:s EU-sajt, utan fråga. Null för andra värdar. */
export function sokvagUr(url: string): string | null {
  const m = /^https:\/\/eur\.vevor\.com(\/[^?#\s]*)/i.exec(url.trim());
  return m ? m[1] : null;
}

/** Hela adressen för en sida, med språk och valuta. */
export function sidadress(sokvag: string): string {
  return `${VEVOR_BAS}${sokvag}${SIDFRAGA}`;
}

export interface VevorKategori {
  /** VEVOR:s kategori-id (`c_<id>` i adressen). */
  id: string;
  namn: string;
}

export interface VevorBild {
  /** Originalbilden (`original_img`), utan `format=webp`. */
  url: string;
  /** Ligger bilden i produktens egen mapp? Steg 4 tar bara sådana. */
  egen: boolean;
}

export interface VevorSyskon {
  sku: string;
  webbId: string;
  kanKopas: boolean;
}

/** VEVOR:s betyg för artikeln, ur JSON-LD:s `aggregateRating`. */
export interface VevorBetyg {
  /** Snittet, 1–5. */
  snitt: number;
  /** Antal recensioner betyget bygger på. */
  antal: number;
}

/**
 * En recension ur JSON-LD:s `review`. Sidan bär högst tio, i originalspråket
 * (uppmätt 2026-10-29: spanska, tyska och engelska på samma sida).
 *
 * Namnet sparas som bevis och visas aldrig: butiken visar initialer
 * (lib/import/review-import.ts).
 */
export interface VevorRecension {
  betyg: number;
  text: string;
  /** ISO-datum, eller null. */
  datum: string | null;
  namn: string | null;
  /**
   * Kundens foton, högst `MAX_RECENSIONSFOTON`, ur sidans egen recensionsdata
   * (`REVIEWS_DATA`). JSON-LD bär inga foton. Saknas när recensionen inte har
   * några, och på avläsningar före 2026-10-30.
   */
  bilder?: string[];
  /**
   * Artikeln kunden köpte (`goods_sku` i sidans `REVIEWS_DATA`), eller null när
   * den inte går att avgöra. Saknas fältet lästes sidan före 2026-10-30.
   *
   * ☠️ VEVOR visar en familjs recensioner på varje artikel i familjen. Uppmätt
   * 2026-10-30 på 44 sidor: 129 av 424 recensioner gällde sidans egen artikel,
   * 295 en annan storlek, färg eller vara i samma familj. Importen tar bara
   * recensioner om artiklar som finns på produkten (lib/vevor/import.ts).
   */
  artikel?: string | null;
}

export interface Sidinnehall {
  sku: string;
  /** VEVOR:s produktfamilj, eller null. */
  spu: string | null;
  namn: string;
  /** Kronor inklusive moms, ur JSON-LD. */
  prisSek: number;
  /** VEVOR:s eget saldo. 0 på en utgången vara, vad sidan än skriver. */
  saldo: number;
  /**
   * True när VEVOR visar varan som utgången (availability `Discontinued`).
   * Fältet sätts bara då: en sida i lager eller slutsåld bär det inte.
   */
  utgatt?: true;
  /** VEVOR:s lagerflöde. "EU" för allt som mätts. */
  flode: string | null;
  /** Finns Sverige bland fraktländerna i JSON-LD? */
  levererasTillSe: boolean;
  /** Frakten till Sverige enligt JSON-LD, eller null. */
  fraktSe: { belopp: number; valuta: string } | null;
  /** Brödsmulan utan "Home", grövst först. */
  kategorier: VevorKategori[];
  /** Variantens egna värden (`PRODUCT_DATA.attr`). */
  egenskaper: Record<string, string>;
  /** Specifikationstabellen, i sidans ordning. */
  spec: [string, string][];
  /** Punktlistan "Funktioner och detaljer". */
  punkter: string[];
  /**
   * Var specifikationen lästes: sidans tabell (`tabell`), sidans egen data
   * (`data`, den nya sidmallen) eller ingenstans (null). Se `specOchPunkter`.
   */
  specKalla: "tabell" | "data" | null;
  /** Den långa beskrivningen som text. */
  beskrivning: string;
  bilder: VevorBild[];
  /** Sökvägen till manualsidan, eller null när sidan inte länkar någon. */
  manualSokvag: string | null;
  syskon: VevorSyskon[];
  /** Betyget, eller null när sidan inte har något (inga recensioner). */
  betyg: VevorBetyg | null;
  /** Recensionerna sidan själv visar, högst `MAX_RECENSIONER`. */
  recensioner: VevorRecension[];
}

/** Så många recensioner sparas per artikel. JSON-LD bär högst tio. */
export const MAX_RECENSIONER = 10;
/** Längsta recensionstext vi sparar. */
const MAX_RECENSIONSTEXT = 2_000;
/** Så många foton per recension sparas. Butiken visar högst tre (lib/reviews/images.ts). */
export const MAX_RECENSIONSFOTON = 3;
/** VEVOR:s server för kundernas foton. Ingen annan adress sparas som recensionsfoto. */
export const RECENSIONSFOTO_VARD = "adsimg-custom.vevorstatic.com";

export type Tolkningsfel =
  | "ej_produktsida"
  | "fel_sprak"
  | "fel_valuta"
  | "saknar_sku"
  | "saknar_pris"
  | "saknar_lager"
  | "motsagelse_sku"
  | "motsagelse_pris"
  | "motsagelse_lager"
  | "okand_tillganglighet"
  /** Tolkningen kastade. Sätts av läsaren (lib/vevor/lasare.ts), aldrig här. */
  | "undantag";

export type Tolkning = { ok: true; sida: Sidinnehall } | { ok: false; fel: Tolkningsfel };

/** Längsta beskrivning vi sparar. Den mätta texten är 0,9–1,3 kB. */
const MAX_BESKRIVNING = 8_000;

// ── små läsare ──────────────────────────────────────────────────────────────

const NAMNGIVNA: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

/** Ett tecken ur en numerisk entitet. Ett tal utanför Unicode blir ersättningstecknet i stället för ett undantag. */
function tecken(kod: number): string {
  return Number.isInteger(kod) && kod >= 0 && kod <= 0x10ffff ? String.fromCodePoint(kod) : "\uFFFD";
}

function avkoda(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d: string) => tecken(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => tecken(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, namn: string) => NAMNGIVNA[namn.toLowerCase()] ?? m);
}

/** HTML till en rad text: taggar bort, entiteter avkodade, blanktecken ihop. */
function rad(html: string): string {
  return avkoda(html.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .replace(/ ([.,;:!?])/g, "$1")
    .trim();
}

/** HTML till text med radbrytningar vid stycken och listpunkter. */
function text(html: string): string {
  return avkoda(
    html
      .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<\s*br\s*\/?>/gi, "\n")
      .replace(/<\/\s*(p|li|div|h[1-6]|tr|section)\s*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\r\f\v]+/g, " ")
    .replace(/ ?\n[ \n]*/g, "\n")
    .trim();
}

/** Indexet för den klammer som stänger den som öppnar på `start`, eller -1. */
function stangande(s: string, start: number): number {
  let djup = 0;
  let iStrang = false;
  let escape = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (iStrang) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') iStrang = false;
      continue;
    }
    if (c === '"') iStrang = true;
    else if (c === "{" || c === "[") djup++;
    else if (c === "}" || c === "]") {
      djup--;
      if (djup === 0) return i;
    }
  }
  return -1;
}

/**
 * `window.NAMN = {…}` eller `[…]` ur sidan, tolkat som JSON, eller undefined.
 *
 * Tar bara en tilldelning av ett objekt eller en lista: sidan har också
 * `window.GLOBAL = window.GLOBAL || {}`, och den hoppas över.
 */
export function fonsterObjekt(html: string, namn: string): unknown {
  const re = new RegExp(`window\\.${namn}\\s*=\\s*([{\\[])`, "g");
  for (let m = re.exec(html); m; m = re.exec(html)) {
    const start = m.index + m[0].length - 1;
    const slut = stangande(html, start);
    if (slut < 0) continue;
    try {
      return JSON.parse(html.slice(start, slut + 1));
    } catch {
      // Inte JSON. Prova nästa tilldelning.
    }
  }
  return undefined;
}

function jsonLd(html: string): Record<string, unknown>[] {
  const ut: Record<string, unknown>[] = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    try {
      const v = JSON.parse(m[1]);
      for (const d of Array.isArray(v) ? v : [v]) if (d && typeof d === "object") ut.push(d as Record<string, unknown>);
    } catch {
      // Ett trasigt block säger ingenting om de andra.
    }
  }
  return ut;
}

function strang(v: unknown): string | null {
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

function tal(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && /^\s*-?\d+(\.\d+)?\s*$/.test(v)) return Number(v);
  return null;
}

function lista<T = unknown>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[];
  return v === undefined || v === null ? [] : [v as T];
}

/** Bildadressen utan `format=webp`, som Wix inte ska få: originalet är jpg eller png. */
export function utanWebp(url: string): string {
  const [bas, fraga = ""] = url.split("?");
  const kvar = fraga
    .split("&")
    .filter((p) => p && !/^format=webp$/i.test(p));
  return kvar.length ? `${bas}?${kvar.join("&")}` : bas;
}

/** Mappen i en bildadress: `https://img.vevorstatic.com/us/<mapp>/…`. */
function bildmapp(url: string): string | null {
  let adress = url;
  try {
    adress = decodeURIComponent(url);
  } catch {
    // Ett ensamt % i adressen: jämför den som den står.
  }
  const m = /^https?:\/\/[^/]+\/[a-z]{2}\/([^/?#]+)\//i.exec(adress);
  return m ? m[1] : null;
}

// ── tolkningen ──────────────────────────────────────────────────────────────

const PRODUKT_TYP = /(^|\/)Product$/;

function arTyp(d: Record<string, unknown>, typ: RegExp): boolean {
  return lista<unknown>(d["@type"]).some((t) => typeof t === "string" && typ.test(t));
}

function kategorierUr(ld: Record<string, unknown>[]): VevorKategori[] {
  const brod = ld.find((d) => arTyp(d, /(^|\/)BreadcrumbList$/));
  if (!brod) return [];
  const steg = lista<Record<string, unknown>>(brod.itemListElement)
    .filter((e) => e && typeof e === "object")
    .sort((a, b) => (tal(a.position) ?? 0) - (tal(b.position) ?? 0));
  const ut: VevorKategori[] = [];
  for (const e of steg) {
    const item = typeof e.item === "string" ? e.item : strang((e.item as Record<string, unknown> | undefined)?.["@id"]);
    const id = item ? /-c_(\d+)(?:[/?#]|$)/.exec(item)?.[1] : undefined;
    const namn = strang(e.name);
    if (id && namn) ut.push({ id, namn: avkoda(namn) });
  }
  return ut;
}

function fraktTillSe(offer: Record<string, unknown>): { finns: boolean; frakt: Sidinnehall["fraktSe"] } {
  for (const s of lista<Record<string, unknown>>(offer.shippingDetails)) {
    if (!s || typeof s !== "object") continue;
    const lander = lista<Record<string, unknown>>(s.shippingDestination).map((d) => strang(d?.addressCountry));
    if (!lander.includes("SE")) continue;
    const rate = s.shippingRate as Record<string, unknown> | undefined;
    const belopp = tal(rate?.value);
    const valuta = strang(rate?.currency);
    return { finns: true, frakt: belopp !== null && valuta ? { belopp, valuta } : null };
  }
  return { finns: false, frakt: null };
}

function specUr(html: string): [string, string][] {
  const i = html.indexOf("DM_at-goodsDescAttrInner");
  if (i < 0) return [];
  const slut = html.indexOf("</section>", i);
  const del = html.slice(i, slut > i ? slut : i + 50_000);
  const ut: [string, string][] = [];
  const re = /<dl[^>]*class="[^"]*goodsDesc_item[^"]*"[^>]*>\s*<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi;
  for (let m = re.exec(del); m; m = re.exec(del)) {
    const k = rad(m[1]);
    const v = rad(m[2]);
    if (k && v) ut.push([k, v]);
  }
  return ut;
}

/**
 * Specifikationen i den nya sidmallens data: `PRODUCT_DATA.goodsDescAttrList`,
 * ett objekt med numrerade nycklar ({"8": {descAttrName, descAttrValue}, …}).
 * Ordningen är nycklarnas, som är sidans.
 */
function specUrData(lista: unknown): [string, string][] {
  if (!lista || typeof lista !== "object") return [];
  const poster = Array.isArray(lista)
    ? lista.map((v, i) => [i, v] as const)
    : Object.entries(lista as Record<string, unknown>)
        .map(([k, v]) => [Number(k), v] as const)
        .filter(([k]) => Number.isFinite(k))
        .sort((a, b) => a[0] - b[0]);
  const ut: [string, string][] = [];
  for (const [, v] of poster) {
    if (!v || typeof v !== "object") continue;
    const o = v as Record<string, unknown>;
    const k = typeof o.descAttrName === "string" ? rad(o.descAttrName) : "";
    const varde = typeof o.descAttrValue === "string" ? rad(o.descAttrValue) : "";
    if (k && varde) ut.push([k, varde]);
  }
  return ut;
}

/** Punktlistan i den nya sidmallens data: `PRODUCT_DATA.sellingPoint`, en lista med texter. */
function punkterUrData(lista: unknown): string[] {
  if (!Array.isArray(lista)) return [];
  return lista.filter((v): v is string => typeof v === "string").map(rad).filter(Boolean);
}

/**
 * Specifikationen och punktlistan, ur den sidmall VEVOR råkade skicka.
 *
 * ☠️ VEVOR VISAR TVÅ SIDMALLAR AV SAMMA SIDA (uppmätt 2026-10-30). Den gamla
 * (`detail_product5`) har specifikationen som en tabell och punktlistan som en
 * lista i HTML:en. Den nya (`detail_product7`) har ingen av dem där, bara i
 * `PRODUCT_DATA` (`goodsDescAttrList` och `sellingPoint`). Samma adress gav den
 * nya mallen två gånger av sex i följd. Läsaren läste bara den gamla, så 3 035
 * av 14 990 avläsningar (20 %, jämnt över dygnet) saknade båda, och de
 * utkasten importerades utan specifikation och punktlista.
 *
 * Tabellen går först, eftersom den är den som är prövad. Saknas den används
 * datan. Var specifikationen kom ifrån sparas (`specKalla`), så att importen
 * kan skilja en sida utan specifikation från en avläsning gjord före den här
 * lagningen (lib/vevor/to-product.ts, `spec_okant`).
 */
function specOchPunkter(html: string, pd: Record<string, unknown>): Pick<Sidinnehall, "spec" | "punkter" | "specKalla"> {
  const tabell = specUr(html);
  const data = tabell.length > 0 ? [] : specUrData(pd.goodsDescAttrList);
  const lista = punkterUr(html);
  return {
    spec: tabell.length > 0 ? tabell : data,
    punkter: lista.length > 0 ? lista : punkterUrData(pd.sellingPoint),
    specKalla: tabell.length > 0 ? "tabell" : data.length > 0 ? "data" : null,
  };
}

function punkterUr(html: string): string[] {
  const m = /<ul[^>]*class="[^"]*detailGuide_cont[^"]*"[^>]*>([\s\S]*?)<\/ul>/i.exec(html);
  if (!m) return [];
  const ut: string[] = [];
  const re = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  for (let li = re.exec(m[1]); li; li = re.exec(m[1])) {
    const t = rad(li[1]);
    if (t) ut.push(t);
  }
  return ut;
}

/** Den långa beskrivningen: ett inbäddat HTML-dokument i `#js-DM_at-goodDescRich`. */
function beskrivningUr(html: string): string {
  const start = html.indexOf('id="js-DM_at-goodDescRich"');
  if (start < 0) return "";
  const borjan = html.indexOf(">", start) + 1;
  const slutHtml = html.indexOf("</html>", borjan);
  const slutDiv = html.indexOf('id="js-DM_at-goodDescMore', borjan);
  const kandidater = [slutHtml, slutDiv].filter((n) => n > borjan);
  const slut = kandidater.length ? Math.min(...kandidater) : borjan + 60_000;
  return text(html.slice(borjan, slut)).slice(0, MAX_BESKRIVNING);
}

function manualUr(html: string): string | null {
  const m = /href="(?:https:\/\/eur\.vevor\.com)?(\/pages\/contact-us\/[^"?#\s]+)"/i.exec(html);
  return m ? m[1] : null;
}

function bilderUr(agg: unknown, sku: string): VevorBild[] {
  const ut: VevorBild[] = [];
  const sedda = new Set<string>();
  for (const e of lista<Record<string, unknown>>(agg)) {
    if (!e || typeof e !== "object" || e.type !== "img") continue;
    const kalla = strang(e.origin) ?? strang(e.bigSrc) ?? strang(e.src);
    if (!kalla || !/^https:\/\//i.test(kalla)) continue;
    const url = utanWebp(kalla);
    if (sedda.has(url)) continue;
    sedda.add(url);
    ut.push({ url, egen: bildmapp(url) === sku });
  }
  return ut;
}

function syskonUr(lankar: unknown, sku: string): VevorSyskon[] {
  const ut: VevorSyskon[] = [];
  for (const e of lista<Record<string, unknown>>(lankar)) {
    if (!e || typeof e !== "object") continue;
    const s = strang(e.goodSn);
    const w = strang(e.webGoodSn) ?? (typeof e.url === "string" ? webbIdUr(e.url) : null);
    if (!s || !w || s === sku) continue;
    ut.push({ sku: s, webbId: w, kanKopas: Number(e.canBuy) === 1 });
  }
  return ut;
}

/**
 * Betyget ur `aggregateRating`, eller null. Ett betyg utanför 1–5 eller utan
 * antal är inget betyg: hellre inget än ett som fäller en vara på fel grund.
 */
function betygUr(produkt: Record<string, unknown>): VevorBetyg | null {
  const ar = produkt.aggregateRating;
  if (!ar || typeof ar !== "object" || Array.isArray(ar)) return null;
  const o = ar as Record<string, unknown>;
  const snitt = tal(o.ratingValue);
  const antal = tal(o.reviewCount) ?? tal(o.ratingCount);
  if (snitt === null || antal === null || snitt < 1 || snitt > 5 || antal < 1 || !Number.isInteger(antal)) return null;
  return { snitt, antal };
}

/** Texten för att para ihop två källor: JSON-LD slår ihop radbrytningar till mellanslag. */
const parnyckel = (s: string) => avkoda(s).replace(/\s+/g, " ").trim().toLowerCase();

/** Det sidans egen recensionsdata säger om en recension: kundens foton och artikeln. */
interface Recensionsdata {
  foton: string[];
  /** null när artikeln saknas, har fel form eller två rader med samma text säger olika. */
  artikel: string | null;
}

/**
 * Kundfotona och den köpta artikeln per recensionstext ur sidans
 * `REVIEWS_DATA.allReview` (2026-10-30). Uppmätt på 32 sparade sidor: samma
 * recensioner som JSON-LD (304 mot 303), texten skiljer bara på radbrytningar,
 * och 36 av dem hade foton. Bara `big_pic` på VEVOR:s fotoserver tas.
 */
function recensionsdataUr(data: unknown): Map<string, Recensionsdata> {
  const ut = new Map<string, Recensionsdata>();
  const alla = lista<Record<string, unknown>>((data as Record<string, unknown> | undefined)?.allReview);
  for (const r of alla) {
    if (!r || typeof r !== "object") continue;
    const text = strang(r.content);
    if (!text) continue;
    const nyckel = parnyckel(text);
    const sku = strang(r.goods_sku);
    const artikel = sku && SKU_RE.test(sku) ? sku : null;
    const foton = lista<Record<string, unknown>>(r.reviewPic)
      .map((p) => strang(p?.big_pic))
      .filter((u): u is string => {
        if (!u) return false;
        try {
          const a = new URL(u);
          return a.protocol === "https:" && a.hostname === RECENSIONSFOTO_VARD;
        } catch {
          return false;
        }
      })
      .slice(0, MAX_RECENSIONSFOTON);
    const forut = ut.get(nyckel);
    if (!forut) {
      ut.set(nyckel, { foton, artikel });
      continue;
    }
    // Samma text två gånger: fotona från den första som har några, och en
    // artikel bara när båda säger samma.
    if (forut.foton.length === 0 && foton.length > 0) forut.foton = foton;
    if (forut.artikel !== artikel) forut.artikel = null;
  }
  return ut;
}

/** Recensionerna ur `review`, med text och ett betyg 1–5. Högst `MAX_RECENSIONER`. */
function recensionerUr(produkt: Record<string, unknown>, data: Map<string, Recensionsdata> = new Map()): VevorRecension[] {
  const ut: VevorRecension[] = [];
  for (const r of lista<Record<string, unknown>>(produkt.review)) {
    if (ut.length >= MAX_RECENSIONER) break;
    if (!r || typeof r !== "object") continue;
    const text = strang(r.reviewBody);
    const betyg = tal((r.reviewRating as Record<string, unknown> | undefined)?.ratingValue);
    if (!text || betyg === null || betyg < 1 || betyg > 5) continue;
    const forfattare = r.author as Record<string, unknown> | string | undefined;
    const namn = typeof forfattare === "string" ? strang(forfattare) : strang(forfattare?.name);
    const datum = strang(r.datePublished);
    const d = data.get(parnyckel(text));
    const bilder = d && d.foton.length > 0 ? d.foton : undefined;
    ut.push({
      betyg,
      text: rad(avkoda(text)).slice(0, MAX_RECENSIONSTEXT),
      datum: datum && /^\d{4}-\d{2}-\d{2}/.test(datum) ? datum.slice(0, 10) : null,
      namn: namn ? avkoda(namn).slice(0, 80) : null,
      ...(bilder ? { bilder } : {}),
      artikel: d?.artikel ?? null,
    });
  }
  return ut;
}

function egenskaperUr(attr: unknown): Record<string, string> {
  const ut: Record<string, string> = {};
  if (!attr || typeof attr !== "object" || Array.isArray(attr)) return ut;
  for (const [k, v] of Object.entries(attr as Record<string, unknown>)) {
    const nyckel = k.trim();
    const varde = strang(v);
    if (nyckel && varde) ut[nyckel] = varde;
  }
  return ut;
}

/**
 * Artikelnumrets form på VEVOR: bokstäver och siffror, 10–40 tecken. Inuti
 * numret får det stå bindestreck och punkt.
 *
 * ☠️ Uppmätt 2026-10-30: 335 sidor (2,1 %) föll på `saknar_sku`. Av 15
 * hämtade bar alla ett nummer på 19 tecken med `-`, `.` eller `+` inuti,
 * samma i sidans data och i JSON-LD, och alla 15 gick att tolka med
 * bindestreck, punkt och plus tillåtna.
 *
 * ☠️ Plus släpps INTE in. Avläsningen nycklas på numret i Wix, och Wix läser
 * ett `+` i adressen som ett mellanslag också när det är kodat som `%2B`
 * (uppmätt samma dag: en rad sparad via kroppen gick att hitta med en fråga,
 * men läsning och borttagning per id svarade 404 på ett id med mellanslag).
 * Punkt och bindestreck klarade alla tre. En sida med plus i numret förblir
 * `saknar_sku`, alltså okänd, och rör aldrig lagret.
 *
 * Loggspärren i workflowerna och `artikelnummer-i-logg.test.ts` känner formen
 * med skiljetecken, också med plus.
 */
export const SKU_RE = /^[A-Za-z0-9](?:[A-Za-z0-9.-]{8,38})[A-Za-z0-9]$/;

/**
 * Tolkar en produktsida. Svarar `ok: false` med skälet så fort en kontroll
 * fäller — se filens huvud för varför en halv tolkning inte finns.
 */
export function tolkaProduktsida(html: string): Tolkning {
  const produktdata = fonsterObjekt(html, "PRODUCT_DATA");
  const ld = jsonLd(html);
  const produkt = ld.find((d) => arTyp(d, PRODUKT_TYP));
  if (!produktdata || typeof produktdata !== "object" || Array.isArray(produktdata) || !produkt) {
    return { ok: false, fel: "ej_produktsida" };
  }
  const pd = produktdata as Record<string, unknown>;

  // Språket: både dokumentets lang och sajtens egen inställning.
  const htmlLang = /<html[^>]*\blang="([^"]+)"/i.exec(html)?.[1];
  const langar = [...html.matchAll(/"LANG"\s*:\s*"([^"]*)"/g)].map((m) => m[1]);
  if (htmlLang !== "sv" || langar.length === 0 || langar.some((l) => l !== "sv")) {
    return { ok: false, fel: "fel_sprak" };
  }

  // Valutan: både erbjudandet och sajtens egen inställning. Uppmätt 2026-10-29:
  // "CURRENCY":"SEK" på 68 ställen av 68 i 34 sidor, och exakt ett erbjudande.
  const valutor = [...html.matchAll(/"CURRENCY"\s*:\s*"([^"]*)"/g)].map((m) => m[1]);
  if (valutor.length === 0 || valutor.some((v) => v !== "SEK")) return { ok: false, fel: "fel_valuta" };
  const erbjudanden = lista<Record<string, unknown>>(produkt.offers).filter((o) => o && typeof o === "object");
  const offer = erbjudanden[0];
  if (!offer || erbjudanden.some((o) => strang(o.priceCurrency) !== "SEK")) return { ok: false, fel: "fel_valuta" };
  // Flera erbjudanden har aldrig mätts. Säger de olika priser vet vi inte vilket som gäller.
  if (new Set(erbjudanden.map((o) => tal(o.price))).size > 1) return { ok: false, fel: "motsagelse_pris" };

  const sku = strang(pd.goodsSn);
  const ldSku = strang(produkt.sku);
  if (!sku || !SKU_RE.test(sku)) return { ok: false, fel: "saknar_sku" };
  if (ldSku !== sku) return { ok: false, fel: "motsagelse_sku" };

  const pris = tal(offer.price);
  if (pris === null || pris <= 0) return { ok: false, fel: "saknar_pris" };

  const saldo = tal(pd.stock);
  if (saldo === null || saldo < 0 || !Number.isInteger(saldo)) return { ok: false, fel: "saknar_lager" };

  const tillganglighet = strang(offer.availability) ?? "";
  // Utgången är slut, och siffran på sidan är inget lager (se filens huvud).
  const utgatt = /Discontinued$/.test(tillganglighet);
  let iLager: boolean;
  if (/InStock$/.test(tillganglighet)) iLager = true;
  else if (/OutOfStock$/.test(tillganglighet) || utgatt) iLager = false;
  else return { ok: false, fel: "okand_tillganglighet" };
  if (!utgatt && iLager !== saldo > 0) return { ok: false, fel: "motsagelse_lager" };

  const namn = strang(produkt.name) ?? strang(pd.title);
  if (!namn) return { ok: false, fel: "ej_produktsida" };

  const se = fraktTillSe(offer);
  return {
    ok: true,
    sida: {
      sku,
      spu: strang(pd.goodsSpu),
      namn: avkoda(namn),
      prisSek: pris,
      saldo: utgatt ? 0 : saldo,
      ...(utgatt ? { utgatt: true as const } : {}),
      flode: strang(pd.pipelineCode),
      levererasTillSe: se.finns,
      fraktSe: se.frakt,
      kategorier: kategorierUr(ld),
      egenskaper: egenskaperUr(pd.attr),
      ...specOchPunkter(html, pd),
      beskrivning: beskrivningUr(html),
      bilder: bilderUr(fonsterObjekt(html, "AGGIMAGEANDVIDEOLIST"), sku),
      manualSokvag: manualUr(html),
      syskon: syskonUr(fonsterObjekt(html, "DETAIL_ATTR_LINK"), sku),
      betyg: betygUr(produkt),
      recensioner: recensionerUr(produkt, recensionsdataUr(fonsterObjekt(html, "REVIEWS_DATA"))),
    },
  };
}
