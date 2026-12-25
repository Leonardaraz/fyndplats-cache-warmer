// GA4 ecommerce-eventer för Google Ads konvertering. Mätar-ID:t G-W6NZ87CX2Q
// laddas globalt från app/layout.tsx; här bara typade wrappers runt window.gtag.
//
// Items-shape följer GA4-specen (item_id, item_name, item_category, item_brand,
// price, quantity). Valuta + value sätts per event så purchase-attributionen i
// Google Ads får både konverteringsvärde och artikelnivå.

/* eslint-disable @typescript-eslint/no-explicit-any */

import { metaTrack, type MetaContent } from "./meta";

export type Item = {
  item_id: string;
  item_name: string;
  item_category?: string;
  item_brand?: string;
  price: number;
  quantity: number;
};

type GtagFn = (
  command: "event",
  eventName: string,
  params?: Record<string, unknown>,
) => void;

function gtag(): GtagFn | null {
  if (typeof window === "undefined") return null;
  const g = (window as unknown as { gtag?: GtagFn }).gtag;
  return typeof g === "function" ? g : null;
}

function send(eventName: string, params: Record<string, unknown>) {
  const g = gtag();
  if (!g) return;
  try {
    // Sidans adress när händelsen sker, inte när taggen kör. Taggen hämtas
    // först när besökaren rör sidan (taggLaddare i lib/consent.ts), och en
    // händelse i kön hade annars fått den sida som visas då: produktsidans
    // view_item hade räknats på nästa produkt efter ett tryck på en länk.
    g("event", eventName, { page_location: window.location.href.split("#")[0], ...params });
  } catch {
    // GA4 ska aldrig krascha sidan — svälj och fortsätt
  }
}

/** Google tar högst hundra tecken i ett fält. */
const MAX_SOKORD = 100;
/** Sju siffror eller fler i följd, också med mellanslag och bindestreck: telefon, personnummer. */
const LANG_SIFFERRAD = /\d(?:[\s-]?\d){6,}/;

/**
 * Sökningen så som den får skickas till Google, eller null. En sökning med en
 * e-postadress eller en lång sifferrad kan peka ut en person och stannar här.
 */
export function sokordForMatning(sokning: string): string | null {
  const ord = sokning.trim().replace(/\s+/g, " ").toLocaleLowerCase("sv");
  if (!ord || ord.includes("@") || LANG_SIFFERRAD.test(ord)) return null;
  return ord.slice(0, MAX_SOKORD);
}

let senastSokt = "";

/**
 * En sökning i butiken. Googles egen sökmätning läser bara adressen när en sida
 * laddas om, och butiken byter sida utan omladdning: 15 sökningar på fyra
 * veckor (2026-12-23). Listan, bakåtknappen och valet av en vara ur samma
 * sökning räknas som en.
 *
 * `traffar` är 0 när ingenting hittades. Den sökningen får en egen händelse,
 * så att det kunderna vill ha men inte hittar går att läsa rakt av i Analytics.
 */
export function trackSearch(sokning: string, traffar?: number) {
  const ord = sokordForMatning(sokning);
  if (!ord || ord === senastSokt) return;
  senastSokt = ord;
  send("search", { search_term: ord });
  if (traffar === 0) send("search_no_results", { search_term: ord });
}

/** Filtervalen som finns i den nya adressen men inte i den gamla: "farg:svart". */
export function nyaFilterval(fore: string, nu: string): string[] {
  const val = (s: string) =>
    [...new URLSearchParams(s)].flatMap(([nyckel, varden]) => varden.split(",").map((v) => `${nyckel}:${v}`));
  const fanns = new Set(val(fore));
  return val(nu).filter((v) => !fanns.has(v));
}

/**
 * Filter och sortering i listorna (components/shopbrowser.tsx skriver dem till
 * adressen). `select_content` med typ och id är Googles egna fält, så de syns i
 * Analytics utan att något ställs in där.
 */
export function trackFilter(fore: string, nu: string) {
  for (const id of nyaFilterval(fore, nu)) send("select_content", { content_type: "filter", content_id: id });
}

/** Ett tryck på en vara i rutan "Slutsåld" (lib/slut-forslag.ts): `content_id` är varans adress. */
export function trackSlutForslag(slug: string) {
  send("select_content", { content_type: "slutsald_forslag", content_id: slug });
}

// Plockar ut id/namn/pris/quantity från en Wix-cart line item så att kassa-
// och cart-vy-eventen kan dela samma normalisering. Wix Ecom V1 har
// catalogReference.catalogItemId (productId), productName.original (sv-text)
// och price.amount (string).
function lineItemToItem(li: any): Item {
  const productId =
    li?.catalogReference?.catalogItemId ||
    li?.catalogReference?.productId ||
    li?.productId ||
    "";
  const name =
    (typeof li?.productName === "string" ? li.productName : li?.productName?.original) ||
    li?.productName?.translated ||
    "Produkt";
  const priceNum = parseFloat(li?.price?.amount ?? li?.price ?? "0") || 0;
  const qty = Number(li?.quantity) || 1;
  return {
    item_id: productId,
    item_name: name,
    item_brand: "Fyndplats",
    price: priceNum,
    quantity: qty,
  };
}

