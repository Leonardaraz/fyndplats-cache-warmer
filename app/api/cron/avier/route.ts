// app/api/cron/avier/route.ts
// Vercel Cron entry: GET /api/cron/avier
// Schedule: "7,22,37,52 * * * *" (var 15:e minut, förskjutet från de andra; se vercel.json).
//
// VARFÖR. VEVOR och Aosom har info@fyndplats.com på sändningen, så
// transportörens avi ("kan hämtas", hämtkod, sista dag) hamnar hos oss när
// kundens telefonnummer saknas eller är fel. Leonard vidarebefordrade dem för
// hand. Transportörens mejl visar ofta leverantören som avsändare, så det
// skickas aldrig vidare. I stället lägger Claudes schemalagda körning en rad i
// FyndplatsAvier, och den här cronen skickar VÅR avi: samma mall, samma
// maskning och samma dedup som SMS-flödet (app/api/sms-inbound).
//
// ☠️ Mottagaren kommer bara ur vår egen spårningstabell (FyndplatsSparning),
// aldrig ur raden, och radens ordernummer måste höra till spårningsnumret.
// Raden granskas i lib/avi-ko.ts. Har SMS-flödet redan skickat avin för numret
// vinner det anspråket och raden avslutas som "redan skickad".
//
// Auth: Vercel Cron skickar "Authorization: Bearer $CRON_SECRET". Saknas
// CRON_SECRET i miljön släpper vi igenom (samma mönster som övriga cron-routes).

import { NextResponse } from "next/server";
import { Resend } from "resend";
import { render } from "@react-email/render";
import { avier, sparning, WixDataFel, type Rad } from "@/lib/wix-lager";
import { AVI_MAX_FORSOK, AVI_MAX_PER_KORNING, granskaAvi, ordernummerStammer } from "@/lib/avi-ko";
import { claimDeliveryNotification, releaseDeliveryNotification } from "@/lib/delivery-dedup";
import { maskCarrierOrUndefined, transportorText } from "@/lib/carrier-mask";
import { reviewFormUrl } from "@/lib/review-token";
import { fetchWixOrder, buildOrderConfirmationProps } from "@/app/api/wix-webhook/route";
import DeliveryNotificationEmail, { deliverySubject } from "@/emails/delivery-notification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FROM = "Fyndplats <orders@fyndplats.se>";
const REPLY_TO = "info@fyndplats.com";
const LOGG = "[avier]";

/** Väggklocka, under maxDuration med marginal så att svaret alltid hinner ut. */
const TIDSBUDGET_MS = 50_000;

function isAuthorised(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return true; // dev fallback
  return request.headers.get("authorization") === `Bearer ${expected}`;
}

const fel = (err: unknown) => (err instanceof Error ? err.message : String(err));

function firstName(fullName: string | null): string {
  if (!fullName) return "kund";
  return fullName.trim().split(/\s+/)[0] || "kund";
}

type Utfall = { order?: string; resultat: string };

async function avslutat(id: string, order: string | undefined, resultat: string, resendId?: string): Promise<Utfall> {
  try {
    await avier.avsluta(id, { result: resultat, resendId });
  } catch (err) {
    console.error(`${LOGG} kunde inte avsluta raden ${id}`, fel(err));
  }
  console.log(`${LOGG} ${order ? `order ${order}: ` : ""}${resultat}`);
  return { order, resultat };
}

/** Tillfälligt fel: raden lämnas tillbaka, och efter AVI_MAX_FORSOK ges den upp. */
async function provaIgen(id: string, rad: Rad, order: string, skal: string): Promise<Utfall> {
  const forsok = (typeof rad.attempts === "number" ? rad.attempts : 0) + 1;
  if (forsok >= AVI_MAX_FORSOK) return avslutat(id, order, `fel efter ${forsok} försök: ${skal}`);
  try {
    await avier.slapp(id, forsok);
  } catch (err) {
    console.error(`${LOGG} kunde inte lämna tillbaka raden ${id}`, fel(err));
  }
  console.warn(`${LOGG} order ${order}: ${skal}, prövas igen (försök ${forsok})`);
  return { order, resultat: `prövas igen: ${skal}` };
}

