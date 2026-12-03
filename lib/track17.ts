// lib/track17.ts
//
// Delade 17TRACK-helpers för headless. Två konsumenter:
//   - app/api/track17-webhook  — verifierar push-signaturen.
//   - app/api/wix-webhook       — registrerar spårnummer hos 17TRACK vid
//                                 fulfillment så pushen fyrar PROAKTIVT
//                                 (inte först när kunden öppnar /sparning).
//
// 17TRACK-nyckeln är samma konto som /api/track redan använder: env
// TRACK17_API_KEY. Push-webhookens URL sätts i 17TRACK-dashboarden (account-
// nivå) och pekar i dag på https://www.fyndplats.se/_functions/track_webhook
// (ärvt från Velo) → vi serverar den vägen via en rewrite i next.config.ts.

import { createHash, timingSafeEqual } from "node:crypto";

const REGISTER_URL = "https://api.17track.net/track/v2.2/register";

// 17TRACK-felkoder vid registrering.
const ERR_ALREADY_REGISTERED = -18019901; // ofarligt — idempotent
const ERR_CARRIER_UNDETECTED = -18019903; // auto-detektering gick bet → prova hint

// ---------------------------------------------------------------------------
// Carrier-gissning ur spårningsnumrets format. Används som andra försök när
// 17TRACK:s auto-detektering misslyckats (-18019903 — drabbade PostNord
// parcel connect skarpt 2026-07: paketet gick att spåra hos PostNord men
// 17TRACK vägrade registrera det, så leveransnotiserna uteblev).
//
// Undantag sedan 2026-12-02: PostNords former (postnordForm) registreras hos
// PostNord direkt, i första försöket. 17TRACK kan gissa fel utan att säga det:
// order #10313 godtogs hos en transportör som inte hade paketet, och då kom
// varken händelser till /sparning eller push.
//
// Konservativ efter design: hellre null (samma läge som idag — AliExpress-
// källan täcker /sparning ändå) än en fel-gissning som registrerar numret hos
// fel transportör. Mönstren utökas i takt med att vi ser riktiga nummer —
// lägg ALLTID en kommentar om varifrån mönstret kommer.
//
// Nyckelvärden ur 17TRACK:s officiella carrier-lista
// (https://res.17track.net/asset/carrier/info/apicarrier.all.json):
//   19241  PostNord Sweden      4011   PostNord Danmark
//   100005 GLS                  100189 GLS Spain (National)
//   100007 DPD (DE)             100043 InPost (PL)
//   100176 PPL CZ
// ---------------------------------------------------------------------------

export interface CarrierHint {
  /** 17TRACK:s numeriska carrier-nyckel (register-anropets `carrier`-fält). */
  key: number;
  /** Läsbart namn — endast för loggning, visas aldrig för kund. */
  name: string;
}

const POSTNORD_SE: CarrierHint = { key: 19241, name: "PostNord Sweden" };
const DPD: CarrierHint = { key: 100007, name: "DPD" };
const PPL_CZ: CarrierHint = { key: 100176, name: "PPL CZ" };
const GLS: CarrierHint = { key: 100005, name: "GLS" };
const UPS: CarrierHint = { key: 100002, name: "UPS" };

/**
 * Budet som står på sändningen i Wix (maskerat, lib/carrier-mask
 * maskCarrierOrUndefined) → 17TRACK-nyckel. Nycklarna står i 17TRACK:s
 * officiella lista (apicarrier.all.json, läst 2026-12-02). Bara bud med en
 * entydig nyckel: DHL har flera (DHL Paket 7041, DHL Express 100001, DHL
 * 101266), och de numren känner 17TRACK igen själv.
 *
 * ☠️ Varför (2026-12-02): ett GLS-paket med 11 siffror (VEVOR, order #10340)
 * registrerades som PPL CZ, för 17TRACK kände inte igen numret och
 * formgissningen nedan sa då PPL för alla 11 siffror (nu bara ^21). Det stod
 * GLS i Wix hela tiden. Budet i Wix väger därför tyngre än formen.
 */
const BUD_HINT: ReadonlyArray<[string, CarrierHint]> = [
  ["gls", GLS],
  ["ppl", PPL_CZ],
  ["dpd", DPD],
  ["ups", UPS],
  ["postnord", POSTNORD_SE],
];

