// lib/avi-ko.ts
//
// Avikön, FyndplatsAvier (Leonard 2026-12-01: transportörernas avier som
// kommer till info@fyndplats.com, för att VEVOR och Aosom har vår adress på
// sändningen, ska nå kunden automatiskt några gånger om dagen).
//
// Flödet: Claudes schemalagda körning läser transportörens mejl, kopplar
// spårningsnumret till ordern och lägger en rad i kön. /api/cron/avier tar
// raden, slår upp kunden i FyndplatsSparning och skickar VÅR maskade avi
// (samma mall och dedup-tabell som de andra leveransmejlen). Transportörens mejl skickas
// aldrig vidare: det bär ofta "Paket från VEVOR" eller "MH Handel GmbH".
//
// ☠️ Raden är indata från en läsning av främmande mejl. Den styr aldrig vem
// som får mejlet (mottagaren kommer bara ur vår egen spårningstabell), en
// länk måste gå till en känd transportör, och ombudet får inte bära länkar,
// kod eller leverantörens namn.
//
// VIKTIGT: håll filen fri från lokala imports — den körs under
// `node --test --experimental-strip-types` via avi-ko.test.ts.

export const AVI_STATUSAR = ["available_for_pickup"] as const;
export type AviStatus = (typeof AVI_STATUSAR)[number];

/** Så många gånger prövas ett Resend-fel innan raden avslutas som fel. */
export const AVI_MAX_FORSOK = 3;

/** Högst så många rader per körning (cronen går var 15:e minut). */
export const AVI_MAX_PER_KORNING = 20;

/**
 * En tagen rad utan utfall efter så här lång tid är övergiven. Körningen lever
 * högst en minut (maxDuration 60), så den som tog raden dog innan den hann
 * skriva utfallet eller lämna tillbaka raden. Utan en väg tillbaka hade raden
 * legat kvar för alltid och kunden aldrig fått sin avi.
 */
export const AVI_OVERGIVEN_MS = 10 * 60_000;

/** ny: aldrig tagen, eller lämnad tillbaka. overgiven: tagen av en körning som dog. pagar: tagen just nu. */
export type RadLage = "ny" | "overgiven" | "pagar";

/** Läget för en rad som saknar `doneAt`. */
export function radLage(rad: Record<string, unknown>, nuMs: number): RadLage {
  const tagen = rad.handledAt;
  if (tagen === undefined || tagen === null || tagen === "") return "ny";
  const ms = typeof tagen === "string" ? Date.parse(tagen) : Number.NaN;
  // En tid som inte går att läsa bevisar ingen levande körning.
  if (!Number.isFinite(ms)) return "overgiven";
  return nuMs - ms >= AVI_OVERGIVEN_MS ? "overgiven" : "pagar";
}

/**
 * Radens egna nummer, för loggen och larmet. Raden är främmande indata, så
 * bara siffror respektive bokstäver och siffror följer med, och bara korta.
 */
export function aviEtikett(rad: Record<string, unknown>): { order?: string; sparning?: string } {
  const o = ordernummer(rad.orderNumber);
  const s = typeof rad.trackingNumber === "string" ? rad.trackingNumber.replace(/\s+/g, "") : "";
  return {
    order: /^\d{1,12}$/.test(o) ? o : undefined,
    sparning: /^[A-Za-z0-9]{1,40}$/.test(s) ? s : undefined,
  };
}

/** `process.env` eller en hand ihopsatt miljö i testerna. */
type Miljo = Readonly<Record<string, string | undefined>>;

/**
 * Vercel Cron skickar "Authorization: Bearer $CRON_SECRET". Saknas hemligheten
 * släpps bara anrop utanför produktionen igenom: i produktionen stänger rutten
 * hellre än att låta vem som helst mejla kunderna (samma regel som kassans nät).
 */
export function aviBehorig(authorization: string | null, env: Miljo): boolean {
  if (!env.CRON_SECRET) return env.VERCEL_ENV !== "production";
  return authorization === `Bearer ${env.CRON_SECRET}`;
}

/**
 * Skickar körningen på riktigt? Bara produktionen gör det. Ett förhandsbygge
 * delar Wix med produktionen och saknar CRON_SECRET, så där läses kön utan att
 * något tas, skrivs eller skickas. AVI_SKARP=1 gäller bara utanför Vercel, för
 * det lokala provet mot en låtsad Wix och Resend (tools/avikon-prov).
 */
export function aviSkarp(env: Miljo): boolean {
  if (env.VERCEL_ENV === "production") return true;
  return !env.VERCEL_ENV && env.AVI_SKARP === "1";
}

