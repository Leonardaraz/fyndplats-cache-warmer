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
// ☠️ 17TRACK FÖR PAKET UTAN ANNAN KÄLLA (2026-12-05). Pushen kommer bara när
// 17TRACK:s status ändras, och ett DPD-paket hos ett ombud står kvar på
// OutForDelivery, också sedan kunden hämtat det: 10258 fick bara "på väg" och
// låg hos ombudet i en vecka. Pollen läser därför 17TRACK själv (lib/track17-las,
// bara läsning, ingen registrering) för paket som varken AliExpress eller GLS
// känner, och samma beslut som pushen avgör: sista ledets texter, kan hämtas
// bara med en ombudsrad, hämtat blir levererat.
//
// ☠️ LEVERERAT EFTER "KAN HÄMTAS" KRÄVER HÄMTNING (10299, 2026-12-04): kunden
// fick "kan hämtas" via 17TRACK och "levererat" från pollen 44 minuter senare,
// på AliExpress "delivered". Står raden på "kan hämtas" går levererat bara med
// en hämtat-rad eller en händelse nyare än första beskedet
// (levereratUtanHamtning).
//
// PÅMINNELSEN (2026-12-05): ligger paketet kvar hos ombudet fyra dygn efter
// första "kan hämtas" får kunden en påminnelse, en per order, och efter sex
// dygn får Leonard ett larm. Påminnelsen går bara när källan just nu säger att
// paketet ligger hos ombudet, och bara när växeln står på "pa"
// (lib/leveranspaminnelse). Annars loggas den torrt.
//
// ☠️ HELLMANN FÖR STYCKEGODS (2026-12-13). 17TRACK känner inte Hellmanns
// road-nummer, så ett Hellmann-paket fick aldrig levererat-mejlet: order 10398
// levererades 11 december och stod kvar som "på väg". Ett kollinummer (NVE,
// samma form som SSCC) som varken AliExpress, GLS eller 17TRACK har händelser
// för frågas hos Hellmann (lib/hellmann-source), samma lager som /api/track
// (2c). Formen delas med DHL:s och PostNords kolli, och de frågas inte hos
// Hellmann när 17TRACK redan har händelser för dem. Ett levererat som är
// äldre än tre dygn ger inget mejl, som för 17TRACK (gammalLeverans).
//
// Auth: Vercel Cron skickar "Authorization: Bearer $CRON_SECRET". Saknas
// CRON_SECRET i miljön släpper vi igenom (samma mönster som övriga cron-routes).

import { NextResponse } from "next/server";
import { fraga, K, sparning } from "@/lib/wix-lager";
import { fetchAliExpressEvents } from "@/lib/ae-source";
import { dagOchManad, sistaHamtdag } from "@/lib/avi-ko";
import { maskCarrier } from "@/lib/carrier-mask";
import { claimDeliveryNotification } from "@/lib/delivery-dedup";
import { beslutsrad, hosOmbudetSedan, sendDeliveryNotification } from "@/lib/delivery-notify";
import { ordrarAttSvepa } from "@/lib/delivery-order";
import { fetchGlsStatus } from "@/lib/gls-source";
import { GLS_INGET_SVAR, liknarGlsNummer } from "@/lib/gls-track";
import { fetchHellmannSparning } from "@/lib/hellmann-source";
import { hellmannKollinummer } from "@/lib/hellmann-track";
import { larmaLeverans } from "@/lib/leveranslarm";
import { paminnelseVaxel } from "@/lib/leveranspaminnelse";
import { lasSparInfo, type SparInfo } from "@/lib/track17-las";
import { svenskVaggklocka } from "@/lib/track-i18n";
import {
  OMBUDSLARM,
  PAMINNELSE,
  POLL_MAX_PER_KÖRNING,
  POLL_MAX_ÅLDER_DAGAR,
  POLL_PAUS_MS,
  POLL_STATUSAR,
  gammalLeverans,
  leveransBeslut,
  levereratUtanHamtning,
  mappningsStatus,
  nyastTid,
  ombudsRad,
  orderNyckel,
  paminnelseLage,
  sistaLedetsHandelser,
  skaSkrivaStatus,
  stoppSkal,
  texterAv,
  väntaPåGls,
  type LeveransBeslut,
} from "@/lib/delivery-status";
import { jobbstopp } from "@/lib/jobb";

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

/**
 * Har 17TRACK någon händelse för paketet, på något led? Samma prov som
 * hasRealEvents i /api/track. Ett registrerat nummer utan händelser (som ett
 * Hellmann-kolli, som 17TRACK inte kan följa) har det inte.
 */