/** 17TRACK-nyckeln för budet i Wix, eller null när budet saknas eller är tvetydigt. */
export function hintForBud(bud: string | null | undefined): CarrierHint | null {
  const namn = (bud || "").trim().toLowerCase();
  if (!namn) return null;
  return BUD_HINT.find(([b]) => b === namn)?.[1] ?? null;
}

/**
 * Registrerar numret direkt hos budets transportör, utan 17TRACK:s egen
 * gissning först. Bara när budet är bekräftat: /api/track anropar den när GLS
 * egen spårning hittade paketet med numret och mottagarens postnummer, men
 * 17TRACK hade det hos någon annan (order #10340 låg hos PPL). Redan
 * registrerat hos budet är tyst. Kastar aldrig.
 */
export async function registerHosBud(trackingNumber: string, bud: string): Promise<void> {
  const apiKey = process.env.TRACK17_API_KEY;
  const hint = hintForBud(bud);
  if (!apiKey || !trackingNumber || !hint) return;
  const code = await registerAttempt(trackingNumber, null, apiKey, hint.key);
  if (code === null) {
    console.log(`[track17] register ${trackingNumber}: registrerad hos ${hint.name} (${hint.key}), bekräftad av transportörens egen spårning`);
  } else if (code !== ERR_ALREADY_REGISTERED) {
    console.warn(`[track17] register ${trackingNumber}: ${hint.name} avvisade numret (kod ${code})`);
  }
}

/** Mönster → carrier. FÖRSTA träff vinner — specifika mönster först. */
const CARRIER_PATTERNS: Array<[RegExp, CarrierHint]> = [
  // UPU S10 adresserat till Sverige (t.ex. "RR123456789SE") → svensk
  // postoperatör = PostNord.
  [/^[A-Z]{2}\d{9}SE$/, POSTNORD_SE],
  // PostNord parcel connect: 14 siffror som börjar på 07 — verifierat mot en
  // riktig leverans (07084026870677, order #10012 juli 2026; både PostNords
  // egen sök och parcelsapp identifierade den som PostNord). Medvetet smalt
  // (^07, inte ^0) för att inte kollidera med DPD:s 14-siffriga format.
  [/^07\d{12}$/, POSTNORD_SE],
  // DPD: 14 siffror som börjar på 01 — verifierat mot två riktiga paket
  // (DPD Standardpaket, order #10051 september 2026). Smalt (^01) av samma
  // skäl som PostNord ovan. Används bara när 17TRACK inte själv känner igen numret.
  [/^01\d{12}$/, DPD],
  // DPD Polska: 14 siffror som börjar på 13. PostNord delar ut paketen i
  // Sverige med samma nummer, och PostNords egen spårning visar hela resan,
  // från DPD Polska fram till Sverige. Två riktiga paket från samma avsändare
  // 2026-10-27: 17TRACK kände inte igen numren, så de registrerades aldrig och
  // /sparning stod tom. Registreras som PostNord och inte som DPD (PL), eftersom
  // det är PostNords spårning som visar hela vägen (Leonard 2026-10-27).
  [/^13\d{12}$/, POSTNORD_SE],
  // VEVOR från Frankrike: 14 siffror som börjar på 10. PostNord delar ut
  // paketet i Sverige med samma nummer och har det i sin egen spårning
  // (föravisering 2026-11-28, order #10313; VEVOR kallade bolaget DPD).
  // 17TRACK gissade på en annan transportör och godtog numret där utan
  // händelser, så /sparning visade bara "Registrerat" (Leonard 2026-12-02).
  // Medvetet smalt, som de andra: ett riktigt paket, 14 siffror, ^10.
  [/^10\d{12}$/, POSTNORD_SE],
  // GLS: 11 siffror som börjar på 90. Alla sex GLS-nummer bland butikens 362
  // spårningsnummer 2026-12-02 har formen, med GLS i Wix (order #10021,
  // #10071, #10072, #10236, #10305, #10340). 17TRACK kände inte igen #10340,
  // och då registrerades det som PPL med det breda mönstret som stod här förut.
  [/^90\d{9}$/, GLS],
  // PPL (tjeckiska Professional Parcel Logistic, DHL-gruppen): 11 siffror som
  // börjar på 21. Ett riktigt VEVOR-paket 2026-11-07: PPL:s egen spårning
  // hittade numret, men 17TRACK vägrade registrera det utan carrier
  // (-18019903), så ingen push fyrade. ☠️ Förut gällde alla 11 siffror, men av
  // butikens 14 elvasiffriga nummer 2026-12-02 var bara två PPL (båda ^21,
  // #10181 och #10234); sex var GLS (^90, ovan) och sex AliExpress (^31, som
  // AliExpress-källan täcker). Budet i Wix (hintForBud) går dessutom före
  // formen, så formen gäller bara när budet saknas: när en kund frågar
  // /sparning och 17TRACK inte har några händelser.
  [/^21\d{9}$/, PPL_CZ],
];

