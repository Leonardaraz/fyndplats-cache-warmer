// app/api/track17-webhook/route.ts
//
// 17TRACK PUSH-webhook (TRACKING_UPDATED / TRACKING_STOPPED). Den PÅLITLIGA
// ryggraden för leveransnotiser: 17TRACK pushar status per REGISTRERAT
// spårnummer → vi slår upp kunden i tracking_mapping (exakt, ingen gissning)
// och mejlar en branded, maskerad notis. Ersätter den Velo-baserade
// _functions/track_webhook som blev orphan efter DNS-cutovern till Vercel.
//
// Vägar in (samma handler):
//   - /api/track17-webhook            (kanonisk)
//   - /_functions/track_webhook       (legacy — rewrite i next.config.ts, så
//                                      17TRACK-dashboardens befintliga URL
//                                      funkar utan ändring)
//
// Säkerhet: 17TRACK signerar varje push med `sign` = SHA256(<raw body>/<api
// key>). Vi verifierar mot TRACK17_API_KEY (lib/track17) → forged/felställda
// pushar avvisas med 403. Ingen annan auth behövs.
//
// Maskering: mejlet visar generisk status + (allowlistad) transportör + ev.
// /sparning-länk. Inga events, ingen ursprungs-carrier, inget land → kan inte
// läcka dropship-ursprunget. Carrier maskas via lib/carrier-mask.
// Ordersammanfattningen (ordernummer + rader) hämtas ur VÅR Wix-order, alltså
// svenska titlar och vår egen media — den bär ingen leverantörsdata.
//
// Dedup: delar lib/delivery-dedup med AliExpress-pollen, avikön och SMS-flödet
// så att kunden aldrig får samma besked två gånger (ett per kanal).
//
// Vilket läge som ger vilket mejl avgör lib/delivery-status (leveransBeslut):
// levererat, ute för leverans, kan hämtas UTAN kod och leveransen
// misslyckades. ☠️ Ett paket hos ett ombud heter "Delivered" hos 17TRACK
// (audit 2026-12-03): beslutet läser därför transportörens senaste text, och
// för GLS-paket GLS egen status (medGlsStatus), innan "levererat" går. Retur,
// förlust och skada larmar Leonard (lib/leveranslarm).
//
// ☠️ Bara SISTA LEDETS texter (10327, 2026-12-04): DHL:s "ready for
// collection" gav "kan hämtas" medan PostNord höll paketet för hemleverans.
// 17TRACK:s AvailableForPickup räcker inte heller ensam, och ett levererat
// efter "kan hämtas" kräver att kunden har hämtat paketet (10299). Varje
// beslut på sista biten loggas med raden som avgjorde (beslutsrad).

import { NextResponse, type NextRequest } from "next/server";
import { sparning } from "@/lib/wix-lager";
import { verify17TrackSign } from "@/lib/track17";
import { beslutsrad, hosOmbudetSedan, sendDeliveryNotification } from "@/lib/delivery-notify";
import {
  leveransBeslut,
  levereratUtanHamtning,
  mappningsStatus,
  medGlsStatus,
  nyastTid,
  ombudsRad,
  sistaLedetsHandelser,
  stoppSkal,
  texterAv,
} from "@/lib/delivery-status";
import { maskCarrier } from "@/lib/carrier-mask";
import { fetchGlsStatus } from "@/lib/gls-source";
import { GLS_INGET_SVAR, liknarGlsNummer } from "@/lib/gls-track";
import { larmaLeverans } from "@/lib/leveranslarm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Status → mejl och terminal-listan bor i lib/delivery-status — delade med
// AliExpress-pollen så de två källorna aldrig mejlar på olika status.

interface Track17PushEvent {
  description?: string;
  time_iso?: string;
  time_utc?: string;
}

interface Track17PushRoot {
  number?: string;
  track_info?: {
    latest_status?: { status?: string; sub_status?: string };
    latest_event?: Track17PushEvent;
    tracking?: { providers?: Array<{ provider?: { name?: string }; events?: Track17PushEvent[] }> };
  };
}

interface TrackingMappingRow {
  tracking_number: string;
  order_id: string | null;
  customer_email: string;
  customer_name: string | null;
  status: string;
}