/**
 * Kanalen på dedup-anspråket. Radens id följer med, så att en körning som tar
 * tillbaka en övergiven rad ser om anspråket är radens eget: då kan den döda
 * körningen ha hunnit skicka eller inte, och det går inte att veta.
 */
export const aviKanal = (id: string): string => `avi-mejl:${id}`;

/** Utfall där kunden inte fick avin: någon måste skicka den för hand. */
export function larmas(resultat: string): boolean {
  return /^(nekad|fel)\b/.test(resultat);
}

/** Ett mejl till Leonard om körningens avier som inte nådde kunden, eller null. */
export function aviLarm(utfall: { order?: string; sparning?: string; resultat: string }[]): { amne: string; text: string } | null {
  const larm = utfall.filter((u) => larmas(u.resultat));
  if (larm.length === 0) return null;
  const amne = larm.length === 1 ? "Avikön: en avi nådde inte kunden" : `Avikön: ${larm.length} avier nådde inte kunden`;
  const rader = larm.map((u) => {
    const vem = [u.order ? `order ${u.order}` : "okänd order", u.sparning ? `spårning ${u.sparning}` : null].filter(Boolean).join(", ");
    return `- ${vem}: ${u.resultat}`;
  });
  const text = [
    "Avikön kunde inte skicka de här avierna till kunden. Transportörens mejl ligger",
    "kvar i inkorgen: skicka avin för hand.",
    "",
    ...rader,
    "",
    "Utfallet står också på raden i FyndplatsAvier (result).",
  ].join("\n");
  return { amne, text };
}

/**
 * Transportörernas domäner och namnet kunden känner igen (samma etiketter som
 * lib/carrier-mask.ts). En underdomän räknas (l.postnord.com, hamta.dhl.com).
 * Listan säger både vilka länkar som godtas och vad avins knapp heter ("Visa
 * hos PostNord"), så att de två aldrig kan glida isär.
 */
export const TRANSPORTORER: readonly { doman: string; namn: string }[] = [
  { doman: "postnord.com", namn: "PostNord" },
  { doman: "postnord.se", namn: "PostNord" },
  { doman: "dhl.com", namn: "DHL" },
  { doman: "dhl.se", namn: "DHL" },
  { doman: "dhl.de", namn: "DHL" },
  { doman: "dsv.com", namn: "DSV" },
  { doman: "gls-group.eu", namn: "GLS" },
  { doman: "gls-group.com", namn: "GLS" },
  { doman: "ups.com", namn: "UPS" },
  { doman: "bring.se", namn: "Bring" },
  { doman: "bring.com", namn: "Bring" },
  { doman: "budbee.com", namn: "Budbee" },
  { doman: "instabox.se", namn: "Instabox" },
  { doman: "instabox.io", namn: "Instabox" },
  { doman: "airmee.com", namn: "Airmee" },
  { doman: "dpd.com", namn: "DPD" },
  { doman: "dpd.se", namn: "DPD" },
  // Samma bud som maskningen släpper igenom (lib/carrier-mask.ts): Schenker kör
  // VEVOR:s och Aosoms skrymmande paket till ombud.
  { doman: "dbschenker.com", namn: "Schenker" },
  { doman: "fedex.com", namn: "FedEx" },
  { doman: "tnt.com", namn: "TNT" },
];

/** Transportören vars domän länken går till, eller null. */
function transportorForVard(vard: string): { doman: string; namn: string } | null {
  const v = vard.toLowerCase();
  return TRANSPORTORER.find((t) => v === t.doman || v.endsWith(`.${t.doman}`)) ?? null;
}

/**
 * Namnet på transportören som länken går till ("PostNord" för
 * https://l.postnord.com/…), eller null för en okänd eller trasig länk. Avins
 * knapp säger "Visa hos PostNord": den öppnar transportörens sida, så knappen
 * ska säga vems sida det är.
 */
export function lankensTransportor(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    return transportorForVard(new URL(url).hostname)?.namn ?? null;
  } catch {
    return null;
  }
}

// ── Sista hämtdagen ─────────────────────────────────────────────────────────
//
// Transportörens avi säger hur länge paketet ligger kvar hos ombudet, oftast
// 7–14 dagar. Hämtas det inte går det tillbaka till avsändaren och kostar
// pengar. Körningen skriver dagen i `lastPickupDate` som ÅÅÅÅ-MM-DD, och avin
// säger "Hämta senast fredag 11 december". ☠️ Alltid ett datum, aldrig "i
// morgon": mejlet kan läsas en annan dag än det skickades.

