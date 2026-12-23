// POST /api/wix-webhook
//
// Tar emot Wix Stores/eCom-händelser och skickar branded transaktionsmejl
// via Resend (orderbekräftelse, leveransbekräftelse, återbetalning).
//
// Wix skickar webhooks som RS256-signerade JWT:er — vi verifierar mot den
// publika nyckeln från Wix Dev Center (env `WIX_WEBHOOK_PUBLIC_KEY`).
//
// Env-krav (Vercel):
//   RESEND_API_KEY              — Resend API-key (orders@fyndplats.se)
//   WIX_WEBHOOK_PUBLIC_KEY      — PEM-kodad public key från Wix Dev Center
//                                 (om saknas: vi loggar och fortsätter ändå —
//                                  produkten kräver att den sätts INNAN
//                                  webhooks aktiveras i Wix).
//
// Felhantering: Resend-fel returnerar 500 så Wix retry:ar. Okänd event-typ
// returnerar 200 (ack — vi vill inte att Wix ska spamma retries).

import { avslutaKorg } from "@/lib/kassa/wix-kassa";
import { efterMedlemskopTyst } from "@/lib/kassa/medlemskassa";
import { speglaEfterWebhook } from "@/lib/kassa/stripe-kassa";
import { NextResponse, after, type NextRequest } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import crypto from "node:crypto";
import { render } from "@react-email/render";
import { Resend } from "resend";
import { getGpsr } from "@/lib/gpsr";
import { byggOrderSakerhet } from "@/lib/gpsr-order";
import { villkorsbilagor } from "@/lib/villkorsbilagor";
import OrderConfirmationEmail, {
  type OrderConfirmationProps,
  type OrderLineItem,
} from "@/emails/order-confirmation";
import ShippingConfirmationEmail, {
  type ShippingConfirmationProps,
} from "@/emails/shipping-confirmation";
import RefundConfirmationEmail, {
  type RefundConfirmationProps,
} from "@/emails/refund-confirmation";
import OrderCancellationEmail, {
  type OrderCancellationProps,
} from "@/emails/order-cancellation";
import { fanoutToCacheWarmer, shouldFanoutToCacheWarmer } from "@/lib/webhook-fanout";
import { handleAbandonedCheckoutCreated } from "@/lib/handlers/abandoned-checkout-handler";
import { onWixOrderCreatedForAbandonedCart } from "@/lib/handlers/order-conversion-hook";
import { recordOrder } from "@/lib/order-record";
import { uppdateraOrderliggareTyst } from "@/lib/medlem/liggare";
import { betalningstext } from "@/lib/order-betalning";
import { landnamn } from "@/lib/landnamn";
import { claimOrderConfirmation, releaseOrderConfirmation } from "@/lib/order-confirmation-dedup";
import { claimWebhookEmail, releaseWebhookEmail } from "@/lib/webhook-email-dedup";
import { registerWith17Track } from "@/lib/track17";
import { koaSandning, slaIhopRader, slappVantande, taVantande } from "@/lib/shipping-email-batch";
import {
  delaSparningsnummer,
  fraktmejlAmne,
  sandningarIFulfillment,
  skickaVantande,
  taEmotFulfillments,
  type KoadSandning,
  type Utskick,
} from "@/lib/fraktmejl-rader";
import { resolveOrderId } from "@/lib/wix-order-lookup";
import { radensVal } from "@/lib/wix-order-fields";
import { maskCarrierOrUndefined, transportorText } from "@/lib/carrier-mask";
import { sparning } from "@/lib/wix-lager";
import { metaCapiConfigured, sendMetaCapiEvent } from "@/lib/meta-capi";
import { firePush } from "@/lib/push-send";
import { getProducts } from "@/lib/products";
import { endLiveAuctionsForProducts } from "@/lib/auction-sold";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FROM = "Fyndplats <orders@fyndplats.se>";
const REPLY_TO = "info@fyndplats.com";

// JWT-verifiering: Wix skickar antingen en ren JWT-sträng som body, eller
// ett JSON-objekt som omsluter en payload. Vi hanterar båda.
//
// Multi-key (2026-06-17): env-värdet kan vara EN PEM eller FLERA PEMer
// separerade med `-----END PUBLIC KEY-----` följt av `-----BEGIN PUBLIC KEY-----`
// (alltså bara klistra in dem efter varandra). Vi provar varje nyckel i
// ordning — accepterar JWT:n om någon matchar. Detta hanterar nyckel-rotation
// och flera signing sources (My New App-4, Headless OAuth, etc) utan att
// vi behöver veta exakt vilken som signerade.
function splitPublicKeys(pem: string): string[] {
  if (!pem) return [];
  // Normalisera literala "\n" → riktiga radbrytningar. Vanligt env-var-misstag:
  // klistrar man in PEM:en med "\n" i stället för radbrytningar blir den
  // oparserbar och verifieringen faller tyst (ser ut som "fel nyckel"). Ofarligt
  // när värdet redan har riktiga radbrytningar (då finns inga literala "\n").
  pem = pem.replace(/\\n/g, "\n");
  // Splitta på "-----END PUBLIC KEY-----" → behåll suffixet på varje del
  const parts = pem.split(/(-----END PUBLIC KEY-----)/).reduce<string[]>((acc, part, i, arr) => {
    if (i % 2 === 0 && i + 1 < arr.length) {
      acc.push((part + arr[i + 1]).trim());
    } else if (i % 2 === 0 && part.trim()) {
      // Hängande del utan END-marker — ignorera
    }
    return acc;
  }, []);
  return parts.filter((p) => /-----BEGIN PUBLIC KEY-----/.test(p));
}