function harHandelser17(t17: SparInfo | null): boolean {
  if (!t17) return false;
  if (t17.latest_event?.time_iso || t17.latest_event?.time_utc) return true;
  return (t17.tracking?.providers ?? []).some((p) => (p.events?.length ?? 0) > 0);
}

/** Sista hämtdagen ur avikön (FyndplatsAvier) för numret, färdig text, när den finns och inte har passerat. */
async function sistaHamtdagFor(trackingNumber: string, nuMs: number): Promise<string | undefined> {
  try {
    const rader = await fraga(K.avier, { filter: { trackingNumber }, limit: 5 });
    for (const rad of rader) {
      const sista = sistaHamtdag(rad.lastPickupDate, nuMs);
      if (sista.lage === "ok") return sista.text;
    }
  } catch (err) {
    console.warn("[ae-delivery-poll] kunde inte läsa avikön", err instanceof Error ? err.message : err);
  }
  return undefined;
}

/**
 * Påminnelsen och larmet för ett paket som källan just nu säger ligger hos
 * ombudet (se huvudet). Räknas från första "kan hämtas"-beskedet. Påminnelsen
 * går en gång per order, och bara när växeln står på "pa"; annars loggas den
 * torrt, också det en gång per order. Larmet går en gång per paket.
 */
async function paminnOmOmbudet(
  rad: MappingRad,
  rawCarrier: string | undefined,
  kalla: string,
  nuMs: number,
  vaxel: "torr" | "pa",
  rakna: { skickade: number; torra: number; larm: number },
): Promise<void> {
  const sedan = await hosOmbudetSedan(rad.tracking_number);
  const lage = paminnelseLage(sedan, nuMs);
  if (!lage.paminnelse || sedan === null) return;
  const order = rad.order_id ? `order ${rad.order_id}` : "utan order";
  if (lage.larm) {
    const larmat = await larmaLeverans({
      trackingNumber: rad.tracking_number,
      orderId: rad.order_id,
      lage: OMBUDSLARM,
      transportor: rawCarrier,
      detalj: `Hos ombudet sedan ${dagOchManad(sedan)} (första "kan hämtas", ${kalla}). Påminnelsen till kunden: ${vaxel === "pa" ? "på" : "torr, inte skickad"}.`,
    });
    if (larmat) rakna.larm++;
  }
  const sistaDag = await sistaHamtdagFor(rad.tracking_number, nuMs);
  const nyckel = rad.order_id ? orderNyckel(rad.order_id) : rad.tracking_number;
  if (vaxel !== "pa") {
    if (await claimDeliveryNotification(nyckel, `${PAMINNELSE}_torr`, "ae-poll", null)) {
      rakna.torra++;
      console.log(`[ae-delivery-poll] påminnelse (torr): ${rad.tracking_number} → ${order}, hos ombudet sedan ${dagOchManad(sedan)}${sistaDag ? `, sista hämtdag ${sistaDag}` : ""}`);
    }
    return;
  }
  const utfall = await sendDeliveryNotification({
    trackingNumber: rad.tracking_number,
    mottagare: rad,
    status: "pickup_reminder",
    rawCarrier,
    channel: "ae-poll",
    logg: "[ae-delivery-poll]",
    paminnelse: { sedanMs: sedan, sistaHamtdag: sistaDag },
  });
  if (utfall.sent) rakna.skickade++;
}