/** Längre bort än så är en felläsning (fel år eller månad), inte en hämttid. */
export const AVI_SISTA_DAG_MAX_DAGAR = 45;

const VECKODAGAR = ["söndag", "måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag"] as const;
const MANADER = [
  "januari", "februari", "mars", "april", "maj", "juni",
  "juli", "augusti", "september", "oktober", "november", "december",
] as const;

// Skapas första gången den behövs: mallen för alla leveransmejl importerar den
// här filen (knappens namn), och inget i den får kunna fälla de andra mejlen.
let svenskKalender: Intl.DateTimeFormat | undefined;

/** Dagens datum i Sverige som ÅÅÅÅ-MM-DD (ombudet stänger efter svensk tid). */
export function svenskDag(nuMs: number): string {
  svenskKalender ??= new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Stockholm",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const del = Object.fromEntries(svenskKalender.formatToParts(nuMs).map((p) => [p.type, p.value]));
  return `${del.year}-${del.month}-${del.day}`;
}

/** Dag och månad i Sverige, "4 december", för en tidpunkt i ms (påminnelsen i lib/delivery-notify). */
export function dagOchManad(ms: number): string {
  const [, man, dag] = svenskDag(ms).split("-").map(Number);
  return `${dag} ${MANADER[man - 1]}`;
}

export type SistaHamtdag =
  | { lage: "saknas" }
  | { lage: "ok"; datum: string; text: string }
  | { lage: "passerad"; datum: string }
  | { lage: "olaslig"; skal: string };

/** Radens `lastPickupDate`, prövad mot dagens datum i Sverige. */
export function sistaHamtdag(v: unknown, nuMs: number): SistaHamtdag {
  if (v === undefined || v === null) return { lage: "saknas" };
  if (typeof v !== "string") return { lage: "olaslig", skal: "datumet är inte text" };
  const t = v.trim();
  if (!t) return { lage: "saknas" };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) return { lage: "olaslig", skal: "datumet står inte som ÅÅÅÅ-MM-DD" };
  const ar = Number(m[1]);
  const man = Number(m[2]);
  const dag = Number(m[3]);
  const ms = Date.UTC(ar, man - 1, dag);
  const d = new Date(ms);
  if (d.getUTCFullYear() !== ar || d.getUTCMonth() !== man - 1 || d.getUTCDate() !== dag) {
    return { lage: "olaslig", skal: "datumet finns inte" };
  }
  const idag = svenskDag(nuMs);
  if (t < idag) return { lage: "passerad", datum: t };
  const [ia, im, id] = idag.split("-").map(Number);
  const dagar = Math.round((ms - Date.UTC(ia, im - 1, id)) / 86_400_000);
  if (dagar > AVI_SISTA_DAG_MAX_DAGAR) return { lage: "olaslig", skal: `datumet ligger ${dagar} dagar bort` };
  return { lage: "ok", datum: t, text: `${VECKODAGAR[d.getUTCDay()]} ${dag} ${MANADER[man - 1]}` };
}

/** Leverantörernas och deras märkens namn får aldrig stå i ett kundmejl. */
const LEVERANTOR = /vevor|aosom|mh\s*handel|aliexpress|cainiao|homcom|outsunny|pawhut|kleankin|vinsetto|zonekiz/i;

export interface GranskadAvi {
  trackingNumber: string;
  orderNumber: string;
  status: AviStatus;
  pickupLocation: string | undefined;
  pickupCode: string | undefined;
  pickupUrl: string | undefined;
  carrier: string | undefined;
  /** "fredag 11 december", eller undefined när datumet saknas eller inte gick att läsa. */
  sistaHamtdag: string | undefined;
  /** Varför ett datum som stod på raden inte följde med, för radens utfall. */
  sistaHamtdagUtelamnad: string | undefined;
}

export type Granskning = { ok: true; avi: GranskadAvi } | { ok: false; skal: string };

function text(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t ? t : undefined;
}

/** Ordernumret som text. Wix visar det som "#10293", så ett inledande # tas bort. */
function ordernummer(v: unknown): string {
  const t = typeof v === "number" ? String(v) : text(v) ?? "";
  return t.replace(/^#(?=\d)/, "");
}

export function tillatenLank(url: unknown): boolean {
  if (typeof url !== "string" || url.length > 500) return false;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password) return false;
  return transportorForVard(u.hostname) !== null;
}