function cartItems(cart: any): Item[] {
  return ((cart?.lineItems as any[]) || []).map(lineItemToItem);
}

function cartTotal(cart: any): number {
  const sub =
    cart?.priceSummary?.subtotal?.amount ??
    cart?.subtotal?.amount ??
    "0";
  return parseFloat(sub) || 0;
}

// Meta använder content_ids (sträng-array) + contents (id/quantity/item_price).
// Samma normalisering som GA4-items, omformad till Metas shape.
function metaContents(items: Item[]): MetaContent[] {
  return items.map((i) => ({ id: i.item_id, quantity: i.quantity, item_price: i.price }));
}
function metaIds(items: Item[]): string[] {
  return items.map((i) => i.item_id);
}
function numItems(items: Item[]): number {
  return items.reduce((n, i) => n + i.quantity, 0);
}

export type ViewItemInput = {
  id: string;
  name: string;
  priceNum: number;
  category?: string;
};

export function trackViewItem(p: ViewItemInput) {
  send("view_item", {
    currency: "SEK",
    value: p.priceNum,
    items: [
      {
        item_id: p.id,
        item_name: p.name,
        item_category: p.category,
        item_brand: "Fyndplats",
        price: p.priceNum,
        quantity: 1,
      },
    ],
  });
  // Meta ViewContent (Pixel + CAPI, delad event_id).
  metaTrack("ViewContent", {
    content_type: "product",
    content_ids: [p.id],
    content_name: p.name,
    content_category: p.category,
    value: p.priceNum,
    currency: "SEK",
  });
}

export type AddToCartInput = {
  id: string;
  name: string;
  priceNum: number;
  quantity?: number;
  category?: string;
};

export function trackAddToCart(input: AddToCartInput) {
  const qty = input.quantity ?? 1;
  send("add_to_cart", {
    currency: "SEK",
    value: input.priceNum * qty,
    items: [
      {
        item_id: input.id,
        item_name: input.name,
        item_category: input.category,
        item_brand: "Fyndplats",
        price: input.priceNum,
        quantity: qty,
      },
    ],
  });
  // Meta AddToCart (Pixel + CAPI, delad event_id).
  metaTrack("AddToCart", {
    content_type: "product",
    content_ids: [input.id],
    content_name: input.name,
    content_category: input.category,
    contents: [{ id: input.id, quantity: qty, item_price: input.priceNum }],
    value: input.priceNum * qty,
    currency: "SEK",
  });
}

export function trackViewCart(cart: any) {
  const items = cartItems(cart);
  if (items.length === 0) return;
  send("view_cart", {
    currency: "SEK",
    value: cartTotal(cart),
    items,
  });
}

export function trackBeginCheckout(cart: any) {
  const items = cartItems(cart);
  if (items.length === 0) return;
  send("begin_checkout", {
    currency: "SEK",
    value: cartTotal(cart),
    items,
  });
  // Meta InitiateCheckout (Pixel + CAPI, delad event_id). metaTrack använder
  // keepalive så anropet överlever redirecten till Wix-kassan direkt efteråt.
  metaTrack("InitiateCheckout", {
    content_type: "product",
    content_ids: metaIds(items),
    contents: metaContents(items),
    num_items: numItems(items),
    value: cartTotal(cart),
    currency: "SEK",
  });
}

// Snapshot-format som persisteras till localStorage vid checkout-start så att
// /tack-sidan kan rekonstruera purchase-eventet (Wix redirectar tillbaka utan
// items i URL:en). Lagrar BARA det GA4 behöver — inga PII.
export type PurchaseSnapshot = {
  value: number;
  currency: "SEK";
  items: Item[];
};

const PURCHASE_KEY = "fp_purchase_pending";

export function stashPurchaseSnapshot(cart: any) {
  if (typeof window === "undefined") return;
  const snap: PurchaseSnapshot = {
    value: cartTotal(cart),
    currency: "SEK",
    items: cartItems(cart),
  };
  if (snap.items.length === 0) return;
  try {
    window.localStorage.setItem(PURCHASE_KEY, JSON.stringify(snap));
  } catch {
    // localStorage kan vara avstängt (private mode / cookie-block) — strunta i
  }
}

function readPurchaseSnapshot(): PurchaseSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PURCHASE_KEY);
    if (!raw) return null;
    const snap = JSON.parse(raw) as PurchaseSnapshot;
    if (!snap?.items?.length) return null;
    return snap;
  } catch {
    return null;
  }
}