function verifyJwt(token: string, publicKeyPem: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  let header: { alg?: string };
  try {
    header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  // Wix använder RS256 för webhook-JWT:er. Hårdkodat — accept INTE `none`.
  if (header.alg !== "RS256") return null;

  const data = `${headerB64}.${payloadB64}`;
  const signature = Buffer.from(sigB64, "base64url");

  // Prova varje publik nyckel. Accepterar om någon matchar.
  const keys = splitPublicKeys(publicKeyPem);
  let matched = false;
  for (const key of keys) {
    try {
      const verifier = crypto.createVerify("RSA-SHA256");
      verifier.update(data);
      verifier.end();
      if (verifier.verify(key, signature)) {
        matched = true;
        break;
      }
    } catch {
      // ogiltig PEM — hoppa över
    }
  }
  if (!matched) return null;

  try {
    return JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

// Wix:s eCom-event-format (v2 webhooks): payload har shape
// {
//   id, entityFqdn: "wix.ecom.v1.order", slug: "created", entityId,
//   createdEvent?: { entity },          // för creates
//   updatedEvent?: { currentEntity },   // för updates
//   actionEvent?: { body: { order } },  // för action-events (canceled, fulfilled)
//   eventTime,
// }
// Legacy/v1 payloads har `eventType` och `data: "<JSON-stringified>"` istället.
// Vi normaliserar till en composite eventType (entityFqdn.slug) + plockar ut
// den faktiska entiteten från rätt wrapper.
interface WixEventEnvelope {
  id?: string;
  instanceId?: string;
  eventType?: string;
  slug?: string;
  entityFqdn?: string;
  entityId?: string;
  data?: unknown;
  actionEvent?: { body?: string | Record<string, unknown> | object; bodyAsJson?: unknown };
  createdEvent?: { entity?: unknown };
  updatedEvent?: { entity?: unknown; currentEntity?: unknown };
  deletedEvent?: { entity?: unknown };
  // Fallback för ren payload utan envelope
  [key: string]: unknown;
}

interface UnwrapResult {
  eventType: string;
  entity: Record<string, unknown>;
  entityFqdn?: string;
  slug?: string;
  entityId?: string;
}

// Wix v2 wraps the real webhook envelope inside `data` (sometimes DOUBLY
// stringified inside another `data`). The actual envelope — with claims like
// entityFqdn / slug / entityId / *Event — lives one or two parse-hops deeper.
// We unwrap until we find that layer. Backward-compat: if payload already has
// these claims at the top level (legacy v1, test-payloads), we return it as-is.
function unwrapDataLayers(payload: unknown): Record<string, unknown> {
  let layer: unknown = payload;
  // Batched events sometimes arrive as an array at the JWT root — peek at [0].
  if (Array.isArray(layer) && layer.length > 0) layer = layer[0];

  // Max 5 hops (in practice Wix doubles at most). Guards against pathological loops.
  for (let i = 0; i < 5; i++) {
    if (!layer || typeof layer !== "object" || Array.isArray(layer)) break;
    const obj = layer as Record<string, unknown>;
    // Real envelope reached as soon as we see the canonical claims directly.
    // OBS: `eventType` ensam räknas INTE — Wix sätter ofta en sammanfattande
    // eventType på en yttre wrapper (t.ex. "wix.ecom.v1.order_approved") medan
    // entityFqdn/slug/entityId/actionEvent ligger ett lager djupare. Stannar vi
    // på den nivån får vi `entity = {data: "..."}` istället för ordern, vilket
    // gör att kund-extraktionen failar och mejlet skippas.
    if (
      typeof obj.entityFqdn === "string" ||
      typeof obj.slug === "string" ||
      typeof obj.entityId === "string" ||
      obj.createdEvent !== undefined ||
      obj.updatedEvent !== undefined ||
      obj.deletedEvent !== undefined ||
      obj.actionEvent !== undefined
    ) {
      return obj;
    }
    // Pure {data:"<json>"} wrapper → parse and dig.
    if (typeof obj.data === "string") {
      try {
        layer = JSON.parse(obj.data);
        if (Array.isArray(layer) && layer.length > 0) layer = layer[0];
        continue;
      } catch {
        break;
      }
    }
    break;
  }
  return (layer && typeof layer === "object" && !Array.isArray(layer)
    ? (layer as Record<string, unknown>)
    : (payload as Record<string, unknown>));
}

function unwrap(payload: Record<string, unknown>): UnwrapResult {
  const env = unwrapDataLayers(payload) as WixEventEnvelope;
  const entityFqdn = typeof env.entityFqdn === "string" ? env.entityFqdn : undefined;
  const slug = typeof env.slug === "string" ? env.slug : undefined;
  const entityId = typeof env.entityId === "string" ? env.entityId : undefined;

  // Composite eventType: entityFqdn.slug är Wix:s kanoniska v2-identifierare
  // (t.ex. "wix.ecom.v1.order.created"). Legacy-payloads har bara `eventType`
  // eller `slug` ensamt — vi faller tillbaka på dem för bakåtkompatibilitet.
  let eventType = "";
  if (typeof env.eventType === "string" && env.eventType) {
    eventType = env.eventType;
  } else if (entityFqdn && slug) {
    eventType = `${entityFqdn}.${slug}`;
  } else {
    eventType = slug ?? entityFqdn ?? "";
  }
  eventType = eventType.toLowerCase();

  // Plocka ut entity från rätt wrapper. Ordning:
  //   createdEvent.entity            — Order Created, Abandoned Checkout Created
  //   updatedEvent.currentEntity     — Order With Fulfillments Updated, Refund Completed
  //   updatedEvent.entity            — sällsynt variant
  //   deletedEvent.entity            — deletes
  //   actionEvent.body (.order)      — Order Canceled, Order Fulfilled
  //   actionEvent.bodyAsJson         — Events V3 (guest_order_canceled m.fl.)
  //   data                           — legacy v1, ev. JSON-strängad
  //   payload                        — sista utvägen (testpayloads utan envelope)
  let entity: unknown = undefined;
  if (env.createdEvent && (env.createdEvent as { entity?: unknown }).entity !== undefined) {
    entity = (env.createdEvent as { entity: unknown }).entity;
  } else if (env.updatedEvent && (env.updatedEvent as { currentEntity?: unknown }).currentEntity !== undefined) {
    entity = (env.updatedEvent as { currentEntity: unknown }).currentEntity;
  } else if (env.updatedEvent && (env.updatedEvent as { entity?: unknown }).entity !== undefined) {
    entity = (env.updatedEvent as { entity: unknown }).entity;
  } else if (env.deletedEvent && (env.deletedEvent as { entity?: unknown }).entity !== undefined) {
    entity = (env.deletedEvent as { entity: unknown }).entity;
  } else if (env.actionEvent?.body !== undefined) {
    const body = env.actionEvent.body;
    if (typeof body === "string") {
      try {
        entity = JSON.parse(body);
      } catch {
        entity = {};
      }
    } else {
      entity = body;
    }
    // actionEvent.body wrappar ofta entiteten i `.order` (Order Canceled, Order
    // Fulfilled). Packa upp ett steg så extractors:erna ser order-fälten direkt.
    if (entity && typeof entity === "object" && "order" in (entity as Record<string, unknown>)) {
      const inner = (entity as { order?: unknown }).order;
      if (inner && typeof inner === "object") entity = inner;
    }
  } else if (env.actionEvent && (env.actionEvent as { bodyAsJson?: unknown }).bodyAsJson !== undefined) {
    entity = (env.actionEvent as { bodyAsJson: unknown }).bodyAsJson;
  } else if (env.data !== undefined) {
    const data = env.data;
    if (typeof data === "string") {
      try {
        entity = JSON.parse(data);
      } catch {
        entity = {};
      }
    } else {
      entity = data;
    }
  } else {
    entity = payload;
  }

  return {
    eventType,
    entity: (entity as Record<string, unknown>) || {},
    entityFqdn,
    slug,
    entityId,
  };
}

// Hjälpfunktion för att plocka första icke-tom-sträng från flera kandidater.
function firstStr(...vals: unknown[]): string | undefined {
  for (const v of vals) {
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return undefined;
}

// Konvertera Wix penningformat ({ amount: "199.00", currency: "SEK" }) till tal.
function moneyNum(v: unknown): number {
  if (v == null) return 0;
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = Number.parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  }
  if (typeof v === "object") {
    const obj = v as { amount?: unknown; value?: unknown };
    return moneyNum(obj.amount ?? obj.value);
  }
  return 0;
}

function moneyCurrency(v: unknown, fallback = "SEK"): string {
  if (v && typeof v === "object") {
    const c = (v as { currency?: string }).currency;
    if (c) return c;
  }
  return fallback;
}

function formatSvDate(iso: string | undefined): string {
  if (!iso) return new Date().toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" });
  const d = new Date(iso);
  if (isNaN(d.getTime())) return new Date().toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" });
  return d.toLocaleDateString("sv-SE", { day: "numeric", month: "long", year: "numeric" });
}

// Plocka ut kundens första namn + e-post oavsett om ordern kommer som
// "buyerInfo", "billingInfo", eller "recipientInfo".
export function extractCustomer(order: Record<string, unknown>): { firstName: string; email: string } | null {
  const buyer = (order.buyerInfo ?? order.buyer) as Record<string, unknown> | undefined;
  const billing = (order.billingInfo ?? order.billing) as Record<string, unknown> | undefined;
  const recipient = (order.recipientInfo ?? order.recipient) as Record<string, unknown> | undefined;

  const billingContact = (billing as { contactDetails?: Record<string, unknown> } | undefined)?.contactDetails;
  const recipientContact = (recipient as { contactDetails?: Record<string, unknown> } | undefined)?.contactDetails;

  const email =
    firstStr(
      buyer?.email,
      (buyer as { contactDetails?: { email?: string } } | undefined)?.contactDetails?.email,
      (billingContact as { email?: string } | undefined)?.email,
      (recipientContact as { email?: string } | undefined)?.email,
      order.buyerEmail,
    ) ?? "";

  const firstName =
    firstStr(
      (buyer as { contactDetails?: { firstName?: string } } | undefined)?.contactDetails?.firstName,
      buyer?.firstName,
      (billingContact as { firstName?: string } | undefined)?.firstName,
      (recipientContact as { firstName?: string } | undefined)?.firstName,
    ) ?? "kund";

  if (!email) return null;
  return { firstName, email };
}

function extractOrderNumber(order: Record<string, unknown>): string {
  return firstStr(order.number, order.orderNumber, order._id, order.id) ?? "—";
}

function extractCustomerPhone(order: Record<string, unknown>): string | undefined {
  const buyer = (order.buyerInfo ?? order.buyer) as Record<string, unknown> | undefined;
  const billing = (order.billingInfo ?? order.billing) as Record<string, unknown> | undefined;
  const recipient = (order.recipientInfo ?? order.recipient) as Record<string, unknown> | undefined;
  const billingContact = (billing as { contactDetails?: Record<string, unknown> } | undefined)?.contactDetails;
  const recipientContact = (recipient as { contactDetails?: Record<string, unknown> } | undefined)?.contactDetails;
  return firstStr(
    (buyer as { contactDetails?: { phone?: string } } | undefined)?.contactDetails?.phone,
    buyer?.phone,
    (billingContact as { phone?: string } | undefined)?.phone,
    (recipientContact as { phone?: string } | undefined)?.phone,
  );
}

function extractItems(order: Record<string, unknown>): OrderLineItem[] {
  const lineItems = (order.lineItems ?? order.items) as Array<Record<string, unknown>> | undefined;
  if (!Array.isArray(lineItems)) return [];
  return lineItems.map((li) => {
    const name =
      firstStr(li.productName as string | undefined, (li.productName as { original?: string } | undefined)?.original, li.name) ?? "Produkt";
    const qty = Number(li.quantity ?? 1) || 1;
    const unitPrice = moneyNum(li.price ?? li.priceData ?? li.unitPrice);
    const lineTotal = moneyNum(li.totalPriceAfterTax ?? li.totalPrice ?? li.lineItemTotal ?? unitPrice * qty);
    const imageUrl = firstStr(
      (li.image as { url?: string } | undefined)?.url,
      li.image as string | undefined,
      (li.productMedia as { url?: string } | undefined)?.url,
    );
    // Alla val på raden, inte bara det första (radensVal).
    const variant = firstStr(radensVal(li), li.variantName as string | undefined);
    return { name, qty, unitPrice, lineTotal, imageUrl, variant };
  });
}

function extractShippingAddress(order: Record<string, unknown>) {
  const recipient = (order.recipientInfo ?? order.recipient ?? order.shippingInfo) as
    | Record<string, unknown>
    | undefined;
  // Wix v3 ecom: recipientInfo.address har { addressLine, city, postalCode, country, fullName }
  const addr =
    ((recipient?.address ?? recipient?.shippingDestination) as Record<string, unknown> | undefined) ??
    ((order.shippingInfo as { logistics?: { shippingDestination?: { address?: Record<string, unknown> } } } | undefined)?.logistics?.shippingDestination?.address);
  const contact = recipient?.contactDetails as Record<string, unknown> | undefined;
  const fullName = firstStr(
    contact ? `${contact.firstName ?? ""} ${contact.lastName ?? ""}`.trim() : undefined,
    recipient?.fullName as string,
  );
  return {
    fullName,
    addressLine: firstStr(addr?.addressLine as string, addr?.addressLine1 as string, addr?.streetAddress as string),
    city: firstStr(addr?.city as string),
    postalCode: firstStr(addr?.postalCode as string, addr?.zipCode as string),
    country: landnamn(addr?.country as string | undefined, addr?.countryFullname as string | undefined),
  };
}

export function buildOrderConfirmationProps(order: Record<string, unknown>): OrderConfirmationProps | null {
  const customer = extractCustomer(order);
  if (!customer) return null;
  const items = extractItems(order);
  const currency = moneyCurrency(order.priceSummary ?? order.totals ?? order.currency, "SEK");
  const totals = (order.priceSummary ?? order.totals) as Record<string, unknown> | undefined;
  const subtotal = moneyNum(totals?.subtotal);
  const shipping = moneyNum(totals?.shipping);
  const discount = moneyNum(totals?.discount);
  const total = moneyNum(totals?.total ?? totals?.totalPrice);
  // Momsen. `priceSummary.tax` är förstahandsvalet; `taxInfo.totalTax` är samma
  // siffra summerad från raderna och finns med som reserv för nyttolaster där
  // priceSummary saknar fältet. 0 = ingen momsrad på kvittot.
  const tax =
    moneyNum(totals?.tax) ||
    moneyNum((order.taxInfo as { totalTax?: unknown } | undefined)?.totalTax);

  const payment = firstStr(
    (order.paymentSummary as { paymentMethods?: Array<{ method?: string }> } | undefined)?.paymentMethods?.[0]?.method,
    (order.billingInfo as { paymentMethod?: string } | undefined)?.paymentMethod,
  );

  return {
    firstName: customer.firstName,
    orderNumber: extractOrderNumber(order),
    orderDate: formatSvDate(firstStr(order.createdDate as string, order._createdDate as string)),
    items,
    subtotal,
    tax: tax || undefined,
    shipping,
    discount: discount || undefined,
    total,
    currency,
    shippingAddress: extractShippingAddress(order),
    // En obetald fakturaorder har inget betalsätt i Wix (lib/order-betalning.ts).
    paymentMethod: betalningstext(order, payment),
    orderUrl: undefined,
  };
}

/** Sändningens spårningsinfo: fulfillmentens, annars orderns. */
function sparningsinfo(
  fulfillment: Record<string, unknown> | undefined,
  order: Record<string, unknown>,
): Record<string, unknown> | undefined {
  return (
    (fulfillment?.trackingInfo as Record<string, unknown> | undefined) ??
    ((order.shippingInfo as Record<string, unknown> | undefined)?.tracking as Record<string, unknown> | undefined)
  );
}

// KRITISKT: maska carrier. AliExpress-fulfillment fyller detta fält med
// "Cainiao" / "AliExpress Standard Shipping" — rått hade kunden sett
// "Transportör: Cainiao" i fraktmejlet och dropship-ursprunget läckt. Samma
// fail-safe-maskering som notis-/push-flödena (lib/carrier-mask): okänd/
// ursprungs-carrier → undefined (transportör-raden döljs helt).
function maskatBud(fulfillment: Record<string, unknown> | undefined, order: Record<string, unknown>): string | undefined {
  const trackingInfo = sparningsinfo(fulfillment, order);
  return maskCarrierOrUndefined(
    firstStr(
      trackingInfo?.shippingProvider as string,
      trackingInfo?.carrier as string,
      fulfillment?.shippingProvider as string,
    ),
  );
}

/**
 * Budet på den sändning i Wix som bär numret (maskerat, maskatBud), eller
 * undefined när ingen sändning bär det. För 17TRACK-registreringen.
 */
function budForNummer(
  fulfillments: Record<string, unknown>[],
  trackingNumber: string,
  order: Record<string, unknown>,
): string | undefined {
  const f = fulfillments.find((x) => sandningarIFulfillment(x).some((s) => s.trackingNumber === trackingNumber));
  return f ? maskatBud(f, order) : undefined;
}

function buildShippingProps(
  payload: Record<string, unknown>,
): { props: ShippingConfirmationProps; email: string; nummer: string[]; bud?: string } | null {
  // Webhook kan komma som "order_updated" med status-fält eller specifik
  // shipment-event. Vi accepterar både `order` rooten och en nestad payload.
  const order = (payload.order ?? payload) as Record<string, unknown>;
  const customer = extractCustomer(order);
  if (!customer) return null;

  const fulfillment = ((payload.fulfillment ?? order.fulfillments) as
    | Record<string, unknown>
    | Array<Record<string, unknown>>
    | undefined);
  const firstFulfill = Array.isArray(fulfillment) ? fulfillment[0] : fulfillment;
  const trackingInfo = sparningsinfo(firstFulfill, order);

  // Fältet kan bära flera nummer, ett per paket ("A, B" när en vara kom i
  // flera kartonger, lib/fraktmejl-rader). Mejlet bygger på det första; den som
  // behöver alla läser `nummer`. Hela strängen blir aldrig ett nummer.
  const nummer = delaSparningsnummer(
    firstStr(
      trackingInfo?.trackingNumber as string,
      payload.trackingNumber as string,
      firstFulfill?.trackingNumber as string,
    ),
  );
  const trackingNumber = nummer[0];
  // transportorText ger raden samma ord som /sparning: ett DPD-nummer blir
  // "DPD, delas ut av PostNord i Sverige" även när fulfillmenten säger
  // "Postnord" (42 av 46 DPD-paket, audit 2026-10-15).
  const bud = maskatBud(firstFulfill, order);
  const carrier = transportorText(trackingNumber, bud);

  // Filtrera till BARA den här sändningens rader. Vid delad leverans har varje
  // fulfillment egna `lineItems` ({ id, quantity }) som refererar orderns rader
  // på `id`. extractItems(order) är 1:1-justerad med order.lineItems → zippa på
  // index och behåll bara raderna i sändningen (med sändningens quantity).
  // Defensivt: saknas fulfillment.lineItems eller matchar inga id → alla rader.
  const allItems = extractItems(order);
  const orderLineItems = (order.lineItems ?? order.items) as Array<Record<string, unknown>> | undefined;
  const fulLineItems = firstFulfill?.lineItems as
    | Array<{ id?: string; _id?: string; lineItemId?: string; quantity?: number }>
    | undefined;
  let items: { name: string; qty: number; imageUrl?: string; variant?: string }[];
  if (Array.isArray(fulLineItems) && fulLineItems.length > 0 && Array.isArray(orderLineItems)) {
    const qtyById = new Map<string, number>();
    for (const fli of fulLineItems) {
      const id = String(fli.id ?? fli._id ?? fli.lineItemId ?? "");
      if (id) qtyById.set(id, (qtyById.get(id) ?? 0) + (Number(fli.quantity) || 1));
    }
    items = [];
    orderLineItems.forEach((oli, idx) => {
      const id = String((oli.id ?? oli._id) ?? "");
      const q = id ? qtyById.get(id) : undefined;
      const base = allItems[idx];
      if (q != null && base) {
        items.push({ name: base.name, qty: q, imageUrl: base.imageUrl, variant: base.variant });
      }
    });
    if (items.length === 0) items = allItems.map((it) => ({ name: it.name, qty: it.qty, imageUrl: it.imageUrl, variant: it.variant }));
  } else {
    items = allItems.map((it) => ({ name: it.name, qty: it.qty, imageUrl: it.imageUrl, variant: it.variant }));
  }

  return {
    props: {
      firstName: customer.firstName,
      orderNumber: extractOrderNumber(order),
      trackingNumber,
      carrier,
      items,
    },
    email: customer.email,
    nummer,
    bud,
  };
}

function buildCancellationProps(payload: Record<string, unknown>): { props: OrderCancellationProps; email: string } | null {
  // Cancel-events: kan vara på `order` med status="CANCELED" eller eget event.
  const order = (payload.order ?? payload) as Record<string, unknown>;
  const customer = extractCustomer(order);
  if (!customer) return null;

  const totals = (order.priceSummary ?? order.totals) as Record<string, unknown> | undefined;
  const totalAmount = moneyNum(totals?.total ?? totals?.totalPrice);
  const currency = moneyCurrency(totals ?? order.currency, "SEK");

  const paymentMethod = firstStr(
    (order.paymentSummary as { paymentMethods?: Array<{ method?: string }> } | undefined)?.paymentMethods?.[0]?.method,
    (order.billingInfo as { paymentMethod?: string } | undefined)?.paymentMethod,
  );

  // Cancellation reason kan ligga på flera platser
  const cancellationReason = firstStr(
    (order.cancellation as { reason?: string } | undefined)?.reason,
    payload.reason as string,
    (order as { cancellationReason?: string }).cancellationReason,
  );

  // refundInitiated: om payload har refund-info, då sker det parallellt
  const refundInitiated = Boolean(
    payload.refund ||
    (order.refunds as Array<unknown> | undefined)?.length,
  );

  const cancellationDate = formatSvDate(firstStr(
    (order.cancellation as { date?: string } | undefined)?.date,
    order.updatedDate as string,
    order._updatedDate as string,
  ));

  return {
    props: {
      firstName: customer.firstName,
      orderNumber: extractOrderNumber(order),
      cancellationDate,
      totalAmount,
      currency,
      paymentMethod,
      cancellationReason,
      refundInitiated,
    },
    email: customer.email,
  };
}

function buildRefundProps(payload: Record<string, unknown>): { props: RefundConfirmationProps; email: string } | null {
  // Refund-events: kan vara på `order` (med refund-array) eller eget event.
  const order = (payload.order ?? payload) as Record<string, unknown>;
  const customer = extractCustomer(order);
  if (!customer) return null;
  const refund = (payload.refund ?? (order.refunds as Array<Record<string, unknown>> | undefined)?.[0]) as
    | Record<string, unknown>
    | undefined;

  // Faktiskt återbetalat belopp ligger på refund.summary.refunded (Price) i
  // Wix RefundCompleted-eventet — INTE på refund.amount. Läs det. Fall ALDRIG
  // tillbaka på orderns totalsumma: vid DELVIS återbetalning rapporterade det
  // hela ordersumman till kunden (för högt belopp → tvist).
  const summary = (refund?.summary ?? {}) as { refunded?: unknown; requestedRefund?: unknown };
  const amount =
    moneyNum(summary.refunded) ||
    moneyNum(summary.requestedRefund) ||
    moneyNum(refund?.amount ?? refund?.totalRefundedAmount ?? payload.amount) ||
    // SISTA utväg om inget belopp-fält finns i payloaden alls: orderns total. Detta
    // är inte längre default-vägen (summary.refunded läses FÖRST), så det
    // överrapporterar inte delvis-refunds — men hindrar ett "0 kr"-mejl om Wix
    // skulle skicka en oväntad payload-shape.
    moneyNum((order.priceSummary as { total?: unknown } | undefined)?.total);
  const currency = moneyCurrency(summary.refunded ?? refund?.amount ?? order.priceSummary, "SEK");
  const reason = firstStr(refund?.reason as string, payload.reason as string);

  return {
    props: {
      firstName: customer.firstName,
      orderNumber: extractOrderNumber(order),
      refundAmount: amount,
      currency,
      refundReason: reason,
    },
    email: customer.email,
  };
}

// Persist (tracking_number → customer) for the SMS-forwarding flow. The
// /api/sms-inbound handler reads these rows to map an incoming carrier
// SMS back to the real customer's email. Idempotent via the insert claim — Wix
// can fire fulfillments_updated multiple times for the same shipment.
async function upsertTrackingMapping(opts: {
  trackingNumber: string;
  orderId: string | null;
  customerEmail: string;
  customerName: string | null;
  customerPhone: string | null;
  /** false: anroparen registrerar hos 17TRACK själv, efter mejlet (taEmotFulfillments). */
  registrera?: boolean;
  /** Budet på sändningen i Wix (maskerat). 17TRACK-registreringen går efter det (lib/track17 hintForBud). */
  bud?: string;
}): Promise<"new" | "duplicate" | "error" | "collision"> {
  try {
    // Anspråket är en insert som vägrar ett nummer som finns (lib/wix-lager.ts).
    // Det är vår dedup-signal: "new" = första gången vi ser den här sändningen
    // (= mejla), "duplicate" = Wix-omfyrning (= hoppa mejl).
    const ny = await sparning.skapa({
      trackingNumber: opts.trackingNumber,
      orderId: opts.orderId,
      customerEmail: opts.customerEmail,
      customerName: opts.customerName,
      customerPhone: opts.customerPhone,
      status: "in_transit",
    });
    if (ny) {
      // NY sändning: registrera spårnumret hos 17TRACK (sv + dest SE) så
      // push-webhooken (app/api/track17-webhook) fyrar PROAKTIVT vid Delivered/
      // OutForDelivery — inte först när kunden råkar öppna /sparning. Velo-style.
      // Idempotent på 17TRACK-sidan; aldrig kastande (fångar internt + 3s timeout).
      if (opts.registrera !== false) await registerWith17Track(opts.trackingNumber, opts.orderId, opts.bud);
      return "new";
    }
    // Konflikt på tracking_number. Antingen en benign Wix-omfyrning av SAMMA
    // sändning (→ "duplicate"), ELLER — farligt — två OLIKA kunder på samma
    // spårnummer (AliExpress återanvänder ibland nummer). I det senare fallet kan
    // vi inte avgöra vem en framtida push/SMS gäller → KARANTÄN: markera raden
    // 'ambiguous' så varken push eller SMS auto-notifierar (inkl. hämtkod) fel
    // kund. findMapping i båda flödena exkluderar 'ambiguous'. Hanteras manuellt.
    const row = await sparning.hamta(opts.trackingNumber);
    if (
      row &&
      row.status !== "ambiguous" &&
      row.customer_email &&
      opts.customerEmail &&
      row.customer_email.trim().toLowerCase() !== opts.customerEmail.trim().toLowerCase()
    ) {
      await sparning.sattStatus(opts.trackingNumber, "ambiguous");
      console.error(
        `[wix-webhook] tracking_number-KOLLISION ${opts.trackingNumber}: ${row.customer_email} vs ${opts.customerEmail} → karantän (auto-notiser stoppade, hantera manuellt)`,
      );
      return "collision";
    }
    return "duplicate";
  } catch (err) {
    console.error("[wix-webhook] tracking_mapping insert failed", err);
    return "error";
  }
}

// Klassificera event-typ. Wix v2 ger oss `entityFqdn + slug` som unik nyckel
// (t.ex. "wix.ecom.v1.order.created"). Vi matchar FÖRST på den exakta strängen,
// och faller tillbaka på substring-matchning för legacy/test-payloads.
//
// Mappning (verifierad mot https://dev.wix.com/docs/api-reference/...):
//   wix.ecom.v1.order.created                          → order_created
//   wix.ecom.v1.order.canceled                         → order_cancelled
//   wix.ecom.v1.order.fulfilled                        → order_shipped (legacy)
//   wix.ecom.v1.fulfillments.updated                   → order_fulfillments_updated
//   wix.ecom.v1.order_transactions.refund_completed    → refund
//   wix.ecom.v1.abandoned_checkout.created             → abandoned_checkout_created
type EventKind =
  | "order_created"
  | "order_shipped"                  // Order Fulfilled (slug=fulfilled) — full order i payload
  | "order_fulfillments_updated"     // Fulfillments Updated — bara orderId+fulfillments, måste fetcha order
  | "refund"
  | "order_cancelled"
  | "abandoned_checkout_created"
  | "unknown";

function classify(
  eventType: string,
  entityFqdn: string | undefined,
  slug: string | undefined,
  payload: Record<string, unknown>,
): EventKind {
  const t = eventType.toLowerCase();
  const fqdn = (entityFqdn ?? "").toLowerCase();
  const s = (slug ?? "").toLowerCase();

  // 1. Exakt composite-matchning (Wix v2 kanoniska events)
  // Order Created skickas i praktiken med slug="approved" (NY checkout godkänd
  // av Klarna → ordern blir live i Wix). "created" och "placed" är legacy/
  // alternativa namn. Alla tre behandlas som order_created.
  if (fqdn === "wix.ecom.v1.order" && (s === "approved" || s === "created" || s === "placed")) return "order_created";
  if (fqdn === "wix.ecom.v1.order" && s === "canceled") return "order_cancelled";
  if (fqdn === "wix.ecom.v1.order" && s === "fulfilled") return "order_shipped";
  if (fqdn === "wix.ecom.v1.fulfillments" && s === "updated") return "order_fulfillments_updated";
  if (fqdn === "wix.ecom.v1.order_transactions" && s === "refund_completed") return "refund";
  if (fqdn === "wix.ecom.v1.abandoned_checkout" && s === "created") return "abandoned_checkout_created";

  // 2. Substring-fallback (legacy event-typer, testpayloads, framtida varianter)
  if (t.includes("abandoned_checkout") && (t.includes("created") || s === "created")) return "abandoned_checkout_created";
  if (t.includes("refund")) return "refund";
  // Cancellation FÖRE "shipped"/"fulfillment" — "order_canceled" får inte
  // misstolkas som leverans.
  if (t.includes("cancel")) return "order_cancelled";
  if (t.includes("fulfillment")) return "order_fulfillments_updated";
  if (t.includes("shipped") || t.includes("shipment") || t.includes("fulfilled")) return "order_shipped";
  if (t.includes("order_created") || t.includes("ordercreated") || t.includes("order_approved")) return "order_created";

  // Fallback: kolla payload-shape
  if (payload.refund || (payload as { fulfillment?: unknown }).fulfillment || (payload as { fulfillments?: unknown }).fulfillments) {
    if (payload.refund) return "refund";
    return "order_fulfillments_updated";
  }
  return "unknown";
}

// Fetch full order from Wix eCom API. Used by Fulfillments Updated where the
// webhook payload only contains { orderId, fulfillments[] } — no customer
// email or line items. Same auth as lib/order-sync.ts. Returns null on any
// failure (callers ack 200 + handled:false; we never block the webhook).
//
// TAR ÄVEN ETT LÄSBART ORDERNUMMER. Wix endpoint gör det inte — den slår bara
// upp på GUID:t — men `tracking_mapping.order_id` bär numret ("10019"), och
// därifrån kommer både leveransmejlets ordersammanfattning och omdömeslänkens
// token. Utan uppslaget svarade /omdome/<token> 404 för kunden och
// ordersammanfattningen föll tyst bort ur mejlet (2026-08-22). Ett GUID kostar
// ingen extra rundtur; se lib/wix-order-lookup.ts.
export async function fetchWixOrder(orderId: string): Promise<Record<string, unknown> | null> {
  const key = process.env.WIX_API_KEY;
  const site = process.env.WIX_SITE_ID;
  if (!key || !site || !orderId) {
    console.warn(
      `[wix-webhook] fetchWixOrder: saknad config (key=${Boolean(key)}, site=${Boolean(site)}, orderId=${Boolean(orderId)})`,
    );
    return null;
  }
  const id = await resolveOrderId(orderId);
  if (!id) {
    console.warn(`[wix-webhook] fetchWixOrder(${orderId}): varken GUID eller känt ordernummer`);
    return null;
  }
  try {
    const res = await fetch(`https://www.wixapis.com/ecom/v1/orders/${encodeURIComponent(id)}`, {
      method: "GET",
      headers: {
        Authorization: key,
        "wix-site-id": site,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      // Tidsgräns för att fånga en HÄNGNING (inte normal latens): detta körs i
      // webhookens request-väg (fulfillments/refund) och en TCP-hängning skulle
      // annars blockera ända till Vercels function-timeout → Wix-retry-storm.
      // 8s (inte 3s som de icke-kritiska pingsen i meta-capi/track17): vid timeout
      // ack:ar vi 200 handled:false UTAN retry, så mejlet tappas — därför tillåter
      // vi normal/långsam Wix-latens och bryter bara på en äkta hängning.
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      console.warn(`[wix-webhook] fetchWixOrder(${orderId}) → HTTP ${res.status}: ${txt.slice(0, 200)}`);
      return null;
    }
    const json = (await res.json()) as { order?: Record<string, unknown> };
    return json.order ?? null;
  } catch (err) {
    console.error(`[wix-webhook] fetchWixOrder(${orderId}) fel`, err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Autentisering via Wix-API-lookup (när JWT-signaturen inte kan verifieras)
//
// Bakgrund (2026-06/07): Wix signerar order-webhookarna med en nyckel vars `kid`
// (BvAsX-sT) INTE matchar den publika nyckeln Dev Center exponerar → RS256-
// verifieringen faller för VARJE äkta webhook (Wix-plattformsproblem). Utan en
// väg runt detta står valet mellan att avvisa allt (kunder får inga mejl) eller
// släppa förbi ALLT overifierat (WIX_WEBHOOK_ALLOW_UNVERIFIED=true → spoofbart).
//
// Fallback: när signaturen inte kan verifieras, dekoda payloaden ändå, plocka ut
// order-GUID:t och SLÅ UPP ordern i Wix eCom API. Finns ordern → eventet gäller
// en RIKTIG order i vår butik. En angripare kan inte hitta på ett giltigt Wix-
// order-GUID (oskrivbara UUID:n som bara går att få genom att själv lägga ordern
// eller bryta sig in i Wix) → detta autentiserar eventet UTAN signaturen och
// låter oss återgå till WIX_WEBHOOK_ALLOW_UNVERIFIED=false (säkert default).
// ---------------------------------------------------------------------------

// Dekoda JWT-payloaden UTAN signaturverifiering. Enbart för lookup-autentiseringen
// nedan — payloaden litas INTE på förrän ordern bekräftats finnas i Wix.
function decodeJwtPayloadUnverified(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
}

// Vilket order-GUID ska slås upp för att autentisera detta event?
//   order_created/shipped/cancelled → entity ÄR ordern (entityId / _id / id)
//   order_fulfillments_updated      → entityId = fulfillment-id; order i entity.orderId
//   refund                          → transaktion; order i entity.orderId (entityId = tx-id)
//   abandoned_checkout/unknown      → ingen order → går ej att lookup-verifiera
//     (abandoned-cart-flödet drivs redan av pollern lib/abandoned-checkout-poll,
//      webhooken var aldrig kopplad i prod → ett 401 här tappar inget).
function orderIdForVerification(
  kind: EventKind,
  entity: Record<string, unknown>,
  entityId: string | undefined,
): string | undefined {
  switch (kind) {
    case "order_created":
    case "order_shipped":
    case "order_cancelled":
      return firstStr(entityId, entity._id as string, entity.id as string);
    case "order_fulfillments_updated":
      return firstStr(entity.orderId as string);
    case "refund":
      return firstStr(entity.orderId as string, entityId);
    default:
      return undefined;
  }
}

// Positiv, minnesbunden cache: order-GUID → hämtad order. Lookup-autentiseringen
// fyrar för SAMMA order flera gånger (Wix skickar created+approved + at-least-
// once-retries) → utan cache blir det ett Wix-API-anrop per fyrning. Endast
// POSITIVA träffar cachas: en order som finns fortsätter finnas, medan transienta
// fel (timeout/5xx → null) ALDRIG cachas så att en Wix-retry kan självläka. Cachen
// lever per (kortlivad) serverless-instans och är storleksbegränsad för minnet.
const wixOrderVerifyCache = new Map<string, Record<string, unknown>>();
const WIX_VERIFY_CACHE_MAX = 1000;

async function lookupOrderForVerification(
  orderId: string | undefined,
): Promise<Record<string, unknown> | null> {
  if (!orderId) return null;
  const cached = wixOrderVerifyCache.get(orderId);
  if (cached) return cached;
  const order = await fetchWixOrder(orderId);
  if (order) {
    if (wixOrderVerifyCache.size >= WIX_VERIFY_CACHE_MAX) wixOrderVerifyCache.clear();
    wixOrderVerifyCache.set(orderId, order);
  }
  return order;
}

// Meta-content_ids ur orderns rader. Wix lägger produkt-ID:t på
// catalogReference.catalogItemId (samma fält PDP/cart skickar i view_item/
// add_to_cart), med fallbacks för äldre/andra shapes.
function extractContentIds(order: Record<string, unknown>): string[] {
  const lineItems = (order.lineItems ?? order.items) as Array<Record<string, unknown>> | undefined;
  if (!Array.isArray(lineItems)) return [];
  return lineItems
    .map((li) => {
      const ref = li.catalogReference as { catalogItemId?: string; productId?: string } | undefined;
      return firstStr(ref?.catalogItemId, ref?.productId, li.productId as string, li.catalogItemId as string);
    })
    .filter((x): x is string => Boolean(x));
}

// Per-line-item content_id, 1:1-justerad mot extractItems (ingen filtrering, samma
// ordning/längd). catalogItemId/productId = Wix katalog-GUID som matchar PDP/cart-
// eventen och Meta-produktkatalogen. Sista fallback är line-itemets eget _id (ett
// GUID som ALLTID finns på en Wix order-rad) — ALDRIG produktnamnet, som inte
// matchar något i Meta-katalogen och varierar med locale/versaler.
function extractContentIdsAligned(order: Record<string, unknown>): (string | undefined)[] {
  const lineItems = (order.lineItems ?? order.items) as Array<Record<string, unknown>> | undefined;
  if (!Array.isArray(lineItems)) return [];
  return lineItems.map((li) => {
    const ref = li.catalogReference as { catalogItemId?: string; productId?: string } | undefined;
    return firstStr(
      ref?.catalogItemId,
      ref?.productId,
      li.productId as string,
      li.catalogItemId as string,
      li._id as string,
    );
  });
}

// Server-autoritativt Meta Purchase via CAPI. Fyras vid order_created — når
// alltså fram även när kundens /tack-sida aldrig laddas (adblock/iOS stoppar
// klient-Pixeln). Dedupliceras mot klientens Purchase (lib/analytics) via SAMMA
// deterministiska event_id `purchase_<GUID>`. orderId tas från orderns _id/id
// (GUID) — det är det värde Wix headless redirectar med till /tack och som
// klienten i sin tur kräver är ett GUID innan den fyrar (annars hoppar den över
// och låter detta event vara enda källan). number/orderNumber är bara nödfall.
//
// Best-effort: ett fel får ALDRIG blockera bekräftelsemejlet. Loggen ovan gör
// att en eventuell id-källemiss (t.ex. saknat _id) syns i prod-loggen.
//
// Ingen IP/User-Agent skickas: webhook-requesten kommer från Wix servrar, inte
// kunden — fel signal vore värre än ingen. Matchningen vilar på hashad e-post +
// telefon (starka signaler), value/currency och content_ids.
async function fireMetaPurchase(order: Record<string, unknown>): Promise<void> {
  if (!metaCapiConfigured()) return;
  try {
    const customer = extractCustomer(order); // { firstName, email } | null
    const phone = extractCustomerPhone(order);
    const totals = (order.priceSummary ?? order.totals) as Record<string, unknown> | undefined;
    const value = moneyNum(totals?.total ?? totals?.totalPrice);
    const currency = moneyCurrency(totals ?? order.currency, "SEK");
    const contentIds = extractContentIds(order);
    const items = extractItems(order);
    // Justerad per-rad-lista (samma längd/ordning som items) med GUID-fallback,
    // så contents[i].id alltid pekar på rätt rad och aldrig på ett produktnamn.
    const alignedIds = extractContentIdsAligned(order);
    const numItems = items.reduce((n, it) => n + it.qty, 0) || contentIds.length || 1;
    // GUID (_id) FÖRST: det är detta Wix headless lägger i /tack-redirecten och
    // det klienten (lib/analytics) bygger sitt event_id på. number/orderNumber
    // är bara nödfallback — ett ordernummer här skulle INTE matcha klientens
    // GUID och ge dubbelräkning, så vi loggar om vi tvingas dit.
    const guid = firstStr(order._id as string, order.id as string);
    const orderId = guid ?? firstStr(order.number as string, order.orderNumber as string);
    if (!guid) {
      console.warn(
        `[wix-webhook] Meta Purchase: order saknar _id/id (GUID) — föll tillbaka på ordernummer=${orderId ?? "null"}. ` +
          "Detta matchar INTE klientens GUID-baserade event_id → risk för dubbelräkning i Meta.",
      );
    }
    console.log(`[wix-webhook] Meta Purchase event_id=purchase_${orderId ?? "(saknas)"} (guid=${Boolean(guid)})`);

    await sendMetaCapiEvent({
      eventName: "Purchase",
      eventId: orderId ? `purchase_${orderId}` : undefined,
      eventSourceUrl: "https://www.fyndplats.se/tack",
      actionSource: "website",
      customData: {
        currency,
        value,
        content_type: "product",
        content_ids: contentIds,
        contents: items.map((it, i) => ({
          id: alignedIds[i] ?? `wix_line_${i}`,
          quantity: it.qty,
          item_price: it.unitPrice,
        })),
        num_items: numItems,
      },
      userData: {
        email: customer?.email,
        phone,
      },
    });
  } catch (err) {
    console.error("[wix-webhook] Meta Purchase CAPI fel (ignorerar)", err);
  }
}

/** Skickar ett fraktmejl + push. Returnerar Resend-id, eller undefined om det
 *  inte gick (loggas; anroparen avgör om anspråket ska släppas). */
async function sendShippingEmail(
  to: string,
  props: ShippingConfirmationProps,
  trackingNumbers: string[],
): Promise<string | undefined | null> {
  const flera = trackingNumbers.length > 1;
  const resendKey = process.env.RESEND_API_KEY;
  const resend = resendKey ? new Resend(resendKey) : null;
  if (!resend) {
    console.warn(`[wix-webhook] fraktmejl SKIPPED (RESEND_API_KEY saknas) — order ${props.orderNumber}`);
    return undefined;
  }
  const html = await render(ShippingConfirmationEmail(props));
  const sent = await resend.emails.send({
    from: FROM,
    to,
    replyTo: REPLY_TO,
    subject: fraktmejlAmne(props.orderNumber, trackingNumbers.length),
    html,
  });
  if (sent.error) {
    console.error(`[wix-webhook] Resend fraktmejl fel (order ${props.orderNumber}, tracking=${trackingNumbers.join(",")})`, sent.error);
    return null;
  }
  firePush({
    userEmail: to,
    channel: "order",
    title: flera ? "Dina paket är på väg ✈️" : "Ditt paket är på väg ✈️",
    body:
      trackingNumbers.length > 0
        ? `Order ${props.orderNumber} är skickad. Spårningsnr: ${trackingNumbers.join(", ")}`
        : `Order ${props.orderNumber} är skickad och på väg till dig.`,
    data: { type: "order_shipped", orderNumber: props.orderNumber, trackingNumber: trackingNumbers[0] },
  });
  return sent.data?.id;
}

/**
 * Bygger och skickar ETT fraktmejl för sändningarna, ett paket per nummer.
 * Används av kön (skickaSamlatFraktmejl) och när kön inte gick att nå.
 */
async function skickaFraktmejl(
  orderGuid: string,
  sandningar: KoadSandning[],
  orderIn?: Record<string, unknown> | null,
): Promise<Utskick> {
  const nummer = sandningar.map((s) => s.trackingNumber);
  const rader = slaIhopRader(sandningar);
  const order = orderIn ?? (await fetchWixOrder(orderGuid));
  const built = order ? buildShippingProps({ order, fulfillment: { lineItems: rader } }) : null;
  if (!built) {
    console.warn(`[wix-webhook] fraktmejl ${orderGuid}: kunde inte bygga mejlet — försöker igen senare`);
    return { fel: "build failed" };
  }
  const props: ShippingConfirmationProps = {
    ...built.props,
    // Bara extra paket (ett nummer som lagts till på en vara som redan mejlats)
    // har inga egna rader. Då listas inga varor: buildShippingProps hade annars
    // fallit tillbaka på hela ordern, även rader som inte skickats.
    items: rader.length > 0 ? built.props.items : [],
    trackingNumber: nummer[0],
    carrier: sandningar[0]?.carrier ?? built.props.carrier,
    // Varje paket får sina egna produkter (bild, namn, antal) under sitt nummer.
    // Ett paket utan rader (andra kartongen av samma vara) har inga; då visas
    // varorna en gång under paketen i stället.
    shipments: sandningar.map((s) => ({
      trackingNumber: s.trackingNumber,
      carrier: s.carrier ?? undefined,
      items: s.lineItems.length > 0 ? buildShippingProps({ order, fulfillment: s })?.props.items : undefined,
    })),
  };
  const id = await sendShippingEmail(built.email, props, nummer);
  if (id === null) return { fel: "send failed" };
  console.log(
    `[wix-webhook] fraktmejl ${orderGuid}: ${nummer.length} paket i ett mejl (tracking=${nummer.join(",")}, items=${props.items.length}, resendId=${id})`,
  );
  return { resendId: id };
}

/**
 * Skickar ETT fraktmejl med alla väntande spårningsnummer för ordern
 * (lib/shipping-email-batch). Anropas av webhooken när ordern är helt skickad
 * och av cronen /api/cron/fraktmejl för delleveranser som väntat för länge.
 */
export async function skickaSamlatFraktmejl(
  orderGuid: string,
  orderIn?: Record<string, unknown> | null,
): Promise<{ sent: number; resendId?: string; reason?: string }> {
  const { sent, resendId, reason } = await skickaVantande({
    taVantande: () => taVantande(orderGuid),
    slapp: slappVantande,
    skicka: (vantande) => skickaFraktmejl(orderGuid, vantande, orderIn),
  });
  return { sent, resendId, reason };
}

export async function POST(req: NextRequest) {
  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch (err) {
    console.error("[wix-webhook] Kunde inte läsa body", err);
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  // Verifiera Wix JWT-signatur om public key finns. Wix skickar antingen
  // ren JWT-sträng som body, eller JSON med JWT som värde.
  const publicKey = process.env.WIX_WEBHOOK_PUBLIC_KEY;
  // Krismiljö (2026-06-17): när webhook-JWT:erna signeras med en annan nyckel
  // än den vi installerat (under nyckel-felsökning) ger strikt verifiering 401,
  // Wix retry:ar och kunderna får aldrig sina bekräftelsemejl. Med
  // `WIX_WEBHOOK_ALLOW_UNVERIFIED=true` accepterar vi payloaden ändå
  // (med varningslogg + verified=false) så fanout/order-record/push fortsätter
  // fungera och Wix slutar retry:a. Default är fortfarande strikt (säkert).
  const allowUnverified = (process.env.WIX_WEBHOOK_ALLOW_UNVERIFIED || "").toLowerCase() === "true";
  let payload: Record<string, unknown> | null = null;
  let verified = false;
  // Hur eventet autentiserades (för loggning/observability):
  //   jwt_signature     — RS256-signaturen verifierades mot vår publika nyckel
  //   wix_lookup        — signaturen kunde inte verifieras, men ordern bekräftades
  //                       finnas i Wix via API-lookup (autentiserar utan signatur)
  //   unverified_stopgap — WIX_WEBHOOK_ALLOW_UNVERIFIED=true släppte förbi overifierat
  //   no_public_key     — ingen publik nyckel installerad (setup-läge)
  //   none              — ännu inte avgjort
  let verifyMethod = "none";
  // Ordern som hämtades under lookup-autentiseringen (om den vägen togs) —
  // återanvänds som AUTORITATIV källa för order_created-mejlet så att innehållet
  // kommer från Wix och inte den overifierade payloaden.
  let authoritativeOrder: Record<string, unknown> | null = null;

  const looksLikeJwt = rawBody.split(".").length === 3 && !rawBody.trim().startsWith("{");
  const jwtToken = looksLikeJwt
    ? rawBody.trim()
    : (() => {
        try {
          const j = JSON.parse(rawBody) as { data?: string };
          return typeof j.data === "string" && j.data.split(".").length === 3 ? j.data : null;
        } catch {
          return null;
        }
      })();

  if (jwtToken && publicKey) {
    const verifiedPayload = verifyJwt(jwtToken, publicKey);
    if (verifiedPayload) {
      payload = verifiedPayload;
      verified = true;
      verifyMethod = "jwt_signature";
    } else {
      // Signaturen kunde inte verifieras (Wix kid-mismatch, se fetchWixOrder-blocket
      // ovan). Försök AUTENTISERA VIA WIX-API-LOOKUP innan vi faller till stopgap/
      // avvisning: dekoda payloaden, klassificera eventet, plocka order-GUID:t och
      // bekräfta att ordern finns i Wix. Finns den → äkta event (en angripare kan
      // inte hitta på ett giltigt order-GUID) → autentiserat utan signatur.
      const decoded = decodeJwtPayloadUnverified(jwtToken);
      if (decoded) {
        const u = unwrap(decoded);
        const k = classify(u.eventType, u.entityFqdn, u.slug, u.entity);
        const oid = orderIdForVerification(k, u.entity, u.entityId);
        const order = await lookupOrderForVerification(oid);
        if (order) {
          payload = decoded;
          verified = true;
          verifyMethod = "wix_lookup";
          authoritativeOrder = order;
          console.log(
            `[wix-webhook] JWT-signatur overifierbar men order ${oid} finns i Wix → autentiserad via API-lookup (kind=${k})`,
          );
        }
      }
      if (!verified) {
        // Lookup kunde inte autentisera: inget order-GUID (abandoned_checkout/
        // unknown), ordern hittades inte, ELLER ett transient Wix-API-fel (Wix
        // retry:ar → självläker nästa runda). Fall till stopgap om påslaget,
        // annars avvisa strikt.
        if (decoded && allowUnverified) {
          console.warn(
            "[wix-webhook] JWT-signatur ogiltig + lookup misslyckades MEN WIX_WEBHOOK_ALLOW_UNVERIFIED=true — accepterar overifierat (säkerhetsläckage, stäng av när rätt nyckel är installerad)",
          );
          payload = decoded;
          verifyMethod = "unverified_stopgap";
        } else {
          console.error(
            "[wix-webhook] JWT-signatur ogiltig och ordern kunde inte bekräftas via Wix API — avvisar (order-event? kontrollera Wix-nyckeln. abandoned_checkout/unknown lookup-verifieras inte — abandoned drivs av pollern)",
          );
          return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
        }
      }
    }
  } else {
    // Hit når vi när body INTE är en JWT (eller ingen public key finns).
    if (publicKey && !allowUnverified) {
      // En äkta Wix-webhook är ALLTID JWT-signerad. Saknas JWT trots att vi har
      // en public key → avvisa. Annars kunde vem som helst POSTa rå JSON och
      // förfalska order/refund/cancel-event (skicka spoofade mejl, fyra Meta
      // Purchase, förgifta tracking_mapping, smutsa orders). Krisläge
      // (WIX_WEBHOOK_ALLOW_UNVERIFIED=true) kan tillfälligt släppa förbi.
      console.error("[wix-webhook] Body är inte en signerad JWT men public key finns — avvisar (krisläge: sätt WIX_WEBHOOK_ALLOW_UNVERIFIED=true)");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }
    if (!publicKey) {
      console.warn("[wix-webhook] WIX_WEBHOOK_PUBLIC_KEY saknas — accepterar OVERIFIERAD payload (bör sättas i Vercel)");
      verifyMethod = "no_public_key";
    } else {
      console.warn("[wix-webhook] Body är inte en JWT MEN WIX_WEBHOOK_ALLOW_UNVERIFIED=true — accepterar overifierat (krisläge)");
      verifyMethod = "unverified_stopgap";
    }
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      console.error("[wix-webhook] Kunde inte parsa body som JSON");
      return NextResponse.json({ error: "Bad request" }, { status: 400 });
    }
  }

  // Resend-key kan saknas under setup — då skickar vi inga mejl men resten
  // av flödet (fanout, order-record, push, ISR) körs ändå så vi inte tappar
  // data + Wix slutar retry:a.
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    console.error("[wix-webhook] RESEND_API_KEY saknas — webhook bearbetas men INGA MEJL skickas");
  }

  if (!payload) {
    return NextResponse.json({ error: "Empty payload" }, { status: 400 });
  }

  const { eventType, entity: rawEntity, entityFqdn, slug, entityId } = unwrap(payload);
  const kind = classify(eventType, entityFqdn, slug, rawEntity);

  // Autentiserades eventet via Wix-lookup (signaturen kunde inte verifieras)?
  // Använd då den HÄMTADE ordern som autoritativ källa i stället för den overifierade
  // payloaden — kund/rader/pris kommer från Wix och kan inte manipuleras av en
  // påhittad payload med giltigt order-GUID. Gäller order_created OCH order_cancelled:
  // båda mejlen behöver bara mottagare + ordernummer, som ordern-GET:en har.
  //   • order_shipped: substitueras INTE (ordern-GET:en saknar fulfillments/spårnr) —
  //     mottagaren autentiseras i stället i handlern nedan mot autoritativ köpar-mejl.
  //   • refund/fulfillments_updated: hämtar redan ordern själva → mottagaren är redan
  //     autoritativ; endast belopp/spårnr från payloaden kvarstår (lägre residual).
  // Autoritativ köpar-mejl för lookup-autentiserade event (mottagargrind i handlers).
  const trustedRecipientEmail =
    verifyMethod === "wix_lookup" && authoritativeOrder
      ? (extractCustomer(authoritativeOrder)?.email ?? "").trim().toLowerCase() || null
      : null;
  const entity =
    verifyMethod === "wix_lookup" &&
    authoritativeOrder &&
    (kind === "order_created" || kind === "order_cancelled")
      ? authoritativeOrder
      : rawEntity;

  // Strukturerad logg per event — gör det möjligt att i Vercel-loggen filtrera
  // på `kind=` och se exakt vad vi gjorde med varje webhook. Skriv ut FÖRE
  // dispatch så att en handler-krasch ändå syns kopplad till rätt event.
  console.log(
    `[wix-webhook] dispatch fqdn=${entityFqdn ?? "—"} slug=${slug ?? "—"} entityId=${entityId ?? "—"} eventType=${eventType || "—"} → kind=${kind} verified=${verified} via=${verifyMethod}`,
  );

  // ---------------------------------------------------------------------------
  // Fan-out till cache-warmer (best-effort, non-blocking).
  //
  // Wix tillåter bara EN webhook-subscription per event-type i hela företaget,
  // så vi kan inte registrera både detta projekt och fyndplats-cache-warmer för
  // samma order-events. Lösning: vi tar emot här, verifierar signaturen, och
  // forwardar samma raw body till cache-warmer för dess fulfillment-tasks.
  //
  // Fire-and-forget: ett fel hos cache-warmer får ALDRIG fördröja eller fälla
  // webhook-svaret till Wix (det skulle ge retry → dubbla bekräftelsemejl).
  // Implementation i lib/webhook-fanout för testbarhet.
  // ---------------------------------------------------------------------------
  if (shouldFanoutToCacheWarmer(eventType)) {
    void fanoutToCacheWarmer({
      rawBody,
      eventType,
      digest: req.headers.get("digest"),
    });
  }

  // Abandoned checkout (wix.ecom.v1.abandoned_checkout, slug=created) — enqueue
  // the cart for the 3-email recovery flow. Vi dispatcher på classified kind
  // (inte raw eventType) så att FQDN+slug-matchningen kicks in även när slug
  // är den generiska "created"-strängen.
  if (kind === "abandoned_checkout_created") {
    try {
      const result = await handleAbandonedCheckoutCreated({
        slug: slug ?? "created",
        abandonedCheckout:
          (entity.abandonedCheckout as Record<string, unknown> | undefined) ?? entity,
      } as Parameters<typeof handleAbandonedCheckoutCreated>[0]);
      return NextResponse.json({ received: true, abandonedCart: result }, { status: 200 });
    } catch (err) {
      console.error("[wix-webhook] abandoned_checkout fel", err);
      return NextResponse.json({ error: "abandoned-cart handler failed" }, { status: 500 });
    }
  }

  if (kind === "unknown") {
    // Bekräfta ändå (200) — okänd event-typ ska inte få Wix att retry:a evigt.
    // Vi loggar entityFqdn+slug separat så det blir trivialt att identifiera
    // vilken NY event-typ vi inte stödjer (om Leonard prenumererar på fler).
    console.warn(
      `[wix-webhook] Okänd event-typ fqdn=${entityFqdn ?? "—"} slug=${slug ?? "—"} eventType="${eventType}" (verified=${verified}) — ack:ar`,
    );
    return NextResponse.json({ received: true, handled: false }, { status: 200 });
  }

  // Medlemskapets orderliggare (E1-2): en godkänd, avbruten eller återbetald
  // order läses om från Wix och skrivs efter svaret (after = waitUntil), så
  // att webhooken svarar lika snabbt som förut. Best effort, som recordOrder:
  // ett fel loggas och tas av nattens avstämning (lib/medlem/liggare.ts).
  if (kind === "order_created" || kind === "order_cancelled" || kind === "refund") {
    const liggarOrder = orderIdForVerification(kind, entity, entityId);
    after(() => uppdateraOrderliggareTyst(liggarOrder, "webhook"));
  }

  // Stripe-kassans ordrar: en återbetalning i Wix görs också i Stripe, där
  // pengarna ligger (speglaAterbetalningar i lib/kassa/flode.ts). Bara
  // order-id:t tas ur meddelandet; beloppen läses ur Wix och Stripe. Efter
  // svaret, som orderliggaren; nätet (/api/cron/kassa-stripe) tar det som faller.
  if (kind === "refund") {
    const aterOrder = orderIdForVerification(kind, entity, entityId);
    if (aterOrder) after(() => speglaEfterWebhook(aterOrder));
  }

  // resend null när RESEND_API_KEY saknas — varje emails.send-anrop nedan är
  // nullsafe så vi loggar "SKIPPED" och fortsätter med fanout/push/recordOrder
  // istället för att 500:a hela webhooken.
  const resend = resendKey ? new Resend(resendKey) : null;

  try {
    if (kind === "order_created") {
      // Cancel any in-flight abandoned-cart sequence for this checkout + seed
      // used_addresses with the buyer so the 5% code doesn't go out next time.
      // Best-effort: a failure here must not block the order-confirmation email.
      try {
        await onWixOrderCreatedForAbandonedCart(entity as Parameters<typeof onWixOrderCreatedForAbandonedCart>[0]);
      } catch (err) {
        console.error("[wix-webhook] onWixOrderCreatedForAbandonedCart fel (ignorerar)", err);
      }
      // Spegla ordern till vår lokala `orders`-tabell för morgon-dashboarden.
      try {
        await recordOrder(entity as Record<string, unknown>);
      } catch (err) {
        console.error("[wix-webhook] recordOrder fel (ignorerar)", err);
      }
      // Vår egen kassa (lib/kassa/flode.ts) skapar ordern ur besökarens korg
      // före betalningen, och Wix markerar inte korgen som beställd förrän
      // någon säger till. Görs det inte står varorna kvar i kundens varukorg
      // efter köpet. För Wix kassas ordrar är korgen redan markerad: felet
      // sväljs (avslutaKorg), och det kostar ett anrop per order.
      {
        const o = entity as { cartId?: unknown; checkoutId?: unknown; id?: unknown; _id?: unknown };
        const korgId = typeof o.cartId === "string" ? o.cartId : typeof o.checkoutId === "string" ? o.checkoutId : "";
        const orderId = typeof o.id === "string" ? o.id : typeof o._id === "string" ? o._id : "";
        if (korgId && orderId) after(() => avslutaKorg(korgId, orderId).then(() => undefined));
        // Medlemskorgen (E2/E3) var en kopia av besökarens varukorg: det som
        // köptes tas bort ur den, en gång per prisbeslut. Alla andra ordrar
        // stannar vid en läsning av beslutet (lib/kassa/medlemskassa.ts).
        if (korgId && orderId) after(() => efterMedlemskopTyst(korgId, orderId));
      }
      // ISR on-demand revalidation: PDPs cachas i sex timmar sedan 2026-10-01
      // (lib/produkt-cache.ts). När ett köp sker måste vi PUSHA en ny version
      // omgående så lager-display ("X kvar i lager" / "Slutsåld") stämmer.
      // catalogItemId från orden → slug via cachad getProducts() →
      // revalidatePath('/produkt/<slug>'). revalidatePath räcker: den tömmer
      // också sidans egna datahämtningar (Nexts sökvägstagg). Wix läsning kan
      // släpa efter köpet, så /api/cron/uppdatera-andrade tömmer samma produkter
      // igen några minuter senare (den läser nya ordrar). Best-effort: får
      // aldrig blockera bekräftelsemejlet.
      try {
        const ids = extractContentIds(entity);
        if (ids.length > 0) {
          const all = await getProducts();
          const idToSlug = new Map(all.map((p) => [p.id, p.slug]));
          const revalidated: string[] = [];
          for (const id of ids) {
            const slug = idToSlug.get(id);
            if (slug) {
              revalidatePath(`/produkt/${slug}`);
              revalidated.push(slug);
            }
          }
          if (revalidated.length > 0) {
            console.log(
              `[wix-webhook] order_created ISR-revalidated PDPs: ${revalidated.join(", ")}`,
            );
          }
        }
      } catch (err) {
        console.error("[wix-webhook] revalidatePath fel (ignorerar)", err);
      }
      // FYNDAUKTIONEN — direkt-försvinnande: är någon orderrad ett live-fynd
      // avslutas auktionen HÄR (pris tillbaka till ordinarie + status=sold) i
      // stället för att vänta på timcronen, och auktionssidan revalideras så
      // fyndet försvinner ur gridden inom sekunder. Idempotent (bara live-
      // dokument träffas trots Wix dubbelfyrningar) och best-effort: failar
      // det tar timcronens sold-detektering över — därför får det ALDRIG
      // blockera bekräftelsemejlet. Körs FÖRE mejlbygget: order_created har
      // flera tidiga returns (saknad kund, Resend-fel) som annars hoppat över.
      try {
        const ids = extractContentIds(entity);
        if (ids.length > 0) {
          const endedSlugs = await endLiveAuctionsForProducts(ids);
          if (endedSlugs.length > 0) {
            // { expire: 0 } (inte "max"): stale-while-revalidate hade serverat
            // det sålda fyndet till NÄSTA besökare — vi vill ha blockerande
            // färskhämtning så det är borta direkt. (updateTag är Server
            // Actions-only och kan inte användas i en Route Handler.)
            revalidateTag("auctions", { expire: 0 });
            revalidatePath("/fyndauktion");
            // Produktsidan revaliderades ovan, FÖRE prisåterställningen. Ett
            // besök däremellan cachade auktionspriset på sidan medan kassan tar
            // ordinarie pris. En gång till nu när priset är tillbaka.
            for (const slug of endedSlugs) revalidatePath(`/produkt/${slug}`);
            console.log(`[wix-webhook] Fyndauktionen: direktsåld → ${endedSlugs.join(", ")}`);
          }
        }
      } catch (err) {
        console.error("[wix-webhook] Fyndauktionen direktsåld-fel (ignorerar — timcronen tar det)", err);
      }
      const props = buildOrderConfirmationProps(entity);
      if (!props) {
        console.warn("[wix-webhook] order_created: kunde inte extrahera kund — skippar mejl (ordern är speglad)");
        return NextResponse.json({ received: true, handled: false, mirrored: true }, { status: 200 });
      }
      const customer = extractCustomer(entity)!;

      // DEDUP-VAKT mot dubbla orderbekräftelser. Wix fyrar order-eventet flera
      // gånger för samma order — slug "created" OCH "approved" klassas BÅDA som
      // order_created, plus Wix at-least-once-retries. Atomiskt anspråk på orderns
      // GUID: vinner vi → skicka; förlorar vi (redan skickat) → hoppa mejl + push.
      // Misslyckas mejlet släpper vi anspråket så en retry kan skicka igen (ingen
      // tappad bekräftelse). Meta Purchase körs ändå (dedupliceras på event_id).
      const dedupId = firstStr(entity._id, entity.id, props.orderNumber);
      const firstSend = dedupId ? await claimOrderConfirmation(dedupId, props.orderNumber) : true;

      let resendId: string | undefined;
      if (!firstSend) {
        console.log(
          `[wix-webhook] order_created ${props.orderNumber}: dubblett-webhook — bekräftelse redan skickad, hoppar mejl + push (dedup)`,
        );
      } else if (resend) {
        // Produktsäkerheten för varorna (lib/gpsr-order.ts). Bara när mejlet
        // faktiskt skickas — inte för Wix dubbelfyrningar — och med ett tak på
        // väntan: svarar motorn inte i tid går bekräftelsen ändå, utan
        // avsnittet. En upplysning får ALDRIG blockera orderbekräftelsen.
        try {
          const ids = extractContentIdsAligned(entity);
          const gpsr = await Promise.race([
            Promise.all(ids.map((id) => (id ? getGpsr(id) : Promise.resolve(null)))),
            new Promise<null[]>((resolve) => setTimeout(() => resolve(ids.map(() => null)), 2500)),
          ]);
          props.sakerhet = byggOrderSakerhet(props.items.map((it) => it.name), gpsr);
        } catch (err) {
          console.error("[wix-webhook] produktsäkerhet till orderbekräftelsen misslyckades (skickar utan)", err);
        }
        try {
          const bilagor = await villkorsbilagor();
          const html = await render(OrderConfirmationEmail({ ...props, villkorBifogade: Boolean(bilagor) }));
          const sent = await resend.emails.send({
            from: FROM,
            to: customer.email,
            replyTo: REPLY_TO,
            subject: `Tack för din beställning ${props.orderNumber}`,
            html,
            attachments: bilagor,
          });
          if (sent.error) {
            console.error("[wix-webhook] Resend order_created fel", sent.error);
            throw new Error("Resend send failed");
          }
          resendId = sent.data?.id;
          console.log(
            `[wix-webhook] order_created ${props.orderNumber}: bekräftelsemejl skickat (resendId=${resendId})`,
          );
        } catch (err) {
          console.error("[wix-webhook] Resend order_created fel", err);
          // Släpp anspråket så Wix-retryn kan skicka bekräftelsen på nytt.
          if (dedupId) await releaseOrderConfirmation(dedupId);
          return NextResponse.json({ error: "Email send failed" }, { status: 500 });
        }
      } else {
        // Inget Resend-key (sällsynt setup-läge) → släpp anspråket så en framtida
        // körning med key kan skicka bekräftelsen.
        if (dedupId) await releaseOrderConfirmation(dedupId);
        console.warn(
          `[wix-webhook] order_created ${props.orderNumber}: SKIPPED email (RESEND_API_KEY saknas) — kund ${customer.email} får INGET mejl`,
        );
      }
      await fireMetaPurchase(entity);
      if (firstSend) {
        firePush({
          userEmail: customer.email,
          channel: "order",
          title: "Order bekräftad! 🎉",
          body: `Tack för din beställning ${props.orderNumber}. Vi börjar packa direkt.`,
          data: { type: "order_created", orderNumber: props.orderNumber },
        });
      }
      return NextResponse.json({ received: true, sent: resendId, deduped: !firstSend, verified }, { status: 200 });
    }

    if (kind === "order_fulfillments_updated") {
      // Wix Fulfillments Updated-payloaden innehåller bara { orderId, fulfillments[] }
      // — INGEN kund, inga lineItems, inga prissummor. Vi måste fetcha hela
      // ordern från Wix Orders API innan vi kan bygga ett shipping-mejl.
      const orderId = firstStr(entity.orderId as string, entityId);
      if (!orderId) {
        console.warn("[wix-webhook] order_fulfillments_updated: ingen orderId — skippar");
        return NextResponse.json({ received: true, handled: false, reason: "no orderId" }, { status: 200 });
      }
      const fulfillmentsArr = (entity.fulfillments as Array<Record<string, unknown>> | undefined) ?? [];
      // EN sändning per spårningsnummer, och ett fält kan bära flera ("A, B" när
      // en vara kom i flera kartonger, lib/fraktmejl-rader). Vi mejlar bara
      // sändningar SOM HAR spårnr (mallen centrerar på spårnumret — ett
      // trackingslöst "på väg"-mejl vore brutet).
      if (!fulfillmentsArr.some((f) => sandningarIFulfillment(f).length > 0)) {
        console.warn(`[wix-webhook] order_fulfillments_updated ${orderId}: ingen sändning med trackingNumber — skippar`);
        return NextResponse.json({ received: true, handled: false, reason: "no tracking" }, { status: 200 });
      }
      const order = await fetchWixOrder(orderId);
      if (!order) {
        console.warn(`[wix-webhook] order_fulfillments_updated ${orderId}: kunde inte hämta order från Wix API — ack:ar`);
        return NextResponse.json({ received: true, handled: false, reason: "fetch failed" }, { status: 200 });
      }
      const kund = extractCustomer(order);
      if (!kund) {
        console.warn(`[wix-webhook] order_fulfillments_updated ${orderId}: kunde inte extrahera kund — skippar`);
        return NextResponse.json({ received: true, handled: false, reason: "no customer" }, { status: 200 });
      }
      const ordernummer = extractOrderNumber(order);
      const mappadOrder = ordernummer === "—" ? null : ordernummer;
      const customerPhone = extractCustomerPhone(order) ?? null;
      // Varje nummer får egen tracking_mapping-rad (och därmed 17TRACK) och egen
      // rad i kön (lib/shipping-email-batch). Dedupen gäller per nummer:
      // "duplicate" = Wix-omfyrning → hoppa; "error" = fail-open (hellre ett mejl
      // än tyst tappat). När hela ordern är skickad går ETT mejl med alla nummer.
      // 17TRACK registreras sist, efter mejlet (se taEmotFulfillments).
      const res = await taEmotFulfillments(order, fulfillmentsArr, {
        mappa: (trackingNumber) =>
          upsertTrackingMapping({
            trackingNumber,
            orderId: mappadOrder,
            customerEmail: kund.email,
            customerName: kund.firstName === "kund" ? null : kund.firstName,
            customerPhone,
            registrera: false,
          }),
        // Budet på sändningen i Wix följer med, så att 17TRACK registrerar numret
        // hos rätt transportör när det inte känner igen det (order #10340: ett
        // GLS-nummer med 11 siffror blev PPL, lib/track17 hintForBud).
        registrera: async (nummer) => {
          for (const tn of nummer) await registerWith17Track(tn, mappadOrder, budForNummer(fulfillmentsArr, tn, order));
        },
        transportor: (trackingNumber, f) => transportorText(trackingNumber, maskatBud(f, order)) ?? null,
        koa: (s) => koaSandning(orderId, s),
        // Kön gick inte att nå (DB-fel): skicka direkt som förr, ett mejl för alla nummer.
        skickaDirekt: (sandningar) => skickaFraktmejl(orderId, sandningar, order),
        skickaSamlat: () => skickaSamlatFraktmejl(orderId, order),
      });
      if (res.direkt > 0) {
        console.log(`[wix-webhook] order_fulfillments_updated ${orderId}: kö otillgänglig, mejl direkt för ${res.direkt} nummer`);
      }
      if (res.vantar) {
        console.log(
          `[wix-webhook] order_fulfillments_updated ${orderId}: ${res.koade} nummer köat, ordern inte helt skickad — väntar på resten (cronen /api/cron/fraktmejl skickar annars)`,
        );
      }
      return NextResponse.json(
        { received: true, sent: res.skickat, queued: res.koade, skippedDuplicates: res.dubbletter, verified },
        { status: 200 },
      );
    }

    if (kind === "order_shipped") {
      const built = buildShippingProps(entity);
      if (!built) {
        console.warn("[wix-webhook] order_shipped: kunde inte extrahera kund — skippar");
        return NextResponse.json({ received: true, handled: false }, { status: 200 });
      }
      // Mottagargrind för lookup-autentiserade event: order_shipped tar mottagare +
      // spårnr från den overifierade payloaden (ordern-GET:en saknar fulfillments, så
      // vi kan inte substituera hela ordern som för created/cancelled). Utan denna grind
      // kan ett förfalskat event med giltigt order-GUID skicka ett Fyndplats-brandat
      // "på väg"-mejl till valfri adress + förgifta tracking_mapping. Kräv därför att
      // payload-mottagaren matchar orderns AUTORITATIVA köparmejl (från lookupen).
      // Grindas på verifyMethod (INTE på trustedRecipientEmail truthy) → FAIL-CLOSED:
      // kan vi inte extrahera köparmejl ur den autoritativa ordern (trustedRecipientEmail
      // null) avvisas ändå i lookup-läget i stället för att släppa förbi payload-mottagaren.
      // Signaturverifierade event (verifyMethod!="wix_lookup") passerar orörda.
      if (verifyMethod === "wix_lookup" && built.email.trim().toLowerCase() !== trustedRecipientEmail) {
        console.error(
          `[wix-webhook] order_shipped: payload-mottagare matchar INTE orderns köparmejl — avvisar (möjligt förfalskat event, order ${built.props.orderNumber})`,
        );
        return NextResponse.json({ received: true, handled: false, reason: "recipient mismatch" }, { status: 200 });
      }
      // Fältet kan bära flera nummer ("A, B", lib/fraktmejl-rader). Varje nummer
      // får egen tracking_mapping-rad (och 17TRACK), och hela strängen blir
      // aldrig ett "nummer".
      //
      // Dedup: dela SAMMA nyckel (tracking_number) som order_fulfillments_updated,
      // per nummer. Wix kan fyra både "Fulfillments Updated" OCH "Order Fulfilled"
      // för samma sändning → utan detta skickades frakt-mejlet två gånger. Ett
      // nummer som redan finns i tracking_mapping är redan mejlat och följer inte
      // med; finns alla redan → hoppa mejl + push. ("new"/"error"/"collision" =
      // skicka; inga nummer alls = ingen tracking, kan inte dedupas men är ovanligt.)
      const orderForCustomer = (entity.order ?? entity) as Record<string, unknown>;
      const attMejla: string[] = [];
      const nyaRader: string[] = [];
      for (const trackingNumber of built.nummer) {
        const mappad = await upsertTrackingMapping({
          trackingNumber,
          orderId: built.props.orderNumber === "—" ? null : built.props.orderNumber,
          customerEmail: built.email,
          customerName: built.props.firstName === "kund" ? null : built.props.firstName,
          customerPhone: extractCustomerPhone(orderForCustomer) ?? null,
          bud: built.bud,
        });
        if (mappad === "duplicate") continue;
        attMejla.push(trackingNumber);
        if (mappad === "new") nyaRader.push(trackingNumber);
      }
      if (built.nummer.length === 0) {
        console.warn("[wix-webhook] order_shipped: ingen tracking_number — hoppar tracking_mapping");
      }
      const deduped = built.nummer.length > 0 && attMejla.length === 0;
      let resendId: string | undefined;
      if (deduped) {
        console.log(`[wix-webhook] order_shipped ${built.props.orderNumber}: redan skickat för dessa spårningsnummer (dedup) — hoppar mejl + push`);
      } else {
        const props: ShippingConfirmationProps = {
          ...built.props,
          ...(attMejla.length > 0 ? { trackingNumber: attMejla[0], carrier: transportorText(attMejla[0], built.bud) } : {}),
          ...(attMejla.length > 1
            ? { shipments: attMejla.map((tn) => ({ trackingNumber: tn, carrier: transportorText(tn, built.bud) })) }
            : {}),
        };
        const id = await sendShippingEmail(built.email, props, attMejla);
        if (id === null) {
          // Släpp dedup-anspråket så Wix-retry (pga 500) kan skicka fraktmejlet
          // igen i stället för att dedupa bort det permanent. SMS-mappningen
          // återskapas på retry (upsert → "new" igen, 17TRACK-register idempotent).
          for (const tn of nyaRader) {
            try {
              await sparning.taBort(tn);
            } catch (e) {
              console.error("[wix-webhook] kunde inte släppa tracking_mapping vid send-fel", e);
            }
          }
          return NextResponse.json({ error: "Email send failed" }, { status: 500 });
        }
        resendId = id;
      }
      return NextResponse.json(
        { received: true, sent: resendId, numbers: attMejla.length, deduped, verified },
        { status: 200 },
      );
    }

    if (kind === "order_cancelled") {
      const built = buildCancellationProps(entity);
      if (!built) {
        console.warn("[wix-webhook] order_cancelled: kunde inte extrahera kund — skippar");
        return NextResponse.json({ received: true, handled: false }, { status: 200 });
      }
      // Dedup: en order avbokas en gång. Wix kan fyra eventet flera gånger →
      // utan vakt skickas avboknings-mejlet i dubbletter. Nyckel = order-GUID.
      const cancelKey = `cancel:${firstStr(entityId, entity._id, entity.id) ?? built.props.orderNumber}`;
      if (!(await claimWebhookEmail(cancelKey))) {
        console.log(`[wix-webhook] order_cancelled ${built.props.orderNumber}: redan skickat (dedup) — hoppar`);
        return NextResponse.json({ received: true, deduped: true, verified }, { status: 200 });
      }
      let resendId: string | undefined;
      if (resend) {
        const html = await render(OrderCancellationEmail(built.props));
        const sent = await resend.emails.send({
          from: FROM,
          to: built.email,
          replyTo: REPLY_TO,
          subject: `Din beställning ${built.props.orderNumber} är avbruten`,
          html,
        });
        if (sent.error) {
          // Släpp anspråket så en Wix-retry kan skicka mejlet i stället.
          await releaseWebhookEmail(cancelKey);
          console.error("[wix-webhook] Resend order_cancelled fel", sent.error);
          return NextResponse.json({ error: "Email send failed" }, { status: 500 });
        }
        resendId = sent.data?.id;
      } else {
        console.warn(`[wix-webhook] order_cancelled ${built.props.orderNumber}: SKIPPED email (RESEND_API_KEY saknas)`);
      }
      return NextResponse.json({ received: true, sent: resendId, verified }, { status: 200 });
    }

    if (kind === "refund") {
      // Wix v2 refund_completed-payloaden innehåller bara {orderId, refund:{…}}
      // — INGEN kund, inga lineItems. Vi måste fetcha hela ordern från Wix
      // Orders API innan vi kan bygga refund-mejlet (samma som fulfillments).
      const refundOrderId = firstStr(entity.orderId as string, entityId);
      let refundPayload: Record<string, unknown> = entity;
      if (refundOrderId) {
        const fetchedOrder = await fetchWixOrder(refundOrderId);
        if (fetchedOrder) {
          // Slå ihop: order-fälten (customer, number, priceSummary) + refund-objektet
          // från webhook-bodyn. buildRefundProps tar `payload.order` ?? payload, så
          // vi lägger fulla ordern på topp och bifogar refund.
          refundPayload = { ...fetchedOrder, refund: entity.refund ?? entity };
        } else {
          console.warn(`[wix-webhook] refund ${refundOrderId}: kunde inte hämta order från Wix API — försöker bygga från payload`);
        }
      }
      const built = buildRefundProps(refundPayload);
      if (!built) {
        console.warn("[wix-webhook] refund: kunde inte extrahera kund — skippar");
        return NextResponse.json({ received: true, handled: false }, { status: 200 });
      }
      // Mottagargrind (lookup-autentiserade event): om re-fetchen ovan misslyckades
      // (transient Wix-fel — angripar-inducerbart via rate-limit) faller refundPayload
      // tillbaka på den overifierade payloaden → mottagaren blir angripar-styrd. Kräv
      // därför att mottagaren matchar orderns AUTORITATIVA köparmejl (från lookupen);
      // fail-closed när den saknas. Signaturverifierade event passerar orörda.
      // (Beloppet kan i lookup-läget fortfarande komma från payloaden → når bara den
      // ÄKTA kunden, känd lägre residual.)
      if (verifyMethod === "wix_lookup" && built.email.trim().toLowerCase() !== trustedRecipientEmail) {
        console.error(
          `[wix-webhook] refund: mottagare matchar INTE orderns köparmejl — avvisar (möjligt förfalskat event, order ${built.props.orderNumber})`,
        );
        return NextResponse.json({ received: true, handled: false, reason: "recipient mismatch" }, { status: 200 });
      }
      // Dedup på REFUND-id (inte order-id) — en order kan ha flera legitima
      // delvis-refunds, var och en med eget id. Wix kan fyra samma refund flera
      // gånger → utan vakt skickas refund-mejlet i dubbletter. Saknas refund-id:
      // fall tillbaka på order + belopp (skiljer normalt två olika refunds åt).
      const refundId = firstStr(
        (entity.refund as { id?: unknown } | undefined)?.id,
        (entity.refundIds as unknown[] | undefined)?.[0],
      );
      const refundKey = refundId
        ? `refund:${refundId}`
        : `refund:${refundOrderId || built.props.orderNumber}:${built.props.refundAmount}`;
      if (!(await claimWebhookEmail(refundKey))) {
        console.log(`[wix-webhook] refund ${built.props.orderNumber}: redan skickat (dedup, key=${refundKey}) — hoppar`);
        return NextResponse.json({ received: true, deduped: true, verified }, { status: 200 });
      }
      let resendId: string | undefined;
      if (resend) {
        const html = await render(RefundConfirmationEmail(built.props));
        const sent = await resend.emails.send({
          from: FROM,
          to: built.email,
          replyTo: REPLY_TO,
          subject: `Återbetalning bekräftad – order ${built.props.orderNumber}`,
          html,
        });
        if (sent.error) {
          // Släpp anspråket så en Wix-retry kan skicka mejlet i stället.
          await releaseWebhookEmail(refundKey);
          console.error("[wix-webhook] Resend refund fel", sent.error);
          return NextResponse.json({ error: "Email send failed" }, { status: 500 });
        }
        resendId = sent.data?.id;
      } else {
        console.warn(`[wix-webhook] refund ${built.props.orderNumber}: SKIPPED email (RESEND_API_KEY saknas)`);
      }
      return NextResponse.json({ received: true, sent: resendId, verified }, { status: 200 });
    }
  } catch (err) {
    console.error("[wix-webhook] Oväntat fel under email-send", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }

  return NextResponse.json({ received: true, handled: false }, { status: 200 });
}

// GET = health-check (Vercel + manuell verifikation). De tidigare engångs-
// verktygen (?test_bounce och ?recover=<order>) är borttagna: routen ligger
// UTANFÖR /api/admin/* (oskyddad), och recover-vägen lät vem som helst trigga
// om-utskick av orderbekräftelse + Wix-API-anrop för hårdkodade ordernummer.
export async function GET() {
  return NextResponse.json({
    status: "ok",
    endpoint: "wix-webhook",
    accepts: [
      "wix.ecom.v1.order.created",
      "wix.ecom.v1.order.canceled",
      "wix.ecom.v1.order.fulfilled",
      "wix.ecom.v1.fulfillments.updated",
      "wix.ecom.v1.order_transactions.refund_completed",
      "wix.ecom.v1.abandoned_checkout.created",
    ],
    signatureVerification: process.env.WIX_WEBHOOK_PUBLIC_KEY ? "enabled" : "disabled (key missing)",
    allowUnverified: (process.env.WIX_WEBHOOK_ALLOW_UNVERIFIED || "").toLowerCase() === "true",
    emailSending: process.env.RESEND_API_KEY ? "enabled" : "DISABLED (RESEND_API_KEY missing)",
    orderFetch: process.env.WIX_API_KEY && process.env.WIX_SITE_ID ? "enabled" : "disabled (WIX_API_KEY/WIX_SITE_ID missing)",
  });
}
