// lib/delivery-notify.ts
//
// Skickar leveransnotisen till kunden: ute för leverans, levererat, kan
// hämtas (utan kod) och leveransen misslyckades. Vilket läge som ger vilket
// mejl avgör lib/delivery-status (leveransBeslut), inte sändaren.
// EN sändare för båda källorna:
//   - 17TRACK-push        (app/api/track17-webhook)
//   - AliExpress-pollen   (app/api/cron/ae-delivery-poll)
//
// Bruten ur webhooken 2026-09-01 när pollen byggdes. Mejlets innehåll —
// ordersammanfattning, omdömeslänk, maskerad transportör — och dedupen mot
// SMS-flödet är samma oavsett vem som upptäckte leveransen; en andra kopia i
// pollen hade varit exakt den tvilling som förr eller senare mejlar något
// annat än webhooken.
//
// Maskering: mejlet visar generisk status + (allowlistad) transportör + ev.
// /sparning-länk. Inga händelser, ingen ursprungs-carrier, inget land → kan
// inte läcka dropship-ursprunget. Ordersammanfattningen hämtas ur VÅR
// Wix-order, alltså svenska titlar och vår egen media. Kan hämtas och
// misslyckad leverans får i stället en knapp till budets egen sida när den
// visar paketet (UPS, och DSV för GLS-paket; lib/sista-led budetsSida), samma
// sidor som /sparning och avikön redan länkar till.
//
// ☠️ Loggen bär ordernumret, aldrig kundens mejladress (förslag 2026-12-03).
//
// ☠️ "Ute för leverans" och "kan hämtas" går en gång per paket OCH en gång per
// order och svensk dag (2026-12-05): order 10161 fick tio "på väg" på en
// halvtimme, en per DPD-paket. Påminnelsen om ett paket som väntar hos ombudet
// går en gång per order (lib/delivery-status orderDagNyckel, paminnelseLage).

import { Resend } from "resend";
import { render } from "@react-email/render";
import { maskCarrierOrUndefined, transportorText } from "@/lib/carrier-mask";
import { claimDeliveryNotification, redanSkickad, releaseDeliveryNotification } from "@/lib/delivery-dedup";
import { läsOrderPaket, markeraLevererad } from "@/lib/delivery-order";
import { fetchGlsSparning } from "@/lib/gls-source";
import { reviewFormUrl } from "@/lib/review-token";
import { budetsSida } from "@/lib/sista-led";
import { dagOchManad } from "@/lib/avi-ko";
import { loggtext } from "@/lib/track-i18n";
import { leveransnotiser } from "@/lib/wix-lager";
import { fetchWixOrder, buildOrderConfirmationProps } from "@/app/api/wix-webhook/route";
import type { OrderLineItem } from "@/emails/order-confirmation";
import DeliveryNotificationEmail, { deliverySubject } from "@/emails/delivery-notification";
import {
  AVI_UTAN_KOD,
  UTE_FOR_LEVERANS_SEN_TIMME,
  levereratBeslut,
  notisNycklar,
  svenskDag,
  svenskTimme,
  type LeveransBeslut,
  type NotisStatus,
  type OmbudsLage,
} from "@/lib/delivery-status";

const FROM = "Fyndplats <orders@fyndplats.se>";
const REPLY_TO = "info@fyndplats.com";

/** Det pollen och webhooken vet om kunden — raden ur tracking_mapping. */
export type NotisMottagare = {
  order_id: string | null;
  customer_email: string;
  customer_name: string | null;
};

export type NotisUtfall =
  | { sent: true; resendId?: string }
  | {
      sent: false;
      reason:
        | "resend_not_configured"
        | "duplicate_suppressed"
        | "vantar_pa_ovriga_paket"
        | "resend_failed"
        | "internal_error";
    };

function firstName(fullName: string | null): string {
  if (!fullName) return "kund";
  return fullName.trim().split(/\s+/)[0] || "kund";
}