function clearPurchaseSnapshot() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PURCHASE_KEY);
  } catch {}
}

// Ett Wix-order-GUID (order._id) — 8-4-4-4-12 hex. Det är detta värde Wix
// headless lägger i /tack-redirecten OCH det webhooken bygger sitt
// Purchase-event_id på (route.ts → firstStr(order._id, …)). Bara värden på
// detta format kan dela event_id med CAPI-webhooken och därmed deduppas.
const ORDER_GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isOrderGuid(v: string | null | undefined): v is string {
  return typeof v === "string" && ORDER_GUID_RE.test(v.trim());
}

// Den kritiska eventen för Google Ads-attribution. Wix Ecom skickar inte items
// i tack-redirecten, så vi förlitar oss på snapshot:en som lagrades innan
// kassan öppnades. Dedupar på transaction_id så att en F5 på /tack inte
// rapporterar dubbla konverteringar.
export function trackPurchase(orderId: string | null | undefined, finalTotal?: number | null) {
  if (typeof window === "undefined") return;
  const snap = readPurchaseSnapshot();
  if (!snap) return;
  // Purchase-value ska vara order-TOTAL (efter frakt/rabatt) — samma belopp som
  // det server-autoritativa webhook-Purchase skickar (route.ts → priceSummary.total),
  // så de två deduppar till ETT Meta-event med konsekvent konverteringsvärde.
  // Wix headless kan appenda slutbeloppet på /tack-redirecten; finns det använder
  // vi det. Annars faller vi tillbaka på snapshot-subtotalen (frakt/rabatt är inte
  // kända klient-side innan kassan) — webhooken förblir auktoritativ för exakt total.
  const value = typeof finalTotal === "number" && finalTotal > 0 ? finalTotal : snap.value;
  // GA4 transaction_id: orderId om vi har det, annars en lokal fallback. GA4 har
  // INGEN server-motsvarighet (ingen CAPI-tvilling), så ett fallback-id kan inte
  // dubbelräkna — och snapshot:en rensas efter första fyrningen, vilket skyddar
  // mot F5. Meta hanteras separat nedan med striktare krav.
  const txId = orderId || `fp-${Date.now()}`;
  const sentKey = `fp_purchase_sent_${txId}`;
  try {
    if (window.sessionStorage.getItem(sentKey)) {
      clearPurchaseSnapshot();
      return;
    }
    window.sessionStorage.setItem(sentKey, "1");
  } catch {
    // session storage saknas — fall through och skicka ändå
  }
  send("purchase", {
    transaction_id: txId,
    currency: snap.currency,
    value,
    items: snap.items,
  });
  // Meta Purchase (Pixel + CAPI). event_id = `purchase_<GUID>` MÅSTE matcha det
  // server-autoritativa Purchase som /api/wix-webhook fyrar vid order_created
  // (det bygger event_id på order._id = GUID). Meta deduplicerar på
  // (event_name, event_id) → ETT event.
  //
  // KRITISKT: vi fyrar klient-Meta-Purchase ENDAST när orderId är ett Wix-order-
  // GUID i samma format som webhookens order._id. Faller vi tillbaka på ett
  // slump-id (orderId saknas) ELLER på ett ordernummer (om Wix-redirecten skickar
  // ?orderNumber= i stället för ?orderId=) kan event_id ALDRIG matcha webhooken
  // → Meta räknar köpet TVÅ gånger. Hellre hoppa över klient-eventet och låta
  // det server-autoritativa webhook-Purchase vara enda källan — det når fram
  // ändå, även när /tack aldrig laddas (adblock/iOS). Detta är striktare än ett
  // rent null-test eftersom det också fångar ordernummer-formatet.
  if (isOrderGuid(orderId)) {
    metaTrack(
      "Purchase",
      {
        content_type: "product",
        content_ids: snap.items.map((i) => i.item_id),
        contents: snap.items.map((i) => ({ id: i.item_id, quantity: i.quantity, item_price: i.price })),
        num_items: snap.items.reduce((n, i) => n + i.quantity, 0),
        value,
        currency: snap.currency,
      },
      { eventId: `purchase_${orderId.trim()}` },
    );
  } else {
    // Dedup kan inte garanteras → hoppa över klient-Meta och logga så vi kan
    // upptäcka det i prod (t.ex. om Wix byter redirect-param-namn/-format).
    // Webhookens order_created-Purchase blir enda källan.
    console.warn(
      `[meta] Klient-Purchase hoppades över: orderId=${orderId ?? "null"} är inget Wix-order-GUID — ` +
        "kan inte deduppas mot CAPI-webhooken. Server-Purchase (order_created) blir enda källan.",
    );
  }
  clearPurchaseSnapshot();
}