/**
 * Format-gissad 17TRACK-carrier för ett spårningsnummer, eller null när inget
 * mönster matchar med hög säkerhet.
 */
export function detect17TrackCarrier(trackingNumber: string): CarrierHint | null {
  const tn = (trackingNumber || "").trim().toUpperCase();
  if (!tn) return null;
  for (const [re, hint] of CARRIER_PATTERNS) {
    if (re.test(tn)) return hint;
  }
  return null;
}

/** 17TRACK:s nyckel för PostNord Sweden (gettrackinfo med `carrier`). */
export const POSTNORD_SE_NYCKEL = POSTNORD_SE.key;

/**
 * Numret har en form som PostNord delar ut i Sverige med samma nummer: UPU S10
 * utfärdat i Sverige, parcel connect (07), DPD Polska (13) och VEVOR från
 * Frankrike (10). Samma former som POSTNORD_NUMMER i lib/carrier-mask.ts.
 */
export function postnordForm(trackingNumber: string): boolean {
  return detect17TrackCarrier(trackingNumber)?.key === POSTNORD_SE.key;
}

/**
 * Verifierar 17TRACK:s push-signatur. Enligt 17TRACK-doc är `sign`-headern
 * SHA256(`<raw body>/<api_key>`) i hex. Timing-säker jämförelse.
 *
 * VIKTIGT: rawBody måste vara EXAKT den råa request-bodyn (inte re-serialiserad
 * JSON) — minsta whitespace-skillnad gör att signaturen inte stämmer.
 */