function ombud(v: unknown): { ok: true; varde: string | undefined } | { ok: false } {
  if (v === undefined || v === null) return { ok: true, varde: undefined };
  if (typeof v !== "string") return { ok: false };
  if (/[\r\n]/.test(v)) return { ok: false };
  // Ombudet står mitt i en mening i avin ("Det väntar på dig hos X."), så en
  // avslutande punkt eller komma tas bort.
  const t = v.replace(/\s+/g, " ").trim().replace(/[\s.,;:]+$/, "");
  if (!t) return { ok: true, varde: undefined };
  if (t.length < 2 || t.length > 120) return { ok: false };
  if (/:\/\/|www\.|[<>@]/i.test(t)) return { ok: false };
  if (LEVERANTOR.test(t)) return { ok: false };
  return { ok: true, varde: t };
}

function hamtkod(v: unknown): { ok: true; varde: string | undefined } | { ok: false } {
  if (v === undefined || v === null) return { ok: true, varde: undefined };
  if (typeof v !== "string") return { ok: false };
  const t = v.replace(/\s+/g, " ").trim();
  if (!t) return { ok: true, varde: undefined };
  if (!/^[A-Za-z0-9][A-Za-z0-9 -]{1,19}$/.test(t)) return { ok: false };
  return { ok: true, varde: t };
}

function transportor(v: unknown): string | undefined {
  const t = text(v);
  if (!t || !/^[A-Za-zÅÄÖåäöÉé .-]{2,30}$/.test(t) || LEVERANTOR.test(t)) return undefined;
  return t;
}

/** Granskar en rad ur kön. Allt som inte står här följer inte med. */
export function granskaAvi(rad: Record<string, unknown>, nuMs: number = Date.now()): Granskning {
  // Ett tal har tappat sina inledande nollor och kan inte bli rätt nummer igen.
  if (typeof rad.trackingNumber === "number") return { ok: false, skal: "spårningsnumret skrevs som ett tal, inte som text" };
  if (typeof rad.trackingNumber !== "string") return { ok: false, skal: "spårningsnummer saknas" };
  const trackingNumber = rad.trackingNumber.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9]{6,40}$/.test(trackingNumber)) return { ok: false, skal: "spårningsnumret ser inte ut som ett" };

  const orderNumber = ordernummer(rad.orderNumber);
  if (!/^\d{3,10}$/.test(orderNumber)) return { ok: false, skal: "ordernumret ser inte ut som ett" };

  const status = typeof rad.status === "string" ? rad.status.trim().toLowerCase() : "";
  if (!(AVI_STATUSAR as readonly string[]).includes(status)) return { ok: false, skal: `status ${status || "saknas"} skickas inte` };

  const plats = ombud(rad.pickupLocation);
  if (!plats.ok) return { ok: false, skal: "ombudet godtas inte" };

  const kod = hamtkod(rad.pickupCode);
  if (!kod.ok) return { ok: false, skal: "hämtkoden godtas inte" };

  const lank = text(rad.pickupUrl);
  if (lank !== undefined && !tillatenLank(lank)) return { ok: false, skal: "länken går inte till en känd transportör" };

  if (!plats.varde && !kod.varde && !lank) return { ok: false, skal: "varken ombud, kod eller länk" };

  // ☠️ Har sista hämtdagen passerat ligger paketet inte kvar: avin hade skickat
  // kunden till ombudet i onödan. Raden nekas och larmas, och Leonard avgör.
  // Ett datum som inte går att läsa stoppar inte avin, det utelämnas bara.
  const sista = sistaHamtdag(rad.lastPickupDate, nuMs);
  if (sista.lage === "passerad") return { ok: false, skal: `sista hämtdagen (${sista.datum}) har passerat` };

  return {
    ok: true,
    avi: {
      trackingNumber,
      orderNumber,
      status: status as AviStatus,
      pickupLocation: plats.varde,
      pickupCode: kod.varde,
      pickupUrl: lank,
      carrier: transportor(rad.carrier),
      sistaHamtdag: sista.lage === "ok" ? sista.text : undefined,
      sistaHamtdagUtelamnad: sista.lage === "olaslig" ? sista.skal : undefined,
    },
  };
}

/** Stämmer radens ordernummer med Wix-ordern som spårningsnumret hör till? */
export function ordernummerStammer(orderNumber: string, order: Record<string, unknown> | null | undefined): boolean {
  if (!order) return false;
  const nr = order.number ?? order.orderNumber;
  if (typeof nr !== "string" && typeof nr !== "number") return false;
  return String(nr).trim() === orderNumber;
}
