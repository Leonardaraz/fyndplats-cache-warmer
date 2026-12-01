// lib/abandoned-cart.ts
// Påminnelsen om en övergiven kundvagn: ETT mejl, "Du glömde något i
// kundvagnen", en timme efter att korgen lämnades, med en push samtidigt.
//
// ☠️ BARA FÖRSTA MEJLET (Leonard 2026-12-01: "Det räcker med första mailet att
// du glömde något i kundvagnen mailet. Dom andra 2 påminnelserna inklusive
// rabattkoden kan du ta bort"). Förut gick tre: +1 h påminnelsen, +24 h "Vi
// sparade din kundvagn — fri frakt" och +72 h en unik kod på 5 % (eller "Vi
// saknar dig" utan kod). Mejl 2 och 3, rabattkoden och registret över använda
// adresser som skyddade koden är borta. En vagn som stod på steg 2 eller 3 när
// ändringen gick ut avslutas utan mejl, och en kod som skapats men aldrig
// skickats återkallas.
//
// Regler som gäller:
//   * Ett mejl per e-post på 30 dagar            -> enqueue() och utskicket vägrar
//   * Inget mejl om kunden avregistrerat sig, om Wix markerat kassan som
//     återvunnen eller om kunden handlat sedan korgen lämnades
//   * En order stoppar en väntande påminnelse

import { Resend } from 'resend';
import { kundvagnMejl, kundvagnar, ordrar } from './wix-lager';
import { hashAddress, normalisePhone, type NormalisableAddress } from './address-hash';
import { revokeCoupon } from './discount-codes';
import { renderAbandonedCart1 } from '../emails/abandoned-cart-1';
import { unsubscribeUrl, isSuppressed } from './newsletter';
import { firePush } from './push-send';
import { aterVunnenIWix, kopSparrSedan } from './kassa/aterta';
import { WixApiError, wixFetch } from './wix-client';

const ONE_HOUR_MS = 60 * 60 * 1000;
/** Påminnelsen går en timme efter att korgen lämnades. */
export const PAMINNELSE_EFTER_MS = 1 * ONE_HOUR_MS;

const FROM = 'Fyndplats <orders@fyndplats.se>';
const REPLY_TO = 'info@fyndplats.com';
const COOLDOWN_DAYS = 30;

export type CartItem = {
  name: string;
  quantity: number;
  imageUrl?: string | null;
  priceMinor: number;
};

export interface AbandonedCartInput {
  cartId: string;
  email: string;
  phone?: string | null;
  shippingAddress?: NormalisableAddress | null;
  items: CartItem[];
  subtotalMinor: number;
  currency?: string;
  recoverUrl?: string | null;
  abandonedAt: Date;
  /** Inject a now() for tests. */
  nowOverride?: Date;
  /** Fördröjningen före påminnelsen (ms), för prov som inte kan vänta en timme. */
  delayMsOverride?: number;
}

export interface EnqueueResult {
  enqueued: boolean;
  reason?: 'cooldown' | 'already_exists' | 'invalid';
  cartId: string;
}

function resend(): Resend {
  return new Resend(process.env.RESEND_API_KEY);
}