/**
 * Skickar notisen, med dedup. Kastar aldrig — utfallet bär skälet.
 *
 * `channel` är dedup-nyckelns avsändare ("track17" / "ae-poll") och syns i
 * delivery_notifications så en audit kan se vilken källa som vann.
 * `rawCarrier` maskas HÄR (allowlist) — anroparen skickar vad källan sa.
 */
export async function sendDeliveryNotification(args: {
  trackingNumber: string;
  mottagare: NotisMottagare;
  status: NotisStatus;
  rawCarrier?: string | null;
  channel: string;
  /** Loggprefix, t.ex. "[track17-webhook]". */
  logg: string;
  /** Påminnelsen: första "kan hämtas"-beskedet (ms) och sista hämtdagen ur
   *  avin, färdig text ("fredag 11 december"), när den finns. */
  paminnelse?: { sedanMs: number; sistaHamtdag?: string };
}): Promise<NotisUtfall> {
  const { trackingNumber, mottagare, status, channel, logg } = args;

  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    console.error(`${logg} RESEND_API_KEY saknas — kan inte mejla`);
    return { sent: false, reason: "resend_not_configured" };
  }

  // Levererat går per ORDER (Leonard 2026-10-07): när ordern är helt skickad
  // och alla dess paket är framme, en gång. Beslutet: levereratBeslut i
  // lib/delivery-status. Utan order_id gäller paketet ensamt, som förut.
  const perOrder = status === "delivered" && Boolean(mottagare.order_id);
  if (perOrder) {
    // Paketet fick ett eget levererat-mejl före ändringen: en ny push för samma
    // paket ska inte ge orderns mejl ovanpå.
    if (await redanSkickad(trackingNumber, "delivered")) return { sent: false, reason: "duplicate_suppressed" };
    try {
      await markeraLevererad(trackingNumber);
    } catch (err) {
      console.error(`${logg} kunde inte markera ${trackingNumber} levererat`, err instanceof Error ? err.message : err);
    }
  }

  // Ordersammanfattning + omdömeslänk — SAMMA innehåll som SMS-vägen bygger.
  // Best-effort: misslyckas Wix-uppslaget skickas mejlet ändå, bara utan
  // sammanfattningen.
  //
  // FÖRE dedup-anspråket, inte efter. Anspråket är ett löfte att vi skickar:
  // dör funktionen mellan anspråk och utskick ligger det kvar och mejlet
  // uteblir tyst. Uppslaget får ta upp till 8 s (fetchWixOrder:s tidsgräns)
  // och hade förlängt just det fönstret. Här kostar det på sin höjd ett
  // bortkastat Wix-anrop när en dubblett ändå skulle förlora anspråket.
  let orderSummary: { orderNumber?: string; items?: OrderLineItem[] } = {};
  let orderStatus: string | null = null;
  if (mottagare.order_id) {
    try {
      const order = await fetchWixOrder(mottagare.order_id);
      const fs = order?.fulfillmentStatus;
      if (typeof fs === "string" && fs) orderStatus = fs;
      const built = order ? buildOrderConfirmationProps(order) : null;
      if (built) orderSummary = { orderNumber: built.orderNumber, items: built.items };
    } catch (err) {
      console.warn(`${logg} kunde inte hämta order för mejlet:`, err instanceof Error ? err.message : err);
    }
  }

  // Väntar orderns levererat-mejl på fler paket? Ett läsfel mot tabellen
  // skickar hellre mejlet för paketet än låter det utebli.
  let flera = false;
  if (perOrder) {
    try {
      const paket = await läsOrderPaket(mottagare.order_id!);
      const beslut = levereratBeslut({ ...paket, orderStatus, nu: Date.now() });
      if (beslut === "vänta") {
        console.log(`${logg} ${trackingNumber} levererat, order ${mottagare.order_id} väntar på ${paket.statusar.filter((x) => x !== "delivered").length} paket till`);
        return { sent: false, reason: "vantar_pa_ovriga_paket" };
      }
      flera = paket.statusar.length > 1 && paket.statusar.every((x) => x === "delivered");
    } catch (err) {
      console.error(`${logg} kunde inte läsa orderns paket, skickar för paketet`, err instanceof Error ? err.message : err);
    }
  }

  // Kan hämtas utan kod: har avikön (eller SMS-vägen) redan skickat avin MED
  // kod finns inget att tillägga. Den omvända ordningen är tillåten: en avi
  // med kod efter den här är en komplettering (AVI_UTAN_KOD i
  // lib/delivery-status).
  if (status === "available_for_pickup" && (await redanSkickad(trackingNumber, "available_for_pickup"))) {
    return { sent: false, reason: "duplicate_suppressed" };
  }

  // Null utan REVIEW_TOKEN_SECRET → ingen knapp. Mallen visar den dessutom
  // bara vid levererat, så "på väg"-mejlet frågar aldrig om omdöme.
  const reviewUrl = mottagare.order_id
    ? reviewFormUrl(mottagare.order_id, "https://www.fyndplats.se", process.env.REVIEW_TOKEN_SECRET) ?? undefined
    : undefined;

  // Kan hämtas och misslyckad leverans säger hur just det budet gör, och får
  // en knapp till budets egen sida när den visar paketet ("Visa hos UPS",
  // "Visa hos DSV"): där ser kunden ombudet, eller vad som händer efter
  // försöket (förslag 2026-12-03). GLS-paket delas ut av DSV, som söker på sitt
  // eget nummer ur GLS-uppslaget. Utan numret blir det Spåra-knappen som förut.
  // Före anspråket, av samma skäl som orderuppslaget ovan.
  const ombudsbud = status === "available_for_pickup" || status === "delivery_failed" || status === "pickup_reminder"
    ? maskCarrierOrUndefined(args.rawCarrier)
    : undefined;
  const dsvNummer = ombudsbud === "GLS" ? (await fetchGlsSparning(trackingNumber))?.sistaLedNummer : undefined;
  const pickupUrl = budetsSida(ombudsbud, trackingNumber, dsvNummer);

  // Dedup mot SMS-flödet OCH mellan push och poll: först till nyckeln vinner.
  // Levererat med order: nyckeln är ordern, alltså ett mejl per order oavsett
  // vilket paket eller vilken kanal som kom sist. Allt tungt är gjort —
  // härifrån till send() är det bara rendering.
  // Levererat och påminnelsen: en per order. Ute för leverans och kan hämtas:
  // paketets nyckel först (en gång per paket, som förut), sedan orderns för
  // dagen (lib/delivery-status notisNycklar). Förlorar paketet dagens nyckel
  // har ett annat paket i ordern redan gett beskedet, och paketets nyckel står
  // kvar: ett paket som står kvar på "på väg" får aldrig ett nytt mejl i morgon.
  const nu = Date.now();
  const nycklar = notisNycklar({ status, trackingNumber, orderId: mottagare.order_id, dag: svenskDag(nu), bud: ombudsbud });
  const vunna: typeof nycklar = [];
  for (const n of nycklar) {
    if (!(await claimDeliveryNotification(n.nyckel, n.sparr, channel, mottagare.customer_email))) {
      if (vunna.length > 0) console.log(`${logg} ${trackingNumber} ${status}: order ${mottagare.order_id} har redan fått beskedet i dag`);
      return { sent: false, reason: "duplicate_suppressed" };
    }
    vunna.push(n);
  }
  const slappAnsprak = async () => {
    for (const n of vunna) await releaseDeliveryNotification(n.nyckel, n.sparr);
  };
  // "i dag" bara före kl 16 svensk tid (UTE_FOR_LEVERANS_SEN_TIMME).
  const idag = svenskTimme(nu) < UTE_FOR_LEVERANS_SEN_TIMME;

  const props = {
    ...orderSummary,
    reviewUrl,
    firstName: firstName(mottagare.customer_name),
    status,
    // Spåra-knapp bara för "på väg" (meningslös efter levererat).
    trackingNumber: status === "delivered" ? undefined : trackingNumber,
    // Flera paket kan ha gått med olika bud; då står inget bud i mejlet.
    // Samma ord som /sparning och fraktmejlet (transportorText).
    carrier: flera ? undefined : transportorText(trackingNumber, maskCarrierOrUndefined(args.rawCarrier)),
    flera,
    ombudsbud,
    pickupUrl,
    idag,
    hosOmbudetSedan: status === "pickup_reminder" && args.paminnelse ? dagOchManad(args.paminnelse.sedanMs) : undefined,
    pickupDeadline: status === "pickup_reminder" ? args.paminnelse?.sistaHamtdag : undefined,
  };

  try {
    const html = await render(DeliveryNotificationEmail(props));
    const subject = deliverySubject({ status, flera, idag });
    const sent = await new Resend(resendKey).emails.send({
      from: FROM,
      to: mottagare.customer_email,
      replyTo: REPLY_TO,
      subject,
      html,
    });
    if (sent.error) {
      // Släpp anspråken så en retry (eller den andra kanalen) kan ta över.
      await slappAnsprak();
      console.error(`${logg} Resend-fel`, sent.error);
      return { sent: false, reason: "resend_failed" };
    }
    // Ordernumret, aldrig mejladressen: loggen behöver inte veta vem kunden är.
    console.log(`${logg} notis skickad: ${trackingNumber} → order ${mottagare.order_id ?? "utan order"} (${status}, via ${channel}, resendId=${sent.data?.id})`);
    return { sent: true, resendId: sent.data?.id };
  } catch (err) {
    await slappAnsprak();
    console.error(`${logg} oväntat fel under email-send`, err);
    return { sent: false, reason: "internal_error" };
  }
}

