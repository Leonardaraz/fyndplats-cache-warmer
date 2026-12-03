// app/api/cron/ae-delivery-poll/route.ts
// Vercel Cron entry: GET /api/cron/ae-delivery-poll
// Schedule: "20 */2 * * *" (varannan timme — se vercel.json).
//
// VARFÖR. Leveransnotisen ("ute för leverans" / "levererat") fyras av
// 17TRACK:s push. Men 17TRACK registrerar bara nummer vars fraktbolag den
// känner igen, och våra EU-leverantörer använder last-mile-bolag den ofta
// inte gör. Order 10023 (2026-09-01): paketet gick från Polen, 17TRACK sa
// "carrier odetekterad, inget format-mönster matchar — ingen push för detta
// paket". Ingen push → aldrig ett "levererat"-mejl, hur väl paketet än kom
// fram. AliExpress visste däremot exakt var det var: /api/track visade fem
// händelser från deras källa medan 17TRACK hade noll.
//
// Den här cronen frågar AliExpress-källan (via cache-warmern) för varje
// paket i luften och mejlar när AE säger levererat/ute för leverans — genom
// SAMMA sändare och SAMMA dedup som pushen (lib/delivery-notify). Kommer
// pushen först vinner den anspråket och pollen hoppar; kommer pollen först
// gäller det omvända. Kunden får ett mejl, aldrig två.
//
// Den pollar ALLA paket i luften, inte bara de 17TRACK avvisade. Vi sparar
// inte registreringsutfallet, och ett registrerat nummer kan ändå aldrig
// pushas (carrier-datalucka). Priset är ett AliExpress-anrop per paket och
// körning — ~10 paket × 12 körningar per dygn. Cache-warmern cachar 5 min.
//
// ☠️ GLS-PAKET FRÅGAR GLS (2026-12-03). AliExpress text för ett GLS-paket som
// DSV lämnat hos ett ombud är bara "Package delivered.", och pollen mejlade då
// "levererat" (10279, som två dygn senare fortfarande låg hos ombudet). GLS
// egen status skiljer ombudet (DELIVEREDPS) från levererat, och den frågas för
// varje nummer med GLS form. Svarar GLS gäller GLS, annars AliExpress som
// förut. Paket hos ett ombud pollas vidare (POLL_STATUSAR), så levererat-mejlet
// går när kunden har hämtat paketet. Vilket läge som ger vilket mejl avgör
// lib/delivery-status (leveransBeslut), samma som för pushen.
//
// ☠️ GLS SOM INTE SVARAR VÄNTAR IN (förslag 2026-12-03). Föll GLS på tid,
// nätfel eller 5xx (GLS_INGET_SVAR) hade AliExpress "Package delivered." gällt,
// och just det mejlet var felet ovan. Pollen hoppar då över paketet och frågar
// GLS igen nästa körning, tills AliExpress senaste händelse är 48 timmar gammal
// (väntaPåGls). Svarar GLS att numret är okänt gäller AliExpress direkt:
// numret behöver inte vara GLS.
//
// Auth: Vercel Cron skickar "Authorization: Bearer $CRON_SECRET". Saknas
// CRON_SECRET i miljön släpper vi igenom (samma mönster som övriga cron-routes).

import { NextResponse } from "next/server";
import { sparning } from "@/lib/wix-lager";
import { fetchAliExpressEvents } from "@/lib/ae-source";
import { sendDeliveryNotification } from "@/lib/delivery-notify";
import { ordrarAttSvepa } from "@/lib/delivery-order";
import { fetchGlsStatus } from "@/lib/gls-source";
import { GLS_INGET_SVAR, liknarGlsNummer } from "@/lib/gls-track";
import { larmaLeverans } from "@/lib/leveranslarm";
import {
  POLL_MAX_PER_KÖRNING,
  POLL_MAX_ÅLDER_DAGAR,
  POLL_PAUS_MS,
  POLL_STATUSAR,
  leveransBeslut,
  mappningsStatus,
  skaSkrivaStatus,
  väntaPåGls,
} from "@/lib/delivery-status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Väggklocka. Under maxDuration med marginal så svaret alltid hinner ut —
 *  en rutt som dödas mitt i har mejlat utan att kunna säga vad. */
const TIDSBUDGET_MS = 50_000;

function isAuthorised(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return true; // dev fallback
  return request.headers.get("authorization") === `Bearer ${expected}`;
}