export async function GET(request: Request) {
  const stopp = jobbstopp("ae-delivery-poll");
  if (stopp) return stopp;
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
    /** Paket som bara 17TRACK kände (lib/track17-las). */
    via17track: 0,
    /** Styckegods som bara Hellmann kände (lib/hellmann-source). */
    viaHellmann: 0,
    /** Levererat som väntar på bevis för hämtningen (levereratUtanHamtning). */
    väntarPåHämtning: 0,
    /** Gamla levererat ur 17TRACK-läsningen: raden levererad, inget mejl (gammalLeverans). */
    gamlaLeveranser: 0,
    påminnelser: { skickade: 0, torra: 0, larm: 0 },
    ordrar: { granskade: 0, skickade: [] as string[], väntar: 0, misslyckade: [] as Array<{ order: string; reason: string }> },
    avbrutenAvTid: false,
  };

  // 17TRACK:s läge för hela urvalet i ett eller två anrop. Används bara för
  // paket som varken AliExpress eller GLS känner (se huvudet).
  const sparInfo = await lasSparInfo(rader.map((r) => r.tracking_number));
  const vaxel = await paminnelseVaxel();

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
    const t17 = !ae && !gls ? sparInfo.get(rad.tracking_number.trim().toUpperCase()) ?? null : null;
    // Hellmann för kollinummer som ingen annan källa har händelser för (se
    // huvudet). Null när Hellmann inte känner numret eller inte svarar.
    const hellmann = !ae && !gls && !harHandelser17(t17) && hellmannKollinummer(rad.tracking_number)
      ? await fetchHellmannSparning(rad.tracking_number)
      : null;
    const hm = hellmann && hellmann.handelser.length > 0 ? hellmann : null;
    if (!ae && !gls && !t17 && !hm) {
      summering.utanKälla++;
      await paus(POLL_PAUS_MS);
      continue;
    }

    // Källan och dess underlag. GLS egen status och AliExpress härledda status
    // är transportörens egna (egenOmbudsstatus). 17TRACK:s är en tolkning, och
    // där krävs sista ledets ombudsrad för "kan hämtas".
    const nu = Date.now();
    let kalla: "GLS" | "AliExpress" | "Hellmann" | "17TRACK";
    let rawCarrier: string | undefined;
    let status: string | undefined;
    let subStatus: string | undefined;
    let texter: string[] = [];
    let handelseTid: number | null;
    if (gls) {
      kalla = "GLS";
      rawCarrier = "GLS";
      status = gls;
      handelseTid = nyastTid(ae?.events.map((e) => e.time) ?? []);
    } else if (ae) {
      kalla = "AliExpress";
      rawCarrier = ae.carrier;
      status = ae.status;
      texter = ae.texter;
      handelseTid = nyastTid(ae.events.map((e) => e.time));
    } else if (hm) {
      // Hellmanns egen status och våra egna texter (lib/hellmann-track), inga
      // orter. Tiderna är tyska, samma som svenska (som /api/track).
      kalla = "Hellmann";
      summering.viaHellmann++;
      rawCarrier = "Hellmann";
      status = hm.status;
      texter = hm.handelser.map((h) => h.text);
      handelseTid = nyastTid(hm.handelser.map((h) => svenskVaggklocka(h.tid, "Tyskland", true)));
    } else {
      kalla = "17TRACK";
      summering.via17track++;
      const handelser = sistaLedetsHandelser(t17?.latest_event, t17?.tracking?.providers);
      rawCarrier = t17?.tracking?.providers?.[0]?.provider?.name;
      status = t17?.latest_status?.status;
      subStatus = t17?.latest_status?.sub_status;
      texter = texterAv(handelser);
      handelseTid = nyastTid(handelser.map((e) => e.time_utc ?? e.time_iso));
    }
    const transportor = kalla === "17TRACK" ? maskCarrier(rawCarrier) : rawCarrier;
    let beslut: LeveransBeslut = leveransBeslut({
      status,
      subStatus,
      texterNyastForst: texter,
      transportor,
      egenOmbudsstatus: kalla !== "17TRACK",
      handelseTid,
      nu,
    });
    let skal = stoppSkal({ status, beslut, transportor, handelseTid, nu });
    const ombud = ombudsRad(texter);

    // GLS svarade inte: levererat och kan hämtas väntar till nästa körning, så
    // att AliExpress "Package delivered." inte blir fel mejl om ett paket hos
    // ombudet (se huvudet). Raden står kvar i urvalet.
    if (glsSvar === GLS_INGET_SVAR && väntaPåGls(beslut, ae?.events.map((e) => e.time) ?? [], nu)) {
      summering.väntarPåGls++;
      await paus(POLL_PAUS_MS);
      continue;
    }

    // ☠️ Levererat efter "kan hämtas" kräver hämtning (10299, se huvudet). GLS
    // egen status skiljer redan ombudet från levererat och gäller som den är.
    if (
      !gls
      && beslut.typ === "mejl"
      && beslut.status === "delivered"
      && rad.status === "available_for_pickup"
      && levereratUtanHamtning({
        beslut,
        mappningsStatus: rad.status,
        ombud: ombud.lage,
        hosOmbudetSedanMs: await hosOmbudetSedan(rad.tracking_number),
        handelseTidMs: handelseTid,
        nuMs: nu,
      })
    ) {
      beslut = { typ: "inget" };
      skal = "levererat utan bevis för hämtning, raden står på kan hämtas";
      summering.väntarPåHämtning++;
    }

    // ☠️ Ett gammalt levererat ur 17TRACK-läsningen: raden blir levererad, men
    // inget mejl (GAMMAL_LEVERANS_DAGAR). Pushen hade kommit när det hände.
    // Samma för Hellmann: pollen frågar varannan timme, och ett levererat som
    // är äldre än tre dygn hann den inte med (före källan fanns, eller när
    // Hellmann inte svarade). Kunden har haft paketet i dagar.
    if ((kalla === "17TRACK" || kalla === "Hellmann") && gammalLeverans(beslut, handelseTid, nu)) {
      beslut = { typ: "inget" };
      skal = "levererat för mer än tre dygn sedan, raden blir levererad utan mejl";
      summering.gamlaLeveranser++;
      if (!dryRun) {
        try {
          await sparning.sattStatus(rad.tracking_number, "delivered");
        } catch (err) {
          console.error(`[ae-delivery-poll] statusskrivning ${rad.tracking_number} misslyckades`, err);
        }
      }
    }

    const sistaBiten = status === "Delivered" || status === "OutForDelivery" || status === "AvailableForPickup" || status === "DeliveryFailure";
    if (beslut.typ === "mejl" && beslut.status === rad.status) skal = "samma läge som förut, inget nytt mejl";
    if (sistaBiten || beslut.typ !== "inget") {
      console.log(beslutsrad({
        logg: "[ae-delivery-poll]",
        trackingNumber: rad.tracking_number,
        orderId: rad.order_id,
        kalla,
        status,
        subStatus,
        sistaLed: rawCarrier,
        beslut,
        ombud,
        skal,
      }));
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
    const mejlStatus = beslut.typ === "mejl" ? beslut.status : null;
    if (!mejlStatus || mejlStatus === rad.status) {
      // Inget att mejla, eller redan på den status vi skulle mejla om
      // (out_for_delivery igen). Delivered efter out_for_delivery går vidare.
      // Ligger paketet fortfarande hos ombudet prövas påminnelsen.
      if (mejlStatus === "available_for_pickup" && rad.status === "available_for_pickup" && !dryRun) {
        await paminnOmOmbudet(rad, rawCarrier, kalla, nu, vaxel, summering.påminnelser);
      }
      summering.iTransit++;
      await paus(POLL_PAUS_MS);
      continue;
    }

    if (dryRun) {
      summering.skickade.push({ tn: rad.tracking_number, status: `${mejlStatus} (torr)` });
      await paus(POLL_PAUS_MS);
      continue;
    }

    const channel = kalla === "17TRACK" ? "track17-poll" : kalla === "Hellmann" ? "hellmann-poll" : "ae-poll";
    const utfall = await sendDeliveryNotification({
      trackingNumber: rad.tracking_number,
      mottagare: rad,
      status: mejlStatus,
      rawCarrier,
      channel,
      logg: "[ae-delivery-poll]",
    });
    // Larmet från kanalen som vann anspråket (se webhooken): förloraren vet inte
    // om kunden fick mejlet.
    if (mejlStatus === "delivery_failed" && (utfall.sent || utfall.reason !== "duplicate_suppressed")) {
      await larmaLeverans({
        trackingNumber: rad.tracking_number,
        orderId: rad.order_id,
        lage: "DeliveryFailure",
        transportor: rawCarrier,
        kundmejl: utfall.sent ? "har fått mejlet \"Leveransen misslyckades\"" : `fick inget mejl (${utfall.reason})`,
      });
    }

    if (utfall.sent) summering.skickade.push({ tn: rad.tracking_number, status: mejlStatus });
    else if (utfall.reason === "duplicate_suppressed") summering.dubbletter++;
    else if (utfall.reason === "vantar_pa_ovriga_paket") summering.väntarPåÖvrigaPaket++;
    else summering.misslyckade.push({ tn: rad.tracking_number, reason: utfall.reason });

    // ☠️ Statusen skrivs bara när mejlet är skickat (av oss eller pushen).
    // Skrevs den vid Resend-fel hade raden lämnat urvalet och kunden aldrig
    // fått mejlet — pollen ÄR återförsöket. Se lib/delivery-status.
    if (skaSkrivaStatus(utfall)) {
      try {
        await sparning.sattStatus(rad.tracking_number, mappningsStatus(beslut, null) ?? mejlStatus);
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
      + `${summering.väntarPåGls} väntar på GLS, ${summering.via17track} via 17TRACK, ${summering.väntarPåHämtning} väntar på hämtning, ${summering.gamlaLeveranser} gamla levererat utan mejl; `
      + `påminnelser: ${summering.påminnelser.skickade} skickade, ${summering.påminnelser.torra} torra, ${summering.påminnelser.larm} larm; `
      + `ordrar: ${summering.ordrar.granskade} granskade, ${summering.ordrar.skickade.length} skickade, `
      + `${summering.ordrar.väntar} väntar, ${summering.ordrar.misslyckade.length} misslyckade${dryRun ? " (torr)" : ""}${summering.avbrutenAvTid ? " — AVBRUTEN AV TID" : ""}`,
  );
  return NextResponse.json(summering);
}
