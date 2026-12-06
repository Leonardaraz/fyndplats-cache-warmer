// lib/delivery-status.ts
//
// Vilka spårningslägen som får bli ett kundmejl — EN definition för båda
// källorna:
//   - 17TRACK-push        (app/api/track17-webhook)  status-enum från 17TRACK
//   - AliExpress-pollen   (app/api/cron/ae-delivery-poll)  härledd ur AE:s texter
//
// Statusorden råkar vara desamma ("Delivered", "OutForDelivery") i 17TRACK:s
// enum och i lib/ae-track:s härledning, så samma beslut duger åt båda. Att
// hålla det på ETT ställe är poängen: hade pollen fått en egen kopia hade de
// två kanalerna förr eller senare mejlat på olika status.
//
// ☠️ OMBUDET (audit 2026-12-03, 102 paket skickade 20/11–3/12). Ett paket som
// lämnas hos ett ombud heter "Delivered" hos 17TRACK och "delivered at the
// ParcelShop" hos AliExpress. GLS-paket som DSV lämnade hos ett ombud fick
// "Ditt paket har levererats!", med en fråga om omdöme, medan paketet låg kvar
// där (10279 och 10290 låg kvar dagen efter). Inget av 19 paket hos ett ombud
// fick "kan hämtas". Beslutet läser därför transportörens senaste händelse
// (ombudsLage): ligger paketet hos ett ombud blir det "kan hämtas", och
// levererat först när kunden har hämtat det.
//
// Kanalerna och hämtkoden:
//   - PUSH/POLL → levererat, ute för leverans, kan hämtas UTAN kod och
//                 leveransen misslyckades. Avin utan kod har en egen
//                 dedup-nyckel (AVI_UTAN_KOD), så att en avi MED kod från
//                 avikön kan gå efteråt som komplettering.
//   - AVIKÖN    → kan hämtas MED kod, ur transportörens mejl i info@
//                 (app/api/cron/avier, nyckeln "available_for_pickup").
//   - SMS-vägen (app/api/sms-inbound) finns i koden men används inte
//                 (Leonard 2026-12-01). Förr ägde den "kan hämtas", och push
//                 och poll skickade därför ingenting när paketet låg hos ett
//                 ombud.
//
// Beroendefri (bara typer) — node:s test-runner med strip-types kräver annars
// explicita .ts-ändelser, vilket bryter repo-konventionen.

/** Leveransmejlen som push och poll får skicka. Speglad här i stället för
 *  importerad så modulen förblir beroendefri; ett test låser att värdena finns
 *  i mallens union (emails/delivery-notification). */
export type NotisStatus = "delivered" | "out_for_delivery" | "available_for_pickup" | "delivery_failed" | "pickup_reminder";

/**
 * Dedup-nyckelns status för avin utan kod. Avikön och SMS-vägen spärrar på
 * "available_for_pickup" (avin MED kod). Hade push och poll tagit samma nyckel
 * hade en senare avi med kod blivit "redan skickad", och kunden hade aldrig
 * fått koden från oss.
 */
export const AVI_UTAN_KOD = "pickup_utan_kod";

/** Dedup-nyckelns status för påminnelsen om ett paket som väntar hos ombudet. */
export const PAMINNELSE = "pickup_paminnelse";

/** Statusen som mejlets dedup-anspråk görs på. */
export function dedupStatus(status: NotisStatus): string {
  if (status === "available_for_pickup") return AVI_UTAN_KOD;
  if (status === "pickup_reminder") return PAMINNELSE;
  return status;
}

// ---------------------------------------------------------------------------
// Ombudet i transportörens texter. Tvilling i lib/ae-track.ts (den modulen får
// inte importera härifrån), och lib/ae-track.test.ts fäller om de glider isär.
// ---------------------------------------------------------------------------

/**
 * Kunden har hämtat paketet hos ombudet. Prövas FÖRE OMBUD_VANTAR, för
 * texterna nämner ofta ombudet ("picked up from the ParcelShop"). Bara
 * mottagarens hämtning räknas: "from" ombudet, eller mottagaren som den som
 * hämtar. GLS upphämtning hos avsändarens ombud ("picked up at the ParcelShop
 * by GLS") är början av resan.
 */
export const OMBUD_HAMTAT =
  /\b(?:picked up|collected)\b[^.]*\bfrom\b[^.]*\b(?:parcel ?shop|pick[- ]?up point|service ?point|access point|parcel ?locker|ooh[- ]?point|out[- ]of[- ]home)|\b(?:picked up|collected) by (?:the )?(?:consignee|recipient|receiver|customer)\b|\b(?:consignee|recipient|receiver|customer) (?:has )?(?:picked up|collected)\b|\butlämnad till mottagaren\b|\bhar hämtats (?:ut )?(?:hos|på|från|vid) (?:ombudet|utlämningsstället|servicestället)\b|\bpick ?up from (?:the |a )?(?:dpd[- ]?)?parcel ?shop by (?:the )?(?:consignee|recipient|receiver|customer)\b/i;

/**
 * Paketet ligger hos ett ombud och väntar på kunden. GLS skriver "delivered
 * at the ParcelShop" om DSV:s ombud och har statustexten "Delivered to OOH
 * Point" (out of home), UPS "Delivered to UPS Access Point™ location and
 * awaiting customer pickup", DHL och PostNord "service point".
 */