export function verify17TrackSign(rawBody: string, providedSign: string | null | undefined): boolean {
  const apiKey = process.env.TRACK17_API_KEY;
  if (!apiKey || !providedSign) return false;
  const expected = createHash("sha256").update(`${rawBody}/${apiKey}`).digest("hex");
  try {
    const a = Buffer.from(expected);
    const b = Buffer.from(providedSign);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Ett register-försök. Returnerar rejected-felkoden (eller null vid accept/
 *  nätverksfel — nätverksfel ska INTE trigga hint-retry, bara oidentifierad
 *  carrier ska). Kastar aldrig. */
async function registerAttempt(
  trackingNumber: string,
  orderId: string | null | undefined,
  apiKey: string,
  carrierKey?: number,
): Promise<number | null> {
  try {
    const res = await fetch(REGISTER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "17token": apiKey },
      body: JSON.stringify([
        {
          number: trackingNumber,
          // 17TRACK:s numeriska carrier-nyckel — utelämnad = auto-detektering.
          carrier: carrierKey,
          lang: "sv",
          translation_mode: "UseThirdPartyServices",
          destination_country: "SE",
          order_no: orderId || undefined,
        },
      ]),
      cache: "no-store",
      // Tidsgräns: registreringen körs i Wix-webhookens request-väg. Ett hängande
      // 17TRACK får ALDRIG fördröja webhook-svaret (→ Wix-timeout/retry). Samma
      // 3s-konvention som lib/meta-capi.ts och lib/expo-push.ts. AbortError
      // fångas av catch nedan → best-effort, kastar aldrig.
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      console.warn(`[track17] register ${trackingNumber}: HTTP ${res.status}`);
      return null;
    }
    const json = (await res.json().catch(() => null)) as
      | { data?: { accepted?: Array<{ carrier?: number }>; rejected?: Array<{ error?: { code?: number } }> } }
      | null;
    // 17TRACK "rättar" en transportör som den tror är fel och godtar numret
    // hos sin egen i stället (dokumentationen: "the system will correct it and
    // returned the right one"). Det syns bara här, så det loggas.
    const vald = json?.data?.accepted?.[0]?.carrier;
    if (carrierKey && typeof vald === "number" && vald !== carrierKey) {
      console.warn(`[track17] register ${trackingNumber}: bad om transportör ${carrierKey}, 17TRACK valde ${vald}`);
    }
    return json?.data?.rejected?.[0]?.error?.code ?? null;
  } catch (err) {
    console.warn(`[track17] register ${trackingNumber} fel:`, err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Registrerar ett spårnummer hos 17TRACK med svenska översättningar och
 * Sverige som destination (speglar Velo:s registerTracking). Fire-and-forget:
 * fel loggas men kastas aldrig — en misslyckad registrering manifesterar sig
 * som "ingen push" och fångas av /api/track:s on-demand-registrering.
 *
 * Idempotent på 17TRACK-sidan: redan registrerat (-18019901) är inget fel.
 *
 * Carrier-hint-retry: kan 17TRACK inte auto-detektera transportören
 * (-18019903 — skarpt fall: PostNord parcel connect) görs ETT nytt försök med
 * en format-gissad carrier (lib/carrier-detect). Utan lyckad registrering
 * fyrar aldrig push-webhooken → inga "ute för leverans"/"levererat"-mejl.
 *
 * PostNords former (postnordForm) registreras hos PostNord i första försöket,
 * inte efter 17TRACK:s gissning: gissningen kan godtas hos en transportör som
 * inte har paketet, utan felkod (order #10313, 2026-12-02). Finns numret redan
 * hos en annan transportör blir PostNord en registrering till, eftersom
 * 17TRACK nycklar på nummer och transportör (lib/track17-registreringar), och
 * /api/track läser raden som har händelserna. Avvisar 17TRACK PostNord provas
 * den vanliga vägen, som förut.
 *
 * `bud` är budet som står på sändningen i Wix (maskerat, t.ex. "GLS"). Känner
 * 17TRACK inte igen numret går budet före formgissningen (hintForBud), så att
 * ett GLS-paket med 11 siffror inte registreras som PPL (order #10340).
 */
export async function registerWith17Track(
  trackingNumber: string,
  orderId?: string | null,
  bud?: string | null,
): Promise<void> {
  const apiKey = process.env.TRACK17_API_KEY;
  if (!apiKey || !trackingNumber) return;

  const postnord = postnordForm(trackingNumber);
  if (postnord) {
    const pnCode = await registerAttempt(trackingNumber, orderId, apiKey, POSTNORD_SE.key);
    if (pnCode === null || pnCode === ERR_ALREADY_REGISTERED) return;
    console.warn(`[track17] register ${trackingNumber}: PostNord avvisade numret (kod ${pnCode}), provar 17TRACK:s egen gissning`);
  }

  const code = await registerAttempt(trackingNumber, orderId, apiKey);
  if (code === null || code === ERR_ALREADY_REGISTERED) return;

  if (code === ERR_CARRIER_UNDETECTED) {
    const franBud = hintForBud(bud);
    const hint = franBud ?? detect17TrackCarrier(trackingNumber);
    if (!hint) {
      console.warn(`[track17] register ${trackingNumber}: carrier odetekterad, inget format-mönster matchar — ingen push för detta paket`);
      return;
    }
    if (postnord && hint.key === POSTNORD_SE.key) {
      // Hinten är PostNord, och PostNord avvisade numret nyss.
      console.warn(`[track17] register ${trackingNumber}: carrier odetekterad och PostNord avvisad — ingen push för detta paket`);
      return;
    }
    const retryCode = await registerAttempt(trackingNumber, orderId, apiKey, hint.key);
    if (retryCode === null || retryCode === ERR_ALREADY_REGISTERED) {
      const kalla = franBud ? "budet i Wix" : "numrets form";
      console.log(`[track17] register ${trackingNumber}: registrerad med carrier-hint ${hint.name} (${hint.key}) ur ${kalla}`);
    } else {
      console.warn(`[track17] register ${trackingNumber}: hint ${hint.name} avvisades också (kod ${retryCode})`);
    }
    return;
  }

  console.warn(`[track17] register ${trackingNumber} rejected: kod ${code}`);
}