/**
 * När paketet först fick "kan hämtas": det tidigaste av beskedet utan kod
 * (push och poll) och avin med kod (avikön), eller null när inget finns eller
 * tabellen inte svarar. Påminnelsen räknar härifrån, och ett levererat efter
 * "kan hämtas" måste vara nyare (lib/delivery-status levereratUtanHamtning).
 */
export async function hosOmbudetSedan(trackingNumber: string): Promise<number | null> {
  try {
    const tider = await Promise.all([
      leveransnotiser.skickadAt(trackingNumber, AVI_UTAN_KOD),
      leveransnotiser.skickadAt(trackingNumber, "available_for_pickup"),
    ]);
    const ms = tider.map((t) => (t ? Date.parse(t) : Number.NaN)).filter((t) => Number.isFinite(t));
    return ms.length > 0 ? Math.min(...ms) : null;
  } catch (err) {
    console.warn("[delivery-notify] kunde inte läsa när paketet kom till ombudet", err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * En rad per beslut i loggen (förslag 5, 2026-12-05): spårnummer, order,
 * källans läge, sista ledets transportör, beslutet med skäl, och raden som
 * avgjorde. Transportörens text går genom loggtext (en rad, högst 200 tecken,
 * mejladresser och långa sifferföljder bortbytta). Loggas både när mejlet går
 * och när det stoppas, så att ett uteblivet "kan hämtas" går att följa.
 */
export function beslutsrad(a: {
  logg: string;
  trackingNumber: string;
  orderId: string | null;
  kalla: string;
  status?: string | null;
  subStatus?: string | null;
  sistaLed?: string | null;
  beslut: LeveransBeslut;
  ombud: { lage: OmbudsLage; rad: string | null };
  skal?: string | null;
}): string {
  const vad = a.beslut.typ === "mejl" ? `mejl ${a.beslut.status}` : a.beslut.typ === "larm" ? `larm ${a.beslut.lage}` : "inget";
  const lage = [a.status, a.subStatus].filter(Boolean).join("/") || "okänt läge";
  return [
    `${a.logg} beslut ${a.trackingNumber} → order ${a.orderId ?? "utan order"}: ${a.kalla} ${lage}`,
    a.sistaLed ? `sista ledet ${loggtext(a.sistaLed)}` : null,
    `${vad}${a.skal ? ` (${a.skal})` : ""}`,
    a.ombud.rad ? `rad "${loggtext(a.ombud.rad)}" (ombud: ${a.ombud.lage ?? "nej"})` : "ingen rad",
  ]
    .filter(Boolean)
    .join(", ");
}