interface MappingRad {
  tracking_number: string;
  order_id: string | null;
  customer_email: string;
  customer_name: string | null;
  status: string;
}

const paus = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function GET(request: Request) {
  if (!isAuthorised(request)) {
    return NextResponse.json({ ok: false, error: "unauthorised" }, { status: 401 });
  }

  const start = Date.now();
  const url = new URL(request.url);
  // ?dryRun=1: fråga källan och rapportera, men mejla inte och skriv inget.
  const dryRun = url.searchParams.get("dryRun") === "1";

  // Bara paket i luften, nyast sist så de äldsta (mest sannolikt levererade)
  // tas först om tidsbudgeten skulle ta slut. 'ambiguous' (två kunder på
  // samma nummer) är aldrig med — findMapping i push/SMS exkluderar den
  // också, av samma skäl: vi vet inte vem mejlet gäller.
  let rader: MappingRad[];
  try {
    rader = await sparning.forPoll(
      [...POLL_STATUSAR],
      new Date(Date.now() - POLL_MAX_ÅLDER_DAGAR * 24 * 60 * 60 * 1000).toISOString(),
      POLL_MAX_PER_KÖRNING,
    );
  } catch (err) {
    console.error("[ae-delivery-poll] tracking_mapping-läsning misslyckades", err);
    return NextResponse.json({ ok: false, error: "db_read_failed" }, { status: 500 });
  }

  const summering = {
    ok: true,
    dryRun,
    granskade: 0,
    utanKälla: 0,
    iTransit: 0,
    skickade: [] as Array<{ tn: string; status: string }>,
    dubbletter: 0,
    misslyckade: [] as Array<{ tn: string; reason: string }>,
    väntarPåÖvrigaPaket: 0,
    /** Levererat eller kan hämtas som väntar för att GLS inte svarade (väntaPåGls). */
    väntarPåGls: 0,
    ordrar: { granskade: 0, skickade: [] as string[], väntar: 0, misslyckade: [] as Array<{ order: string; reason: string }> },
    avbrutenAvTid: false,
  };

  for (const rad of rader) {
    if (Date.now() - start > TIDSBUDGET_MS) {
      summering.avbrutenAvTid = true;
      break;
    }
    summering.granskade++;

    const ae = await fetchAliExpressEvents(rad.tracking_number);
    // GLS egen status för nummer med GLS form (se huvudet). Null när GLS inte
    // känner numret, GLS_INGET_SVAR när GLS inte svarade alls.
    const glsSvar = liknarGlsNummer(rad.tracking_number) ? await fetchGlsStatus(rad.tracking_number) : null;
    const gls = glsSvar === GLS_INGET_SVAR ? null : glsSvar;
    if (!ae && !gls) {
      summering.utanKälla++;
      await paus(POLL_PAUS_MS);
      continue;
    }

    const rawCarrier = gls ? "GLS" : ae?.carrier;
    const beslut = leveransBeslut({ status: gls ?? ae?.status, transportor: rawCarrier });

    // GLS svarade inte: levererat och kan hämtas väntar till nästa körning, så
    // att AliExpress "Package delivered." inte blir fel mejl om ett paket hos
    // ombudet (se huvudet). Raden står kvar i urvalet.
    if (glsSvar === GLS_INGET_SVAR && väntaPåGls(beslut, ae?.events.map((e) => e.time) ?? [], Date.now())) {
      summering.väntarPåGls++;
      await paus(POLL_PAUS_MS);
      continue;
    }
    if (beslut.typ === "larm" && !dryRun) {
      await larmaLeverans({ trackingNumber: rad.tracking_number, orderId: rad.order_id, lage: beslut.lage, transportor: rawCarrier });
      // Paketet är på väg tillbaka eller borta: lämna urvalet. Urvalet tar de
      // äldsta först (högst POLL_MAX_PER_KÖRNING), och ett paket som låg kvar
      // som in_transit i 45 dagar hade tagit en plats från ett nytt.
      try {
        await sparning.sattStatus(rad.tracking_number, "exception");
      } catch (err) {
        console.error(`[ae-delivery-poll] statusskrivning ${rad.tracking_number} misslyckades`, err);
      }
    }
    const status = beslut.typ === "mejl" ? beslut.status : null;
    if (!status || status === rad.status) {
      // Inget att mejla, eller redan på den status vi skulle mejla om
      // (out_for_delivery igen). Delivered efter out_for_delivery går vidare.
      summering.iTransit++;
      await paus(POLL_PAUS_MS);
      continue;
    }

    if (dryRun) {
      summering.skickade.push({ tn: rad.tracking_number, status: `${status} (torr)` });
      await paus(POLL_PAUS_MS);
      continue;
    }

    const utfall = await sendDeliveryNotification({
      trackingNumber: rad.tracking_number,
      mottagare: rad,
      status,
      rawCarrier,
      channel: "ae-poll",
      logg: "[ae-delivery-poll]",
    });
    // Larmet från kanalen som vann anspråket (se webhooken): förloraren vet inte
    // om kunden fick mejlet.
    if (status === "delivery_failed" && (utfall.sent || utfall.reason !== "duplicate_suppressed")) {
      await larmaLeverans({
        trackingNumber: rad.tracking_number,
        orderId: rad.order_id,
        lage: "DeliveryFailure",
        transportor: rawCarrier,
        kundmejl: utfall.sent ? "har fått mejlet \"Leveransen misslyckades\"" : `fick inget mejl (${utfall.reason})`,
      });
    }

    if (utfall.sent) summering.skickade.push({ tn: rad.tracking_number, status });
    else if (utfall.reason === "duplicate_suppressed") summering.dubbletter++;
    else if (utfall.reason === "vantar_pa_ovriga_paket") summering.väntarPåÖvrigaPaket++;
    else summering.misslyckade.push({ tn: rad.tracking_number, reason: utfall.reason });

    // ☠️ Statusen skrivs bara när mejlet är skickat (av oss eller pushen).
    // Skrevs den vid Resend-fel hade raden lämnat urvalet och kunden aldrig
    // fått mejlet — pollen ÄR återförsöket. Se lib/delivery-status.
    if (skaSkrivaStatus(utfall)) {
      try {
        await sparning.sattStatus(rad.tracking_number, mappningsStatus(beslut, null) ?? status);
      } catch (err) {
        console.error(`[ae-delivery-poll] statusskrivning ${rad.tracking_number} misslyckades`, err);
      }
    }

    await paus(POLL_PAUS_MS);
  }

  // Orderns levererat-mejl (ett per order, se levereratBeslut). Svepet tar
  // ordrar med ett levererat paket och inget mejl: det sista paketet kom fram
  // men mejlet gick inte (Resend-fel, eller två paket samtidigt där båda såg
  // det andra som ej framme), eller väntetiden mot ett paket som aldrig
  // rapporteras har gått ut. Sändaren avgör själv om det ska gå nu.
  if (!dryRun && !summering.avbrutenAvTid) {
    let ordrar: Awaited<ReturnType<typeof ordrarAttSvepa>> = [];
    try {
      ordrar = await ordrarAttSvepa();
    } catch (err) {
      console.error("[ae-delivery-poll] ordersvepet kunde inte läsa", err);
    }
    for (const o of ordrar) {
      if (Date.now() - start > TIDSBUDGET_MS) {
        summering.avbrutenAvTid = true;
        break;
      }
      summering.ordrar.granskade++;
      const utfall = await sendDeliveryNotification({
        trackingNumber: o.tracking_number,
        mottagare: o,
        status: "delivered",
        channel: "order-svep",
        logg: "[ae-delivery-poll]",
      });
      if (utfall.sent) summering.ordrar.skickade.push(o.order_id);
      else if (utfall.reason === "vantar_pa_ovriga_paket") summering.ordrar.väntar++;
      else if (utfall.reason !== "duplicate_suppressed") summering.ordrar.misslyckade.push({ order: o.order_id, reason: utfall.reason });
    }
  }

  console.log(
    `[ae-delivery-poll] ${summering.granskade} granskade, ${summering.skickade.length} skickade, `
      + `${summering.dubbletter} dubbletter, ${summering.misslyckade.length} misslyckade, `
      + `${summering.utanKälla} utan källa, ${summering.väntarPåÖvrigaPaket} väntar på övriga paket, `
      + `${summering.väntarPåGls} väntar på GLS; `
      + `ordrar: ${summering.ordrar.granskade} granskade, ${summering.ordrar.skickade.length} skickade, `
      + `${summering.ordrar.väntar} väntar, ${summering.ordrar.misslyckade.length} misslyckade${dryRun ? " (torr)" : ""}${summering.avbrutenAvTid ? " — AVBRUTEN AV TID" : ""}`,
  );
  return NextResponse.json(summering);
}