export const OMBUD_VANTAR =
  /\b(?:delivered|handed over)\b[^.]*\b(?:at|to)\b[^.]*\b(?:parcel ?shop|pick[- ]?up point|service ?point|access point|parcel ?locker|ooh[- ]?point|out[- ]of[- ]home)|\b(?:reached|arrived (?:at|in)|is (?:now )?at|waiting at)\b[^.]*\b(?:parcel ?shop|pick[- ]?up point|service ?point|access point|parcel ?locker|ooh[- ]?point|out[- ]of[- ]home)|\bavailable for (?:pick[- ]?up|collection)\b|\bready (?:for|to be) (?:pick[- ]?up|picked up|collection|collected)\b|\bawaiting (?:your |the )?(?:customer'?s? )?(?:collection|pick[- ]?up)\b|\b(?:finns|ligger) (?:att hämta|för upphämtning|hos ombudet|på utlämningsstället)\b|\bkan hämtas\b|\b(?:anlänt|ankommit|kommit) till (?:ditt |ett )?(?:ombud(?:et)?|utlämningsställe(?:t)?|serviceställe(?:t)?)\b|(?<!\b(?:inte|ej|aldrig) )\blevererats till (?:ett |ditt |valt |närmaste )?(?:paketombud(?:et)?|ombud(?:et)?|utlämningsställe(?:t)?|serviceställe(?:t)?)\b|\bdelivery to (?:the |a )?(?:dpd[- ]?)?(?:pick[- ]?up )?parcel ?shop\b(?![^.]*\b(?:not|failed|unsuccessful|impossible|planned|scheduled|expected|requested|refused|rejected|cancell?ed)\b)/i;

/** Avsändarens inlämning hos ett ombud, i början av resan. */
export const OMBUD_AVSANDARE = /\b(?:sender|shipper|avsändaren?)\b/i;

/**
 * Budet som hämtar paketet hos ett ombud i början av resan: "picked up from the
 * ParcelShop by GLS", "picked up from service point by courier". Det är inte
 * kundens hämtning, och var levererat på dag ett (granskningen 2026-12-03).
 */
export const OMBUD_AV_BUDET = /\bby (?:the )?(?:courier|carrier|driver|gls|dhl|ups|dsv|schenker|postnord|dpd|bring|budbee|instabox|fedex|tnt)\b/i;

/**
 * "delivered" som inte har skett eller ska ske: "could not be delivered to the
 * ParcelShop", "is expected to be delivered to the ParcelShop", "requested the
 * package be delivered to a UPS Access Point". Då ligger paketet inte hos
 * ombudet, och ett misslyckat försök blev annars "kan hämtas" (granskningen
 * 2026-12-03). Tvilling till INTE_LEVERERAT i lib/track-i18n.ts och
 * lib/ae-track.ts; proven fäller om de glider isär.
 */
export const INTE_LEVERERAT =
  /\bundelivered\b|(?:\b(?:not|never|cannot)\b|n['’]t\b)[^.;]*\bdelivered\b|\b(?:be|being)\s+delivered\b/i;

/** Rader som inte säger var paketet är: ett meddelande till kunden, eller en tom uppdatering. */
export const OMBUD_BRUS = /\b(?:notif(?:y|ied|ication)|notice|reminder|e-?mail|sms)\b|shipping update|transport(?:ation)? update/i;

export type OmbudsLage = "vantar" | "hamtat" | null;

/**
 * Var paketet är enligt den senaste raden som säger något om det: hos ett
 * ombud ("vantar"), hämtat där ("hamtat"), eller ingetdera (null). Ett
 * meddelande till kunden eller en tom uppdatering ovanpå hoppas över, för de
 * säger inte att paketet har flyttat.
 *
 * Hämtat räknas inte när budet eller avsändaren är den som hämtar (början av
 * resan), och "hos ombudet" inte när leveransen dit inte har skett eller bara
 * ska ske. Raden säger då ingenting om ombudet, och statusen avgör.
 */
export function ombudsLage(texterNyastForst: ReadonlyArray<string | null | undefined>): OmbudsLage {
  return ombudsRad(texterNyastForst).lage;
}

/**
 * Samma regel som ombudsLage, med raden som avgjorde: den första raden som
 * säger något om var paketet är, eller null när ingen rad gör det. Loggen
 * visar raden, så att ett stoppat "kan hämtas" går att följa i efterhand
 * (förslag 5, 2026-12-05).
 */
export function ombudsRad(texterNyastForst: ReadonlyArray<string | null | undefined>): { lage: OmbudsLage; rad: string | null } {
  for (const t of texterNyastForst) {
    const s = (t ?? "").trim();
    if (!s) continue;
    if (OMBUD_HAMTAT.test(s) && !OMBUD_AV_BUDET.test(s) && !OMBUD_AVSANDARE.test(s)) return { lage: "hamtat", rad: s };
    if (OMBUD_VANTAR.test(s) && !OMBUD_AVSANDARE.test(s) && !INTE_LEVERERAT.test(s)) return { lage: "vantar", rad: s };
    if (OMBUD_BRUS.test(s)) continue;
    return { lage: null, rad: s };
  }
  return { lage: null, rad: null };
}

/** En händelse som 17TRACK skickar den: text och tid. */
export type SparHandelse = { description?: string | null; time_utc?: string | null; time_iso?: string | null };

/** Händelsens tid i ms, eller NaN när den saknas eller inte går att läsa. */
export function handelseTid(e: SparHandelse | null | undefined): number {
  return Date.parse(e?.time_utc ?? e?.time_iso ?? "");
}

/** Ett led i 17TRACK:s spårning (track_info.tracking.providers[]). */
export type SparLed = { events?: ReadonlyArray<SparHandelse> | null } | null | undefined;

/**
 * ☠️ Bara SISTA LEDETS händelser, nyast först (10327, 2026-12-04).
 *
 * 17TRACK listar transportörerna "in ascending order, with 0 being the second
 * carrier, 1 being the first", och för ett postpaket är providers[0] "the
 * destination carrier" (API-dokumentationen v2.2, läst 2026-12-05). 10327 gick
 * med DHL till PostNord. DHL skrev "The shipment is ready for collection from
 * a pick-up location." medan PostNord höll paketet på terminalen för en bokad
 * hemleverans, och kunden fick "kan hämtas". Var paketet ligger vet bara den
 * som delar ut det. 17TRACK:s latest_event kan komma från ett tidigare led och
 * används därför bara när det inte finns något annat led att hämta den ur.
 * Webhooken, pollen och /api/track läser samma händelser, så att mejlet och
 * /sparning säger samma sak.
 */
export function sistaLedetsHandelser(senaste: SparHandelse | null | undefined, led: ReadonlyArray<SparLed> | null | undefined): SparHandelse[] {
  const alla = led ?? [];
  const egna = alla[0]?.events ?? [];
  const valda = egna.length > 0 ? [...egna] : alla.length <= 1 && senaste ? [senaste] : [];
  const tid = (e: SparHandelse) => handelseTid(e) || 0;
  return valda.sort((a, b) => tid(b) - tid(a));
}

/** Händelsernas texter i samma ordning, utan tomma. */
export function texterAv(handelser: ReadonlyArray<SparHandelse>): string[] {
  return handelser.map((e) => e.description).filter((t): t is string => typeof t === "string" && t.trim() !== "");
}

/** Den nyaste tiden som går att läsa (ms), eller null. */
export function nyastTid(tider: ReadonlyArray<string | number | null | undefined>): number | null {
  let nyast = Number.NEGATIVE_INFINITY;
  for (const t of tider) {
    const ms = typeof t === "number" ? t : t ? Date.parse(t) : Number.NaN;
    if (Number.isFinite(ms) && ms > nyast) nyast = ms;
  }
  return Number.isFinite(nyast) ? nyast : null;
}

// Skapas första gången de behövs, som i lib/avi-ko.ts: modulen läses av alla
// leveransvägar, och inget i den får fälla dem när den laddas.
let svenskKalender: Intl.DateTimeFormat | undefined;
let svenskKlocka: Intl.DateTimeFormat | undefined;

/**
 * Kalenderdagen i Sverige ("2026-12-05") för en tidpunkt i ms. Samma som
 * svenskDag i lib/avi-ko.ts (ingen av modulerna får importera den andra), och
 * lib/delivery-status.test.ts fäller om de skiljer sig.
 */
export function svenskDag(ms: number): string {
  svenskKalender ??= new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit" });
  const del = Object.fromEntries(svenskKalender.formatToParts(ms).map((p) => [p.type, p.value]));
  return `${del.year}-${del.month}-${del.day}`;
}

/** Timmen i Sverige (0–23) för en tidpunkt i ms. */
export function svenskTimme(ms: number): number {
  svenskKlocka ??= new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Stockholm", hour: "2-digit", hourCycle: "h23" });
  return Number(svenskKlocka.formatToParts(ms).find((d) => d.type === "hour")?.value ?? Number.NaN);
}

/**
 * Bud vars sista bit körs av någon som själv skickar sms, och ofta till ett
 * ombud: GLS lämnar alla paket i Sverige till DSV (audit 2026-10-15 och
 * 2026-12-03). "Ute för leverans" säger där inte om bilen kör hem till kunden
 * eller till ombudet, och ombudet syns först när paketet ligger där. Tre
 * kunder fick därför "på väg till dig idag" om paket på väg till ett ombud.
 * DSV skickar själv sms om dag och ombud, så inget mejl hellre än fel mejl.
 */
export const SISTA_BITEN_MED_EGNA_SMS: ReadonlySet<string> = new Set(["GLS", "DSV", "Schenker"]);

/** Lägen som bara larmar Leonard: paketet är på väg tillbaka, borta, skadat eller nekat. */
const LARMLAGEN: ReadonlySet<string> = new Set([
  "Returning",
  "Returned",
  "Exception_Returning",
  "Exception_Returned",
  "Exception_Lost",
  "Exception_Damage",
  "Exception_Destroyed",
  "Exception_Rejected",
]);

/** Vad larmet till Leonard säger om läget. Okänt läge visas som det heter. */
export function larmText(lage: string): string {
  switch (lage) {
    case "DeliveryFailure":
      return "Leveransen misslyckades";
    case "Returning":
    case "Exception_Returning":
      return "Paketet är på väg tillbaka till avsändaren";
    case "Returned":
    case "Exception_Returned":
      return "Paketet har kommit tillbaka till avsändaren";
    case "Exception_Lost":
      return "Paketet har kommit bort";
    case "Exception_Damage":
      return "Paketet är skadat";
    case "Exception_Destroyed":
      return "Paketet har förstörts";
    case "Exception_Rejected":
      return "Paketet nekades";
    case OMBUDSLARM:
      return `Paketet har väntat hos ombudet i ${OMBUDSLARM_EFTER_DAGAR} dygn`;
    default:
      return `Paketet har läget ${lage}`;
  }
}

export type LeveransBeslut =
  | { typ: "mejl"; status: NotisStatus }
  | { typ: "larm"; lage: string }
  | { typ: "inget" };

/**
 * Vad ett spårningsläge ger: ett kundmejl, ett larm till Leonard eller
 * ingenting. `status` och `subStatus` i 17TRACK:s form (AliExpress-pollen
 * härleder samma ord i lib/ae-track), `texterNyastForst` transportörens egna
 * texter och `transportor` det maskerade budet ("GLS", "UPS").
 *
 *   - Ombudet först: ligger paketet hos ett ombud blir levererat, ute för
 *     leverans och ett misslyckat försök "kan hämtas". Har kunden hämtat det
 *     blir det levererat, vad statusen än säger.
 *   - Levererat → levererat.
 *   - Kan hämtas → kan hämtas bara med bevis: en ombudsrad i sista ledet,
 *     eller transportörens egen status (`egenOmbudsstatus`). 17TRACK:s
 *     AvailableForPickup ensam ger inget (10327, 2026-12-04).
 *   - Ute för leverans → mejl, utom för bud med egna sms (DSV) och när den
 *     nyaste händelsen är från en annan dag än i dag.
 *   - Leveransen misslyckades → mejl till kunden. Anroparen larmar dessutom.
 *   - Retur, förlust, skada och nekat → bara larm.
 */
export function leveransBeslut(args: {
  status: string | null | undefined;
  subStatus?: string | null;
  texterNyastForst?: ReadonlyArray<string | null | undefined>;
  transportor?: string | null;
  /**
   * Statusen AvailableForPickup är transportörens egen (GLS) eller härledd ur
   * en ombudsrad (AliExpress, lib/ae-track deriveAeStatus), inte 17TRACK:s
   * tolkning. Då räcker statusen som bevis.
   */
  egenOmbudsstatus?: boolean;
  /** Den nyaste händelsens tid i ms, och klockan. Båda behövs för regeln om "ute för leverans". */
  handelseTid?: number | null;
  nu?: number;
}): LeveransBeslut {
  const status = args.status ?? "";
  const ombud = ombudsLage(args.texterNyastForst ?? []);
  const sistaBiten = status === "Delivered" || status === "OutForDelivery" || status === "AvailableForPickup" || status === "DeliveryFailure";
  if (ombud === "vantar" && sistaBiten) return { typ: "mejl", status: "available_for_pickup" };
  // ☠️ Hämtat hos ombudet är levererat (2026-12-05). 17TRACK står kvar på
  // OutForDelivery för DPD-paket hos ett ombud, också sedan kunden hämtat dem,
  // och på AvailableForPickup för andra. Förut blev hämtningen ett nytt "på
  // väg"-beslut, som bara dubblettspärren stoppade, eller ingenting alls: då
  // kom levererat-mejlet aldrig, och paketet stod kvar som "kan hämtas".
  if (ombud === "hamtat" && sistaBiten) return { typ: "mejl", status: "delivered" };
  switch (status) {
    case "Delivered":
      return { typ: "mejl", status: "delivered" };
    case "AvailableForPickup":
      // ☠️ 10327 (2026-12-04): 17TRACK satte AvailableForPickup på DHL:s rad
      // medan PostNord höll paketet för hemleverans, och kunden fick "kan
      // hämtas". Utan en ombudsrad i sista ledet (ovan) räcker statusen bara
      // när den är transportörens egen.
      return args.egenOmbudsstatus ? { typ: "mejl", status: "available_for_pickup" } : { typ: "inget" };
    case "OutForDelivery":
      if (SISTA_BITEN_MED_EGNA_SMS.has(args.transportor ?? "")) return { typ: "inget" };
      return uteForLeveransIdag(args.handelseTid, args.nu) ? { typ: "mejl", status: "out_for_delivery" } : { typ: "inget" };
    case "DeliveryFailure":
      return { typ: "mejl", status: "delivery_failed" };
  }
  const lage = args.subStatus && LARMLAGEN.has(args.subStatus) ? args.subStatus : LARMLAGEN.has(status) ? status : null;
  return lage ? { typ: "larm", lage } : { typ: "inget" };
}

/**
 * Statusen /sparning visar för 17TRACK-paket, rättad efter sista ledets texter
 * med samma regler som mejlen (webhooken och pollen):
 *   - ombudsrad på sista biten → kan hämtas
 *   - kunden har hämtat paketet → levererat (DPD-paket står kvar som "ute för
 *     leverans" hos 17TRACK, 2026-12-05)
 *   - 17TRACK:s AvailableForPickup utan ombudsrad → på väg. Mejlet går inte
 *     heller då, och paketet kan ligga på terminalen för hemleverans (10327).
 */
export function sparningsStatus(bas: string, ombud: OmbudsLage): string {
  const sistaBiten = bas === "Delivered" || bas === "OutForDelivery" || bas === "AvailableForPickup";
  if (ombud === "vantar" && sistaBiten) return "AvailableForPickup";
  if (ombud === "hamtat" && sistaBiten) return "Delivered";
  if (bas === "AvailableForPickup") return "InTransit";
  return bas;
}

/**
 * Från den här timmen (svensk tid) säger "ute för leverans"-mejlet inte "i
 * dag" (lib/delivery-notify). 27 av 132 "på väg"-mejl gick kl 16 eller senare,
 * och bara 10 av de paketen kom fram samma dag (FyndplatsLeveransnotiser mot
 * FyndplatsSparning, 2026-12-05). Före kl 16 kom 75 av 105 fram samma dag.
 */
export const UTE_FOR_LEVERANS_SEN_TIMME = 16;

/**
 * Varför ett beslut blev inget, för loggen (förslag 5, 2026-12-05). Null när
 * beslutet blev ett mejl eller ett larm, eller när statusen aldrig ger mejl.
 */
export function stoppSkal(a: {
  status: string | null | undefined;
  beslut: LeveransBeslut;
  transportor?: string | null;
  handelseTid?: number | null;
  nu?: number;
}): string | null {
  if (a.beslut.typ !== "inget") return null;
  if (a.status === "AvailableForPickup") return "AvailableForPickup utan ombudsrad i sista ledet";
  if (a.status === "OutForDelivery") {
    if (SISTA_BITEN_MED_EGNA_SMS.has(a.transportor ?? "")) return "budet skickar egna sms";
    if (!uteForLeveransIdag(a.handelseTid, a.nu)) return "händelsen är inte från i dag";
  }
  return null;
}

/**
 * "Ute för leverans" gäller bara den dag händelsen skedde (2026-12-05). Mejlet
 * säger "i dag", och pollen läser paket som har stått på OutForDelivery i
 * flera dagar. En händelse från en annan svensk kalenderdag ger inget mejl.
 * Saknas tiden eller klockan avgör statusen som förut.
 */
export function uteForLeveransIdag(handelseTidMs: number | null | undefined, nuMs: number | undefined): boolean {
  if (nuMs === undefined || handelseTidMs == null || !Number.isFinite(handelseTidMs)) return true;
  return svenskDag(handelseTidMs) === svenskDag(nuMs);
}

/**
 * Beslutet för ett GLS-paket, rättat efter GLS egen status (rstt029,
 * lib/gls-source fetchGlsStatus). GLS skiljer "ligger hos ombudet"
 * (AvailableForPickup) från levererat. Det gör varken 17TRACK eller
 * AliExpress: båda sa levererat om 10279 och 10290 medan GLS sa "Delivered to
 * OOH Point", och AliExpress text var bara "Package delivered." (2026-12-03).
 *
 * Gäller levererat och kan hämtas. Ser GLS paketet som på väg medan källan
 * säger levererat blir det inget, tills de två är överens. Null (GLS känner
 * inte numret, eller svarade inte och anroparen inte väntar) lämnar beslutet
 * som det var: ett fel hos GLS ska inte stoppa levererat-mejlen. Webhooken
 * skickar därför null också när GLS inte svarade; AliExpress-pollen väntar i
 * stället (väntaPåGls).
 *
 * `kallansStatus` är källans egen status. Stoppades 17TRACK:s
 * AvailableForPickup för att ombudsraden saknades (leveransBeslut) avgör GLS
 * egen status i stället: den är bevis nog.
 */
export function medGlsStatus(beslut: LeveransBeslut, gls: string | null, kallansStatus?: string | null): LeveransBeslut {
  if (gls === null) return beslut;
  const stoppadAvi = beslut.typ === "inget" && kallansStatus === "AvailableForPickup";
  if (!stoppadAvi && (beslut.typ !== "mejl" || (beslut.status !== "delivered" && beslut.status !== "available_for_pickup"))) return beslut;
  if (gls === "AvailableForPickup") return { typ: "mejl", status: "available_for_pickup" };
  if (gls === "Delivered") return { typ: "mejl", status: "delivered" };
  return { typ: "inget" };
}

/** Längst AliExpress-pollen väntar på GLS när GLS inte svarar (väntaPåGls). */
export const GLS_VANTAN_MAX_MS = 48 * 60 * 60 * 1000;

/**
 * Ska AliExpress-pollen vänta med levererat eller kan hämtas, för att GLS inte
 * svarade alls (GLS_INGET_SVAR i lib/gls-track)? AliExpress text för ett
 * GLS-paket hos ett ombud är bara "Package delivered." (10279), så utan GLS
 * hade pollen mejlat "levererat" om ett paket som ligger hos ombudet. Pollen
 * går varannan timme och frågar GLS igen nästa gång (förslag 2026-12-03).
 *
 * Ja när beslutet är levererat eller kan hämtas och källans nyaste händelse är
 * yngre än 48 timmar. Därefter gäller källan, så att ett GLS som aldrig svarar
 * inte stoppar mejlen för gott. En tid som inte går att läsa, eller som ligger
 * mer än ett dygn fram, väntar inte: då gäller källan som förut. Svarade GLS
 * att numret är okänt väntar pollen inte heller (anroparen frågar bara vid
 * GLS_INGET_SVAR): numret behöver inte vara GLS.
 *
 * Bara pollen väntar. 17TRACK-pushen bär GLS egna texter (ombudsLage fångar
 * ombudet), och pushen har ingen egen omkörning.
 */
export function väntaPåGls(beslut: LeveransBeslut, källansTider: ReadonlyArray<string | undefined>, nu: number): boolean {
  if (beslut.typ !== "mejl") return false;
  if (beslut.status !== "delivered" && beslut.status !== "available_for_pickup") return false;
  let nyast = Number.NEGATIVE_INFINITY;
  for (const tid of källansTider) {
    const ms = tid ? Date.parse(tid) : Number.NaN;
    if (Number.isFinite(ms) && ms > nyast) nyast = ms;
  }
  if (!Number.isFinite(nyast) || nyast > nu + 24 * 60 * 60 * 1000) return false;
  return nu - nyast < GLS_VANTAN_MAX_MS;
}

/**
 * Statusen som mappningen (FyndplatsSparning) ska få efter beslutet, eller
 * null när den ska stå kvar. Ett paket hos ett ombud blir aldrig "delivered":
 * då hade leveranssvepet skickat orderns levererat-mejl ändå.
 *
 * ☠️ En misslyckad leverans blir "delivery_failed", inte "exception"
 * (granskningen 2026-12-03). Budet försöker igen eller lämnar paketet hos ett
 * ombud, och pollen ska se det och skicka "kan hämtas" eller "levererat"
 * (POLL_STATUSAR). "exception" lämnade urvalet för gott. Raden är inte heller
 * "in_transit", så SMS-gissningen tar den inte.
 */
export function mappningsStatus(beslut: LeveransBeslut, rawStatus: string | null | undefined): string | null {
  if (beslut.typ === "mejl") return beslut.status;
  if (rawStatus === "OutForDelivery") return "out_for_delivery";
  if (beslut.typ === "larm" || ärTerminalStatus(rawStatus)) return "exception";
  return null;
}

/**
 * Terminala 17TRACK-status: paketet rör sig inte längre (avvikelse, retur,
 * utgången, ej hittad). Inget mejl, MEN mappningen måste lämna 'in_transit' —
 * annars ligger döda paket kvar och förorenar SMS-FIFO-poolen
 * (findFifoCandidate plockar äldsta in_transit → ett dött paket gissas först
 * → fel kund får notis).
 */
export function ärTerminalStatus(raw: string | undefined | null): boolean {
  switch (raw) {
    case "Exception":
    case "DeliveryFailure":
    case "Returning":
    case "Returned":
    case "Expired":
    case "NotFound":
    case "Undelivered":
      return true;
    default:
      return false;
  }
}

// ---------------------------------------------------------------------------
// AliExpress-pollens urval. Konstanterna bor här (beroendefritt) så de går
// att testa, och så cron-rutten inte bär egna tal.
// ---------------------------------------------------------------------------

/**
 * Mappningsstatus som pollen tittar på. 'out_for_delivery' är MED med flit:
 * efter "ute för leverans"-mejlet ska samma paket fortfarande pollas tills det
 * är levererat — annars hade det första mejlet gjort det andra omöjligt.
 * 'available_for_pickup' av samma skäl: paketet ligger hos ombudet, och
 * levererat-mejlet går när kunden har hämtat det (2026-12-03).
 * 'delivery_failed' också: budet försöker igen eller lämnar paketet hos ett
 * ombud, och "kan hämtas" eller "levererat" ska gå då (granskningen
 * 2026-12-03). Samma status igen ger inget nytt mejl (pollen jämför med raden).
 */
export const POLL_STATUSAR = ["in_transit", "out_for_delivery", "available_for_pickup", "delivery_failed"] as const;

/** Äldre mappningar pollas inte. Ett paket som inte levererats på sex veckor
 *  är en avvikelse, inte en leverans som väntar — och varje rad kostar ett
 *  AliExpress-anrop per körning. */
export const POLL_MAX_ÅLDER_DAGAR = 45;

/** Tak per körning. ~10 paket i luften är normalläget; taket finns för att en
 *  Black Friday-vecka inte ska bränna spårnings-API:t i en enda körning. */
export const POLL_MAX_PER_KÖRNING = 60;

/** Paus mellan AliExpress-anrop. Cache-warmern cachar 5 min per nummer, så
 *  pausen skyddar DS-API:t, inte cache-warmern. */
export const POLL_PAUS_MS = 250;

/**
 * Ska mappningens status skrivas efter en poll-runda?
 *
 * ☠️ Bara när mejlet är SKICKAT eller redan skickat av en annan kanal. I
 * 17TRACK-webhooken skrivs statusen FÖRE mejlet, och det är rätt där: 17TRACK
 * pushar om, så ett misslyckat mejl får en ny chans. Pollen är sin egen
 * återförsökare — lämnas raden på 'in_transit' vid Resend-fel prövas den igen
 * nästa körning. Skrevs statusen ändå hade ett enda Resend-hicka gjort paketet
 * osynligt för pollen för alltid, och kunden hade aldrig fått mejlet.
 *
 * Levererat med order är undantaget: sändaren (lib/delivery-notify) markerar
 * själv paketet levererat innan den avgör om orderns mejl ska gå, och pollens
 * ordersvep prövar ordrar utan mejl igen. "Väntar på övriga paket" skrivs
 * därför också: paketet är framme och ska inte pollas mer.
 */
export function skaSkrivaStatus(utfall: { sent: boolean; reason?: string }): boolean {
  return utfall.sent || utfall.reason === "duplicate_suppressed" || utfall.reason === "vantar_pa_ovriga_paket";
}

// ---------------------------------------------------------------------------
// "Levererat" per ORDER, inte per paket (Leonard 2026-10-07).
//
// Order 10056 gick i två paket, och kunden fick två "Ditt paket har
// levererats!" med samma två varor i båda. Mejlet går nu när ordern är helt
// skickad och alla dess paket är framme, och då bara en gång. "Ute för
// leverans" går fortfarande per paket: paketen kan komma olika dagar.
// ---------------------------------------------------------------------------

/** Dagar efter första levererade paketet som mejlet väntar på resten. Ett
 *  paket utan spårning (17TRACK känner inte bolaget och AliExpress saknar
 *  källan) eller med en avvikelse hade annars stoppat mejlet för alltid. */
export const VÄNTA_PÅ_ÖVRIGA_DAGAR = 4;

/** Dedup-nyckeln för orderns levererat-mejl i delivery_notifications. */
export function orderNyckel(orderId: string): string {
  return `order:${orderId}`;
}

// ---------------------------------------------------------------------------
// "Ute för leverans" och "kan hämtas" en gång per order och dag (2026-12-05).
//
// ☠️ Order 10161 gick i tio DPD-paket och kunden fick tio "på väg" mellan
// 09:34 och 10:06 den 9 november. Sju ordrar till fick två samma dag (10047,
// 10078, 10110, 10135, 10162, 10196, 10250): 16 mejl för mycket. Spärren per
// paket står kvar, så att ett paket som står kvar på "på väg" i flera dagar
// (DPD hos ombud) aldrig får ett andra. Ovanpå den går ordern och den svenska
// dagen. "Kan hämtas" har också budet i nyckeln: två ombud samma dag är två
// besked.
// ---------------------------------------------------------------------------

/** Nyckeln för orderns "ute för leverans" eller "kan hämtas" en viss svensk dag. */
export function orderDagNyckel(orderId: string, dag: string, bud?: string | null): string {
  return `order:${orderId}:${dag}${bud ? `:${bud}` : ""}`;
}

/**
 * Anspråken ett mejl tar i FyndplatsLeveransnotiser, i ordning. Mejlet går
 * bara när alla vinns (lib/delivery-notify). Levererat och påminnelsen tar
 * orderns nyckel när ordern är känd. Ute för leverans och kan hämtas tar
 * paketets nyckel och sedan orderns för dagen (`dag`, svensk). Kan hämtas har
 * budet i dagens nyckel.
 */
export function notisNycklar(a: {
  status: NotisStatus;
  trackingNumber: string;
  orderId: string | null;
  dag: string;
  bud?: string | null;
}): Array<{ nyckel: string; sparr: string }> {
  const sparr = dedupStatus(a.status);
  if (a.orderId && (a.status === "delivered" || a.status === "pickup_reminder")) return [{ nyckel: orderNyckel(a.orderId), sparr }];
  const paket = { nyckel: a.trackingNumber, sparr };
  if (a.orderId && (a.status === "out_for_delivery" || a.status === "available_for_pickup")) {
    return [paket, { nyckel: orderDagNyckel(a.orderId, a.dag, a.status === "available_for_pickup" ? a.bud : null), sparr }];
  }
  return [paket];
}

// ---------------------------------------------------------------------------
// Påminnelsen om ett paket som väntar hos ombudet (2026-12-05).
//
// ☠️ 10258 låg hos ett DPD-ombud från 28 november, med sista dag 7 december,
// och kunden hade bara fått "på väg". Efter fyra dygn med "kan hämtas" får
// kunden en påminnelse, en gång per order. Efter sex dygn får Leonard ett
// larm. Påminnelsen går bara när transportören fortfarande säger att paketet
// ligger hos ombudet (pollen läser om det), och tiden räknas från det första
// "kan hämtas"-beskedet: ett datum vi vet.
// ---------------------------------------------------------------------------

export const PAMINNELSE_EFTER_DAGAR = 4;
export const OMBUDSLARM_EFTER_DAGAR = 6;
/** Larmets läge (lib/leveranslarm, en gång per paket och läge). */
export const OMBUDSLARM = "VantarHosOmbudet";

/** Ska påminnelsen och larmet gå, räknat från första "kan hämtas"? */
export function paminnelseLage(hosOmbudetSedanMs: number | null, nuMs: number): { paminnelse: boolean; larm: boolean } {
  if (hosOmbudetSedanMs === null || !Number.isFinite(hosOmbudetSedanMs)) return { paminnelse: false, larm: false };
  const t = nuMs - hosOmbudetSedanMs;
  return { paminnelse: t >= PAMINNELSE_EFTER_DAGAR * 86_400_000, larm: t >= OMBUDSLARM_EFTER_DAGAR * 86_400_000 };
}

/**
 * ☠️ Ett levererat som pollen hittar hos 17TRACK och som är äldre än så här ger
 * inget mejl, bara raden (2026-12-05). Pollen läser 17TRACK för paket som stått
 * på "på väg" utan push, några sedan mitten av november. Ett "Ditt paket har
 * levererats!" med fråga om omdöme veckor efteråt, mitt i natten efter
 * deployen, är fel besked. Pushen gäller som förut: den kommer när det händer.
 */
export const GAMMAL_LEVERANS_DAGAR = 3;

/** Är levererat-beslutet för gammalt för ett mejl (GAMMAL_LEVERANS_DAGAR)? Utan tid: nej. */
export function gammalLeverans(beslut: LeveransBeslut, handelseTidMs: number | null, nuMs: number): boolean {
  if (beslut.typ !== "mejl" || beslut.status !== "delivered") return false;
  if (handelseTidMs === null || !Number.isFinite(handelseTidMs)) return false;
  return nuMs - handelseTidMs > GAMMAL_LEVERANS_DAGAR * 86_400_000;
}

/** Längst ett levererat-beslut väntar på bevis för hämtningen (levereratUtanHamtning). */
export const HAMTNING_VANTAN_MAX_DAGAR = 14;

/**
 * ☠️ Ska ett levererat-beslut vänta, för att paketet ligger hos ett ombud och
 * källan inte visar att kunden har hämtat det? (10299, 2026-12-04.)
 *
 * 10299 fick "kan hämtas" via 17TRACK 09:36 och "levererat" med fråga om
 * omdöme från AliExpress-pollen 10:20. AliExpress text skiljer inte ett
 * paket som lämnats hos ett ombud från ett levererat (samma fel som
 * GLS-paketen hade). Står raden på "kan hämtas" räcker därför inte ett
 * "delivered": antingen säger texten att kunden har hämtat paketet, eller så
 * är händelsen nyare än det första "kan hämtas"-beskedet. Annars väntar
 * beslutet, högst 14 dygn. Utan känd tid för beskedet gäller källan som förut.
 */
export function levereratUtanHamtning(args: {
  beslut: LeveransBeslut;
  mappningsStatus: string | null | undefined;
  ombud: OmbudsLage;
  hosOmbudetSedanMs: number | null;
  handelseTidMs: number | null;
  nuMs: number;
}): boolean {
  if (args.beslut.typ !== "mejl" || args.beslut.status !== "delivered") return false;
  if (args.mappningsStatus !== "available_for_pickup" || args.ombud === "hamtat") return false;
  const sedan = args.hosOmbudetSedanMs;
  if (sedan === null || !Number.isFinite(sedan)) return false;
  if (args.nuMs - sedan > HAMTNING_VANTAN_MAX_DAGAR * 86_400_000) return false;
  const tid = args.handelseTidMs;
  if (tid === null || !Number.isFinite(tid)) return true;
  return tid <= sedan;
}

export type LevereratBeslut = "skicka" | "vänta";

/**
 * Ska orderns levererat-mejl gå nu?
 *
 * `statusar` är tracking_mapping-status för orderns alla paket (utom
 * 'ambiguous'). `orderStatus` är Wix fulfillmentStatus, eller null när
 * ordern inte gick att läsa. Då avgör paketen ensamma, hellre än att ett
 * Wix-fel stoppar mejlet.
 */
export function levereratBeslut(args: {
  statusar: string[];
  orderStatus: string | null;
  förstaLevererad: number | null;
  nu: number;
}): LevereratBeslut {
  const { statusar, orderStatus, förstaLevererad, nu } = args;
  const allaFramme = statusar.length > 0 && statusar.every((s) => s === "delivered");
  const heltSkickad = orderStatus === null || orderStatus.toUpperCase() === "FULFILLED";
  if (allaFramme && heltSkickad) return "skicka";
  if (förstaLevererad !== null && nu - förstaLevererad >= VÄNTA_PÅ_ÖVRIGA_DAGAR * 86_400_000) return "skicka";
  return "vänta";
}

/** En rad ur tracking_mapping, som svepet behöver den. */
export interface SvepPaket {
  tracking_number: string;
  order_id: string | null;
  customer_email: string;
  customer_name: string | null;
  status: string;
  created_at: string | null;
  levererad_at: string | null;
}

export interface SvepKandidat {
  order_id: string;
  tracking_number: string;
  customer_email: string;
  customer_name: string | null;
  /** Nycklarna ett levererat-mejl för ordern kan ha skickats under. */
  nycklar: string[];
}

/**
 * Leveranssvepets urval utan SQL, för Wix-lagret. Samma regler som frågan i
 * lib/delivery-order.ts (`ordrarAttSvepa`): paket med order och utan karantän
 * grupperas per order, kunden tas från orderns senast skapade paket, och en
 * order är med bara om något av dess paket levererades inom `svepMaxDagar`.
 * Raderna ska redan vara begränsade till paket skapade inom pollens fönster.
 * Nycklarna är orderns nyckel och varje paketnummer: finns ett levererat-mejl
 * under någon av dem är kunden redan meddelad.
 */
export function svepKandidater(rader: SvepPaket[], nuMs: number, svepMaxDagar: number): SvepKandidat[] {
  const perOrder = new Map<string, SvepPaket[]>();
  for (const r of rader) {
    if (!r.order_id || r.status === "ambiguous") continue;
    const lista = perOrder.get(r.order_id) ?? [];
    lista.push(r);
    perOrder.set(r.order_id, lista);
  }
  const grans = nuMs - svepMaxDagar * 24 * 60 * 60 * 1000;
  const ut: SvepKandidat[] = [];
  for (const [orderId, paket] of perOrder) {
    const levererade = paket.filter((p) => p.status === "delivered");
    const nyligen = levererade.some((p) => {
      const t = p.levererad_at ? Date.parse(p.levererad_at) : NaN;
      return Number.isFinite(t) && t > grans;
    });
    if (!nyligen) continue;
    const senast = [...paket].sort((a, b) => String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")))[0];
    ut.push({
      order_id: orderId,
      tracking_number: levererade[0].tracking_number,
      customer_email: senast.customer_email,
      customer_name: senast.customer_name,
      nycklar: [orderNyckel(orderId), ...paket.map((p) => p.tracking_number)],
    });
  }
  return ut;
}