// RFC 8058 one-click unsubscribe headers so Gmail/Apple Mail show a native
// "Unsubscribe" button that hits the same opt-out URL as the footer link.
function unsubHeaders(email: string): Record<string, string> {
  const url = unsubscribeUrl(email);
  return {
    'List-Unsubscribe': `<${url}>, <mailto:info@fyndplats.com?subject=unsubscribe>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
}

// ---------------------------------------------------------------------------
// Tabellerna. Varje läsning och skrivning går genom de här, mot Wix CMS
// (lib/wix-lager.ts). Postgres-vägen togs bort 2026-11-05.
// ---------------------------------------------------------------------------

/** Har adressen fått ett kundvagnsmejl sedan `cutoff` (från en annan vagn än `utomCartId`)? */
async function mejladNyligen(emailLower: string, cutoff: Date, utomCartId?: string): Promise<boolean> {
  return kundvagnMejl.nyligen(emailLower, cutoff.toISOString(), utomCartId);
}

/** Loggar mejlet, en rad per vagn och steg; en befintlig rad skrivs inte om. */
async function loggaMejl(cart: CartRow, resendId: string | null): Promise<void> {
  await kundvagnMejl.logga({ cartId: cart.id, step: 1, resendId, email: cart.email, discountCode: null });
}

/** Sätter vagnens status (och updated_at). */
async function sattStatus(cartId: string, status: string): Promise<void> {
  await kundvagnar.uppdatera(cartId, { status });
}

// ---------------------------------------------------------------------------
// Enqueue
// ---------------------------------------------------------------------------

export async function enqueueAbandonedCart(input: AbandonedCartInput): Promise<EnqueueResult> {
  if (!input.email || !input.cartId) {
    return { enqueued: false, reason: 'invalid', cartId: input.cartId };
  }

  const email = input.email.toLowerCase().trim();
  const phone = normalisePhone(input.phone);
  const addrHash = hashAddress(input.shippingAddress);
  const now = input.nowOverride ?? new Date();
  const delay = input.delayMsOverride ?? PAMINNELSE_EFTER_MS;

  // 30-day cooldown: if we have *any* sent_emails row for this email in the window, refuse.
  const cooldownCutoff = new Date(now.getTime() - COOLDOWN_DAYS * 24 * ONE_HOUR_MS);
  if (await mejladNyligen(email, cooldownCutoff)) {
    return { enqueued: false, reason: 'cooldown', cartId: input.cartId };
  }

  const nextStepAt = new Date(input.abandonedAt.getTime() + delay);

  // Idempotent på cartId: en vagn som redan finns skapas inte igen.
  const ny = await kundvagnar.skapa({
    id: input.cartId,
    email,
    phone,
    shippingAddrHash: addrHash,
    items: input.items,
    subtotalMinor: input.subtotalMinor,
    currency: input.currency ?? 'SEK',
    recoverUrl: input.recoverUrl ?? null,
    abandonedAt: input.abandonedAt.toISOString(),
    nextStepAt: nextStepAt.toISOString(),
  });
  return ny
    ? { enqueued: true, cartId: input.cartId }
    : { enqueued: false, reason: 'already_exists', cartId: input.cartId };
}

// ---------------------------------------------------------------------------
// Cancel (called on order conversion)
// ---------------------------------------------------------------------------

export interface OrderConversionInput {
  cartId?: string | null;
  email?: string | null;
  shippingAddress?: NormalisableAddress | null;
  phone?: string | null;
}

/**
 * Called from the existing order_created webhook handler.
 *  1. Mark matching cart as 'converted', so the reminder never goes out
 *  2. Revoke a discount code that a cart still carries from before 2026-12-01
 *     (the flow no longer creates codes; see the top of the file)
 */
export async function onOrderConverted(input: OrderConversionInput): Promise<{
  cancelledCart: boolean;
  revokedCode: boolean;
}> {
  let cancelledCart = false;
  let revokedCode = false;

  if (input.cartId) {
    const k = await kundvagnar.konvertera(input.cartId);
    if (k.konverterad) {
      cancelledCart = true;
      if (k.rabattWixId) {
        await revokeCoupon(k.rabattWixId);
        revokedCode = true;
      }
    }
  }

  // Matcha ÄVEN på e-post. Poller-köade vagnar bär Wix abandoned-checkout-id som
  // INTE finns på ordern, så id-matchen ovan missar dem helt → kunden skulle
  // annars få "du glömde din kundvagn / slutför köpet" EFTER ett genomfört köp.
  // E-post är den enda gemensamma nyckeln mellan vagnen och ordern. Avbryt alla
  // kundens pending-vagnar och återkalla ev. kuponger.
  const convEmail = input.email?.toLowerCase().trim() ?? null;
  if (convEmail) {
    const k = await kundvagnar.konverteraForEpost(convEmail);
    if (k.antal > 0) cancelledCart = true;
    for (const wixId of k.rabattWixIdn) {
      await revokeCoupon(wixId);
      revokedCode = true;
    }
  }

  return { cancelledCart, revokedCode };
}

// ---------------------------------------------------------------------------
// Process due cart (called by cron)
// ---------------------------------------------------------------------------

interface CartRow {
  id: string;
  email: string;
  phone: string | null;
  shipping_addr_hash: string | null;
  items_json: CartItem[];
  subtotal_minor: number;
  currency: string;
  recover_url: string | null;
  next_step: number;
  next_step_at: string;
  status: string;
  discount_code: string | null;
  discount_code_wix_id: string | null;
  abandoned_at?: string;
}

export async function fetchDueCarts(limit = 25, nowOverride?: Date): Promise<CartRow[]> {
  const now = (nowOverride ?? new Date()).toISOString();
  return (await kundvagnar.forfallna(now, limit)) as unknown as CartRow[];
}

export interface ProcessResult {
  cartId: string;
  step: number;
  action: 'sent' | 'skipped_cooldown' | 'skipped_unsubscribed' | 'skipped_recovered' | 'skipped_bought' | 'completed' | 'error';
  resendId?: string;
  error?: string;
}

export async function processDueCart(cart: CartRow, opts: { now?: Date } = {}): Promise<ProcessResult> {
  const step = cart.next_step;
  const now = opts.now ?? new Date();

  try {
    // ☠️ Steg 2 och 3 finns inte längre (2026-12-01). En vagn som stod på dem
    // när ändringen gick ut avslutas utan mejl. En kod som skapades men aldrig
    // skickades (mejlet föll efter att koden gjorts) återkallas.
    if (step !== 1) {
      if (cart.discount_code_wix_id) await revokeCoupon(cart.discount_code_wix_id);
      await sattStatus(cart.id, 'done');
      return { cartId: cart.id, step, action: 'completed' };
    }

    // Cooldown re-check: another flow for this email may have started since we enqueued.
    const cooldownCutoff = new Date(now.getTime() - COOLDOWN_DAYS * 24 * ONE_HOUR_MS);
    if (await mejladNyligen(cart.email.toLowerCase(), cooldownCutoff, cart.id)) {
      await sattStatus(cart.id, 'skipped');
      return { cartId: cart.id, step, action: 'skipped_cooldown' };
    }

    // GDPR opt-out: if the recipient has unsubscribed, stop the whole flow.
    if (await isSuppressed(cart.email)) {
      await sattStatus(cart.id, 'unsubscribed');
      return { cartId: cart.id, step, action: 'skipped_unsubscribed' };
    }

    // Wix vet när korgen blivit en order: den övergivna kassan blir RECOVERED,
    // också när köpet gjordes i vår kassa eller med en annan e-post än den här
    // (då missar konverteringen på e-post vagnen). Då går inget mejl, och en
    // redan utdelad kod återkallas (lib/kassa/aterta.ts, 2026-11-06).
    if (await kassanAterVunnen(cart.id)) {
      const k = await kundvagnar.konvertera(cart.id);
      if (k.rabattWixId) await revokeCoupon(k.rabattWixId);
      return { cartId: cart.id, step, action: 'skipped_recovered' };
    }

    // Har kunden handlat med samma e-post sedan korgen lämnades, i en annan
    // korg? Det händer när Klarna öppnar en annan webbläsare: den första korgen
    // blir övergiven en timme efter köpet, så konverteringen vid ordern hittade
    // ingen vagn, och Wix markerar den inte RECOVERED (lib/kassa/aterta.ts,
    // kopSparrSedan, 2026-11-06). Då går inget mejl, och en utdelad kod återkallas.
    const kopSedan = kopSparrSedan(cart.abandoned_at);
    if (kopSedan && (await ordrar.kopSedan(cart.email.toLowerCase(), kopSedan))) {
      const k = await kundvagnar.konvertera(cart.id);
      if (k.rabattWixId) await revokeCoupon(k.rabattWixId);
      return { cartId: cart.id, step, action: 'skipped_bought' };
    }

    // Påminnelsen är det enda mejlet: efter den är vagnen klar.
    const result = await sendStep1(cart);
    await sattStatus(cart.id, 'done');
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Don't kill the cron — log and leave the cart status as-is so we retry next tick.
    console.error('[abandoned-cart] processDueCart error', cart.id, step, msg);
    return { cartId: cart.id, step, action: 'error', error: msg };
  }
}

/**
 * Har Wix markerat vagnens övergivna kassa som återvunnen? 404 betyder att Wix
 * inte har den (till exempel en provrad): mejlet går som förut. Andra fel
 * kastas, så att vagnen står kvar och prövas nästa kvart; ett mejl för sent är
 * bättre än ett mejl om ett köp som redan är gjort.
 */
async function kassanAterVunnen(id: string): Promise<boolean> {
  try {
    return aterVunnenIWix(await wixFetch({ path: `/ecom/v1/abandoned-checkout/${encodeURIComponent(id)}` }));
  } catch (e) {
    if (e instanceof WixApiError && (e.status === 404 || e.status === 400)) return false;
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Individual step senders
// ---------------------------------------------------------------------------

async function sendStep1(cart: CartRow): Promise<ProcessResult> {
  const subject = 'Du glömde något i kundvagnen';
  const { html, text } = await renderAbandonedCart1({
    items: cart.items_json,
    recoverUrl: cart.recover_url ?? 'https://www.fyndplats.se',
    subtotalMinor: cart.subtotal_minor,
    currency: cart.currency,
    unsubscribeUrl: unsubscribeUrl(cart.email),
  });
  const send = await resend().emails.send({
    from: FROM,
    to: cart.email,
    replyTo: REPLY_TO,
    subject,
    html,
    text,
    headers: unsubHeaders(cart.email),
  });
  // ☠️ Ett fel från Resend är inget skickat mejl (2026-12-01). Förut loggades det
  // som skickat och förbrukade kundens 30 dagar; med mejl 2 och 3 kvar märktes det
  // inte, men nu är påminnelsen den enda. Felet syns i cronens rad som fel, och
  // nästa korg inom 30 dagar får en påminnelse. Vagnen stängs ändå
  // (processDueCart), så att en adress som Resend aldrig godtar inte prövas var
  // femtonde minut. Pushen går som förut.
  const resendFel = send.error ? String(send.error.name ?? send.error.message ?? 'okänt') : null;
  if (resendFel) console.error('[abandoned-cart] Resend svarade fel', cart.id, resendFel);
  else await loggaMejl(cart, send.data?.id ?? null);
  // Push parallellt med +1h-mejlet (snabb påminnelse; mejlet är backup).
  // Fire-and-forget — får aldrig fälla eller fördröja cron-flödet. Kanal 'cart'
  // respekterar mottagarens cartReminders-preferens.
  firePush({
    userEmail: cart.email,
    channel: 'cart',
    title: 'Glömde du något? 🛒',
    body: 'Din kundvagn väntar på dig — slutför köpet innan varorna tar slut.',
    data: { type: 'abandoned_cart', cartId: cart.id, recoverUrl: cart.recover_url ?? undefined },
  });
  if (resendFel) return { cartId: cart.id, step: 1, action: 'error', error: `resend: ${resendFel}` };
  return { cartId: cart.id, step: 1, action: 'sent', resendId: send.data?.id };
}