async function skickaAvi(id: string, rad: Rad, resendKey: string): Promise<Utfall> {
  const g = granskaAvi(rad);
  if (!g.ok) return avslutat(id, undefined, `nekad: ${g.skal}`);
  const { avi } = g;

  let mapping;
  try {
    mapping = await sparning.hamtaVersaler(avi.trackingNumber.toUpperCase());
  } catch (err) {
    return provaIgen(id, rad, avi.orderNumber, `spårningen gick inte att läsa (${fel(err)})`);
  }
  // 'ambiguous' = två kunder på samma nummer: vi vet inte vem avin gäller.
  if (!mapping || mapping.status === "ambiguous" || !mapping.customer_email) {
    return avslutat(id, avi.orderNumber, "nekad: spårningsnumret finns inte hos oss");
  }
  if (!mapping.order_id) return avslutat(id, avi.orderNumber, "nekad: spårningsnumret saknar order");

  let order: Record<string, unknown> | null = null;
  try {
    order = await fetchWixOrder(mapping.order_id);
  } catch (err) {
    return provaIgen(id, rad, avi.orderNumber, `ordern gick inte att hämta (${fel(err)})`);
  }
  if (!order) return provaIgen(id, rad, avi.orderNumber, "ordern gick inte att hämta");
  if (!ordernummerStammer(avi.orderNumber, order)) {
    return avslutat(id, avi.orderNumber, "nekad: ordernumret hör inte till spårningsnumret");
  }

  const nummer = mapping.tracking_number;
  const won = await claimDeliveryNotification(nummer, avi.status, "avi-mejl", mapping.customer_email);
  if (!won) return avslutat(id, avi.orderNumber, "redan skickad");

  const byggd = buildOrderConfirmationProps(order);
  const props = {
    orderNumber: byggd?.orderNumber,
    items: byggd?.items,
    reviewUrl: reviewFormUrl(mapping.order_id, "https://www.fyndplats.se", process.env.REVIEW_TOKEN_SECRET) ?? undefined,
    firstName: firstName(mapping.customer_name),
    status: avi.status,
    pickupLocation: avi.pickupLocation,
    pickupCode: avi.pickupCode,
    pickupUrl: avi.pickupUrl,
    trackingNumber: nummer,
    // Maskas som i SMS-flödet: bara allowlistade bud, aldrig leverantören.
    carrier: transportorText(nummer, maskCarrierOrUndefined(avi.carrier)),
  };

  try {
    const html = await render(DeliveryNotificationEmail(props));
    const sent = await new Resend(resendKey).emails.send({
      from: FROM,
      to: mapping.customer_email,
      replyTo: REPLY_TO,
      subject: deliverySubject(props),
      html,
    });
    if (sent.error) {
      await releaseDeliveryNotification(nummer, avi.status);
      return provaIgen(id, rad, avi.orderNumber, `Resend svarade fel (${String(sent.error.message ?? sent.error)})`);
    }
    // Spårningsradens status lämnas orörd: står den kvar i luften fortsätter
    // AliExpress-pollen fråga efter paketet, och kunden får sitt levererat-mejl
    // (med omdömesknappen) även när 17TRACK inte känner igen budet.
    return avslutat(id, avi.orderNumber, `skickad (${nummer}, resendId=${sent.data?.id ?? "?"})`, sent.data?.id);
  } catch (err) {
    await releaseDeliveryNotification(nummer, avi.status);
    return provaIgen(id, rad, avi.orderNumber, `oväntat fel (${fel(err)})`);
  }
}

export async function GET(request: Request) {
  if (!isAuthorised(request)) {
    return NextResponse.json({ ok: false, error: "unauthorised" }, { status: 401 });
  }
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    console.error(`${LOGG} RESEND_API_KEY saknas, kan inte mejla`);
    return NextResponse.json({ ok: false, error: "resend_not_configured" }, { status: 500 });
  }

  let rader: Rad[];
  try {
    rader = await avier.vantande(AVI_MAX_PER_KORNING);
  } catch (err) {
    // Kollektionen skapas när Leonard sagt ja till att slå på avikön. Före
    // det är en saknad kollektion inget fel, bara en tom kö.
    if (err instanceof WixDataFel && err.kod === "WDE0025") {
      console.warn(`${LOGG} kollektionen FyndplatsAvier finns inte än, inget att skicka`);
      return NextResponse.json({ ok: true, vantande: 0, kollektionSaknas: true });
    }
    console.error(`${LOGG} kunde inte läsa kön`, fel(err));
    return NextResponse.json({ ok: false, error: "ko_read_failed" }, { status: 500 });
  }

  const start = Date.now();
  const utfall: Utfall[] = [];
  let avbrutenAvTid = false;
  for (const rad of rader) {
    if (Date.now() - start > TIDSBUDGET_MS) {
      avbrutenAvTid = true;
      break;
    }
    const id = typeof rad._id === "string" ? rad._id : "";
    if (!id) continue;
    let tagen = false;
    try {
      tagen = await avier.ta(id);
    } catch (err) {
      console.error(`${LOGG} kunde inte ta raden ${id}`, fel(err));
      continue;
    }
    if (!tagen) continue; // en annan körning hann före
    utfall.push(await skickaAvi(id, rad, resendKey));
  }

  return NextResponse.json({ ok: true, vantande: rader.length, utfall, avbrutenAvTid });
}
