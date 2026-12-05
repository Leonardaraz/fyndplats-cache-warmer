// lib/ae-track.ts
//
// AliExpress-spårningskällans presentation: svensk översättning av deras
// händelsetexter + status-härledning ur händelserna. Bruten ur /api/track till
// ren modul (inga next-importer) → enhetstestbar, samma mönster som
// lib/track-i18n (17TRACK-flödets motsvarighet).
//
// Matchning: FÖRSTA träff vinner → specifika fraser före generiska.
//
// Beroendefri (inga relativa importer) — node:s test-runner med strip-types
// kräver annars explicita .ts-ändelser, vilket bryter repo-konventionen.

// Ursprungs-ord i fri text (event-beskrivning/plats) som röjer dropship-
// ursprunget. Delas av 17TRACK-flödet OCH AliExpress-källan i /api/track
// (paritet med Velo:s LEAKY_PATTERN) — EN definition så kanalerna aldrig
// divergerar i vad som skrubbas.
export const LEAKY_PATTERN =
  /\b(china|chinese|kina|hong\s?kong|cainiao|aliexpress|shenzhen|guangzhou|shanghai|beijing|shantou|shatian|yiwu|4px|yanwen)\b/i;

// ☠️ En text där "delivered" säger att det INTE har skett, eller att det ska
// ske ("could not be delivered", "to be delivered at a new delivery date").
// Här är felet dyrare än i 17TRACK-flödet: deriveAeStatus gjorde Delivered av
// varje "delivered", och /api/cron/ae-delivery-poll mejlar kunden att paketet
// är framme när statusen blir Delivered. Tvilling till INTE_LEVERERAT i
// lib/track-i18n.ts (den här modulen får inte importera därifrån), och ett
// test fäller om de två glider isär.
export const INTE_LEVERERAT =
  /\bundelivered\b|(?:\b(?:not|never|cannot)\b|n['’]t\b)[^.;]*\bdelivered\b|\b(?:be|being)\s+delivered\b/i;

// ☠️ Ombudet (2026-12-03). "Delivered to parcel locker" och liknande gjorde
// deriveAeStatus till Delivered, och pollen mejlade "levererat" om ett paket
// som låg hos ett ombud. Tvillingar till mönstren och ombudsLage i
// lib/delivery-status.ts (den här modulen får inte importera därifrån), och
// lib/ae-track.test.ts fäller om de glider isär. OBS: AliExpress text för
// GLS-paket till DSV:s ombud är bara "Package delivered.", så för dem frågar
// pollen GLS i stället (lib/gls-source fetchGlsStatus).
export const OMBUD_HAMTAT =
  /\b(?:picked up|collected)\b[^.]*\bfrom\b[^.]*\b(?:parcel ?shop|pick[- ]?up point|service ?point|access point|parcel ?locker|ooh[- ]?point|out[- ]of[- ]home)|\b(?:picked up|collected) by (?:the )?(?:consignee|recipient|receiver|customer)\b|\b(?:consignee|recipient|receiver|customer) (?:has )?(?:picked up|collected)\b|\butlämnad till mottagaren\b|\bhar hämtats (?:ut )?(?:hos|på|från|vid) (?:ombudet|utlämningsstället|servicestället)\b|\bpick ?up from (?:the |a )?(?:dpd[- ]?)?parcel ?shop by (?:the )?(?:consignee|recipient|receiver|customer)\b/i;

export const OMBUD_VANTAR =
  /\b(?:delivered|handed over)\b[^.]*\b(?:at|to)\b[^.]*\b(?:parcel ?shop|pick[- ]?up point|service ?point|access point|parcel ?locker|ooh[- ]?point|out[- ]of[- ]home)|\b(?:reached|arrived (?:at|in)|is (?:now )?at|waiting at)\b[^.]*\b(?:parcel ?shop|pick[- ]?up point|service ?point|access point|parcel ?locker|ooh[- ]?point|out[- ]of[- ]home)|\bavailable for (?:pick[- ]?up|collection)\b|\bready (?:for|to be) (?:pick[- ]?up|picked up|collection|collected)\b|\bawaiting (?:your |the )?(?:customer'?s? )?(?:collection|pick[- ]?up)\b|\b(?:finns|ligger) (?:att hämta|för upphämtning|hos ombudet|på utlämningsstället)\b|\bkan hämtas\b|\b(?:anlänt|ankommit|kommit) till (?:ditt |ett )?(?:ombud(?:et)?|utlämningsställe(?:t)?|serviceställe(?:t)?)\b|(?<!\b(?:inte|ej|aldrig) )\blevererats till (?:ett |ditt |valt |närmaste )?(?:paketombud(?:et)?|ombud(?:et)?|utlämningsställe(?:t)?|serviceställe(?:t)?)\b|\bdelivery to (?:the |a )?(?:dpd[- ]?)?(?:pick[- ]?up )?parcel ?shop\b(?![^.]*\b(?:not|failed|unsuccessful|impossible|planned|scheduled|expected|requested|refused|rejected|cancell?ed)\b)/i;

export const OMBUD_AVSANDARE = /\b(?:sender|shipper|avsändaren?)\b/i;

export const OMBUD_AV_BUDET = /\bby (?:the )?(?:courier|carrier|driver|gls|dhl|ups|dsv|schenker|postnord|dpd|bring|budbee|instabox|fedex|tnt)\b/i;

export const OMBUD_BRUS = /\b(?:notif(?:y|ied|ication)|notice|reminder|e-?mail|sms)\b|shipping update|transport(?:ation)? update/i;

/** Samma regel som ombudsLage i lib/delivery-status.ts. */
export function ombudsLage(texterNyastForst: ReadonlyArray<string | null | undefined>): "vantar" | "hamtat" | null {
  for (const t of texterNyastForst) {
    const s = (t ?? "").trim();
    if (!s) continue;
    if (OMBUD_HAMTAT.test(s) && !OMBUD_AV_BUDET.test(s) && !OMBUD_AVSANDARE.test(s)) return "hamtat";
    if (OMBUD_VANTAR.test(s) && !OMBUD_AVSANDARE.test(s) && !INTE_LEVERERAT.test(s)) return "vantar";
    if (OMBUD_BRUS.test(s)) continue;
    return null;
  }
  return null;
}

// GLS skriver "The parcel is expected to be delivered during the day." när
// paketet är ute för leverans. Delas av översättningen och statusen.
const UTE_FOR_LEVERANS =
  /out for delivery|delivery in progress|expected to be delivered (today|during the day)|will be delivered today/i;

/** Ett levererat-mönster som inte slår till när texten är INTE_LEVERERAT. */
function levererat(re: RegExp): RegExp {
  return new RegExp(`^(?![\\s\\S]*(?:${INTE_LEVERERAT.source}))[\\s\\S]*(?:${re.source})`, "i");
}

/** Mönstret, men inte när texten också matchar något av undantagen. */
function utan(re: RegExp, ...undantag: RegExp[]): RegExp {
  const sparr = undantag.map((u) => `(?![\\s\\S]*(?:${u.source}))`).join("");
  return new RegExp(`^${sparr}[\\s\\S]*(?:${re.source})`, "i");
}

/** Kunden har hämtat paketet: samma undantag som ombudsLage (budet eller avsändaren hämtar). */
const KUNDEN_HAMTADE = utan(OMBUD_HAMTAT, OMBUD_AV_BUDET, OMBUD_AVSANDARE);
/** Paketet ligger hos ombudet: inte avsändarens inlämning, och inte en leverans dit som inte skett. */
const HOS_OMBUDET = utan(OMBUD_VANTAR, OMBUD_AVSANDARE, INTE_LEVERERAT);

export const AE_PHRASE_SV: Array<[RegExp, string]> = [
  // — Lagerhantering hos avsändaren —
  // ☠️ MÅSTE ligga FÖRST. Alla fyra stegen sker innan transportören rör
  // paketet, och "picked and ready for packing" innehåller ordet "picked" —
  // hamnar regeln efter upphämtningsmönstren riskerar den att läsas som en
  // upphämtningsskanning, alltså ett SENARE skede än sanningen. Att kunden
  // tror att paketet är på väg medan det ligger kvar på lagret är värre än
  // engelska.
  //
  // Uppmätt på spårningsnummer 13289200665172 (2026-09-02): alla fyra kom
  // oöversatta ur /api/track och stod på engelska i kundens spårningshistorik.
  // Samma hål lagades i PHRASE_SV (17TRACK-flödet) 2026-08-31, men den här
  // kartan är EN EGEN och fick aldrig reglerna — AliExpress-källan var då
  // ännu inte kopplad till /sparning. Texterna nedan är ordagrant desamma som
  // i PHRASE_SV, så samma händelse aldrig får två olika lydelser beroende på
  // vilken källa som råkade svara.
  [/being packed|order is (being )?pack|packing (has )?start/i,
    "Din order packas."],
  [/picked and ready for pack|picked[^.]*for packing/i,
    "Varan är plockad och klar för packning."],
  [/ready to be shipped|ready for (dispatch|shipment|shipping)|prepared for (dispatch|shipment)/i,
    "Paketet är färdigpackat och väntar på transportören."],
  // Fångar även "left THE warehouse", som förut föll på regeln nedan och gav
  // "Säljaren har skickat ditt paket". Ordagrant är det lagret som lämnats,
  // inte säljaren som skickat — och 17TRACK-flödet säger redan så här.
  [/left (the )?warehouse|departed[^.]*warehouse|dispatched from[^.]*warehouse|shipped (out )?from[^.]*warehouse/i,
    "Paketet har lämnat avsändarens lager."],
  // — Ombudet — FÖRE avsändningen och sista milen, som i lib/track-i18n.ts:
  // "handed over to the ParcelShop" innehåller "handed over to", och "collected
  // by the recipient at the pick-up point" innehåller "at the pick-up point".
  // Låg de efter fick /sparning en text som motsade statusen (granskningen
  // 2026-12-03). Hämtat före "hos ombudet", för båda nämner ombudet.
  [KUNDEN_HAMTADE, "Paketet är hämtat hos ombudet"],
  [HOS_OMBUDET, "Paketet finns för upphämtning hos ditt ombud"],
  // — Förberedelse / avsändning —
  [/(order|package) information received|awaiting shipment/i, "Fraktsedel skapad – paketet förbereds"],
  [/order shipped|seller has shipped/i, "Säljaren har skickat ditt paket"],
  [/collected by carrier|picked up by (the )?carrier/i, "Paketet har hämtats upp av transportören"],
  [/handed over to|handover to (the )?carrier/i, "Paketet har lämnats över till transportören"],
  // — Terminal / sortering (specifika före generisk transit) —
  [/arrived at[^.]*(sorting|sort cent|facility|hub|terminal|depot)/i, "Paketet har anlänt till en sorteringsterminal"],
  [/(left|departed from)[^.]*(sorting|sort cent|facility|hub|terminal|depot)/i, "Paketet har lämnat sorteringsterminalen"],
  [/arrived (at|in) (the )?destination country|arrived in destination/i, "Paketet har anlänt till Sverige"],
  [/customs clearance (complete|finished)|released (from|by) customs|cleared customs/i, "Paketet har klarerats i tullen"],
  [/customs/i, "Paketet hanteras i tullen"],
  // — Sista milen (misslyckat försök FÖRE "ute för leverans"/"levererat") —
  [/delivery (attempt )?(failed|unsuccessful)|unable to deliver|no.?one (was )?(home|available)/i,
    "Leveransförsök misslyckades – ny leverans planeras"],
  // "Package arrived at pick-up point" (DHL, uppmätt 2026-10-08) stod annars
  // kvar på engelska: bindestrecket föll utanför både "pick ?up" och "pickup".
  [/available for pick[- ]?up|ready for pick[- ]?up|awaiting (your )?collection|at (the )?(pick[- ]?up|service) point/i,
    "Paketet finns för upphämtning hos ditt ombud"],
  [UTE_FOR_LEVERANS, "Paketet är ute för leverans"],
  [levererat(/delivered|delivery (completed|successful)/), "Paketet är levererat"],
  [/returned to (seller|sender)|being returned/i, "Paketet returneras till avsändaren"],
  // — Generisk transit (sist så den inte slukar specifika fraser) —
  [/international transit/i, "Paketet är i internationell transit"],
  [/shipment on the way|is in transit|in transit/i, "Paketet är på väg"],
  [/shipping update|transport(ation)? update/i, "Transportuppdatering"],
  [/package is being prepared|being prepared/i, "Paketet förbereds"],
];

/** Översätter en AliExpress-händelsetext till svenska. Okänd text passerar
 *  LEAKY_PATTERN-skrubben och visas som den är (oftast vettig engelska). */
export function translateAeDescription(raw: string): string {
  for (const [re, sv] of AE_PHRASE_SV) if (re.test(raw)) return sv;
  return raw.replace(LEAKY_PATTERN, "").replace(/\s{2,}/g, " ").trim();
}

export type AeStatus = "Delivered" | "OutForDelivery" | "AvailableForPickup" | "InTransit";

/**
 * Härleder övergripande status ur AliExpress RÅA händelsetexter (nyast först).
 * Utan detta visade /sparning "På väg" även för levererade paket när
 * AliExpress var källan (17TRACK-flödet har en riktig status-enum, AliExpress
 * har bara texterna).
 *
 *   - "delivered" NÅGONSTANS → Delivered (terminal — senare "shipping update"-
 *     rader ska inte kunna nedgradera). Utom när texten säger att det inte
 *     har skett eller ska ske (INTE_LEVERERAT).
 *   - Annars styr NYASTE raden: ute för leverans / hos ombud.
 *   - Allt annat → InTransit.
 */
export function deriveAeStatus(rawDescriptionsNewestFirst: string[]): AeStatus {
  const DELIVERED = /\bdelivered\b|delivery (completed|successful)/i;
  const FAILED = /delivery (attempt )?(failed|unsuccessful)|unable to deliver/i;
  // Ombudet först: den senaste raden som säger något avgör om paketet ligger
  // hos ett ombud eller är hämtat där. "Delivered to parcel locker" är inte
  // levererat, och räknas inte som det i slingan nedan heller.
  const ombud = ombudsLage(rawDescriptionsNewestFirst);
  if (ombud === "vantar") return "AvailableForPickup";
  if (ombud === "hamtat") return "Delivered";
  for (const d of rawDescriptionsNewestFirst) {
    if (DELIVERED.test(d) && !FAILED.test(d) && !INTE_LEVERERAT.test(d) && !OMBUD_VANTAR.test(d)) return "Delivered";
  }
  const newest = rawDescriptionsNewestFirst[0] ?? "";
  if (UTE_FOR_LEVERANS.test(newest) && !FAILED.test(newest)) return "OutForDelivery";
  // Samma fraser som översättningen ovan, så att "Package arrived at pick-up
  // point" ger både rätt text och rätt steg.
  if (/available for pick[- ]?up|ready for pick[- ]?up|awaiting (your )?collection|at (the )?(pick[- ]?up|service) point/i.test(newest)) return "AvailableForPickup";
  return "InTransit";
}