async function findMapping(trackingNumber: string): Promise<TrackingMappingRow | null> {
  try {
    const rad = await sparning.hamta(trackingNumber);
    return rad && rad.status !== "ambiguous" ? rad : null;
  } catch (err) {
    console.error("[track17-webhook] tracking_mapping lookup failed", err);
    return null;
  }
}

async function updateMappingStatus(trackingNumber: string, status: string): Promise<void> {
  try {
    await sparning.sattStatus(trackingNumber, status);
  } catch (err) {
    console.error("[track17-webhook] mapping status update failed", err);
  }
}

export async function POST(req: NextRequest) {
  // Råtexten MÅSTE läsas oförändrad för signaturen.
  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const sign = req.headers.get("sign") ?? req.headers.get("Sign");
  if (!verify17TrackSign(rawBody, sign)) {
    console.warn("[track17-webhook] ogiltig eller saknad signatur");
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  let payload: { event?: string; data?: Track17PushRoot } & Track17PushRoot;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Ogiltig JSON" }, { status: 400 });
  }

  // Stopp-event bär bara minimaldata — inget att mejla.
  if (payload?.event === "TRACKING_STOPPED") {
    return NextResponse.json({ ok: true, stopped: true }, { status: 200 });
  }

  const root: Track17PushRoot = payload?.data ?? payload;
  const trackingNumber = root?.number;
  if (!trackingNumber) {
    return NextResponse.json({ error: "number saknas" }, { status: 400 });
  }

  const ti = root.track_info;
  const rawStatus = ti?.latest_status?.status;
  const subStatus = ti?.latest_status?.sub_status;
  const rawCarrier = ti?.tracking?.providers?.[0]?.provider?.name;
  const transportor = maskCarrier(rawCarrier);
  // Sista ledets händelser, nyast först, samma som /api/track och pollen läser.
  const handelser = sistaLedetsHandelser(ti?.latest_event, ti?.tracking?.providers);
  const texter = texterAv(handelser);
  const handelseTid = nyastTid(handelser.map((e) => e.time_utc ?? e.time_iso));
  const nu = Date.now();
  let beslut = leveransBeslut({ status: rawStatus, subStatus, texterNyastForst: texter, transportor, handelseTid, nu });
  let skal = stoppSkal({ status: rawStatus, beslut, transportor, handelseTid, nu });

  // ☠️ GLS-paket: 17TRACK säger Delivered när DSV lämnat paketet hos ett ombud,
  // och texten nämner inte alltid ombudet. GLS egen status gör det
  // (DELIVEREDPS). Känner GLS inte numret, eller svarar inte alls
  // (GLS_INGET_SVAR), står beslutet kvar (lib/delivery-status). Pushen väntar
  // inte på GLS: den har ingen egen omkörning, och 17TRACK bär GLS egna texter.
  // Det är AliExpress-pollen som väntar (väntaPåGls). GLS frågas också när
  // 17TRACK:s AvailableForPickup stoppades för att ombudsraden saknades.
  let glsSvarade = false;
  if (
    (transportor === "GLS" || liknarGlsNummer(trackingNumber))
    && ((beslut.typ === "mejl" && (beslut.status === "delivered" || beslut.status === "available_for_pickup"))
      || (beslut.typ === "inget" && rawStatus === "AvailableForPickup"))
  ) {
    const glsSvar = await fetchGlsStatus(trackingNumber);
    const gls = glsSvar === GLS_INGET_SVAR ? null : glsSvar;
    glsSvarade = gls !== null;
    beslut = medGlsStatus(beslut, gls, rawStatus);
    if (glsSvarade) skal = `GLS egen status ${gls}`;
  }

  // Slå upp kunden (exakt — spårnumret 17TRACK pushar ÄR det registrerade).
  const mapping = await findMapping(trackingNumber);
  const ombud = ombudsRad(texter);

  // ☠️ Levererat efter "kan hämtas" kräver att kunden har hämtat paketet
  // (10299): en hämtat-rad, eller en händelse som är nyare än första "kan
  // hämtas". Annars blir det inget, och raden står kvar på "kan hämtas".
  if (
    mapping
    && !glsSvarade
    && beslut.typ === "mejl"
    && beslut.status === "delivered"
    && mapping.status === "available_for_pickup"
    && levereratUtanHamtning({
      beslut,
      mappningsStatus: mapping.status,
      ombud: ombud.lage,
      hosOmbudetSedanMs: await hosOmbudetSedan(trackingNumber),
      handelseTidMs: handelseTid,
      nuMs: nu,
    })
  ) {
    beslut = { typ: "inget" };
    skal = "levererat utan bevis för hämtning, raden står på kan hämtas";
  }

  // En rad per beslut på sista biten, och för varje mejl eller larm.
  const sistaBiten = rawStatus === "Delivered" || rawStatus === "OutForDelivery" || rawStatus === "AvailableForPickup" || rawStatus === "DeliveryFailure";
  if (sistaBiten || beslut.typ !== "inget") {
    console.log(beslutsrad({
      logg: "[track17-webhook]",
      trackingNumber,
      orderId: mapping?.order_id ?? null,
      kalla: "17TRACK",
      status: rawStatus,
      subStatus,
      sistaLed: rawCarrier,
      beslut,
      ombud,
      skal,
    }));
  }

  // Spegla läget i mappningen oavsett om vi mejlar (driver bl.a. /sparning OCH
  // håller SMS-FIFO-poolen ren). Terminala status flyttas till 'exception' så
  // döda paket inte ligger kvar som in_transit och gissas i FIFO. Ett paket
  // hos ett ombud blir 'available_for_pickup', aldrig 'delivered', och en
  // misslyckad leverans 'delivery_failed', som pollen fortsätter följa.
  if (mapping) {
    const ny = mappningsStatus(beslut, rawStatus);
    if (ny) await updateMappingStatus(trackingNumber, ny);
  }

  if (beslut.typ === "inget") {
    return NextResponse.json({ ok: true, tracked: trackingNumber, status: rawStatus, sent: false, reason: "non_push_status" }, { status: 200 });
  }
  if (!mapping) {
    // Okänt nummer (ännu ingen fulfillment-mappning) — kvittera, gör inget.
    return NextResponse.json({ ok: true, tracked: trackingNumber, sent: false, reason: "no_mapping" }, { status: 200 });
  }

  if (beslut.typ === "larm") {
    const larmat = await larmaLeverans({ trackingNumber, orderId: mapping.order_id, lage: beslut.lage, transportor, senasteText: texter[0] });
    return NextResponse.json({ ok: true, tracked: trackingNumber, status: rawStatus, sent: false, reason: "larm", larmat }, { status: 200 });
  }

  // Sändaren (ordersammanfattning, omdömeslänk, maskering, dedup mot avikön och
  // mot AliExpress-pollen) bor i lib/delivery-notify — samma för båda källorna.
  const utfall = await sendDeliveryNotification({
    trackingNumber,
    mottagare: mapping,
    status: beslut.status,
    rawCarrier,
    channel: "track17",
    logg: "[track17-webhook]",
  });
  // Larmet går från kanalen som vann anspråket: förloraren vet inte om kunden
  // fick mejlet, och larmet går bara en gång per paket och läge (granskningen
  // 2026-12-03). Ett misslyckat utskick larmar med sitt skäl.
  if (beslut.status === "delivery_failed" && (utfall.sent || utfall.reason !== "duplicate_suppressed")) {
    await larmaLeverans({
      trackingNumber,
      orderId: mapping.order_id,
      lage: "DeliveryFailure",
      transportor,
      senasteText: texter[0],
      kundmejl: utfall.sent ? "har fått mejlet \"Leveransen misslyckades\"" : `fick inget mejl (${utfall.reason})`,
    });
  }
  if (!utfall.sent) {
    return NextResponse.json({ ok: true, tracked: trackingNumber, sent: false, reason: utfall.reason }, { status: 200 });
  }
  return NextResponse.json({ ok: true, tracked: trackingNumber, sent: true, status: beslut.status, resendId: utfall.resendId }, { status: 200 });
}

// Health-check (läcker inget): bekräftar bara att routen är deployad och om
// 17TRACK-nyckeln finns (krävs för signaturverifiering).
export async function GET() {
  return NextResponse.json({
    status: "ok",
    endpoint: "track17-webhook",
    method: "POST",
    auth: "17TRACK 'sign' header (SHA256 body/apiKey)",
    configured: Boolean(process.env.TRACK17_API_KEY),
    resendConfigured: Boolean(process.env.RESEND_API_KEY),
  });
}
