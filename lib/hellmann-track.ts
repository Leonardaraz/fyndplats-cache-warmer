// lib/hellmann-track.ts
//
// Hellmann (styckegods) för /sparning och leveranspollen. Regeln och
// tolkningen bor här, ren och utan importer, så att node --test kan ladda den.
// Nätet bor i lib/hellmann-source.ts, samma uppdelning som lib/gls-track.ts.
//
// Aosoms stora möbler går som styckegods med Hellmann Worldwide Logistics
// (road, groupage), inte med ett paketbolag. Kunden får vår /sparning-länk med
// kollinumret, men varken AliExpress-källan, GLS eller 17TRACK känner det.
// Order 10398 stod på "Registrerat" i fyra dagar fast Hellmann hade levererat
// (Leonard 2026-12-13).
//
// Hellmanns publika spårningssida (public-road.tracking.hellmann.net) slår upp
// en sändning på kollinumret: GET /public/api/v1/road/search?hps.collino=<nr>.
// Svaret är sändningen i samma form som sidans detaljvy. Det är inget
// dokumenterat API, utan det deras egen sida använder (läst ur sidans
// JavaScript 2026-12-13). Det kan ändras utan förvarning, och då faller
// /sparning tillbaka på det den visade förut.
//
// Fem egenskaper som inte ska tas bort:
//
// 1. ☠️ Bara transportläget lämnar modulen: status och en händelse per steg,
//    med tid och en egen svensk text. Avsändarens filial, ort, namn och
//    referens, kolli- och godsuppgifterna och Hellmanns sändningsnummer
//    stannar i svaret från Hellmann. Hellmanns detaljsida visar avsändaren,
//    och vår sida finns för att inte göra det.
// 2. Ett kollinummer (NVE, samma sak som SSCC) är 18 siffror med GS1:s
//    kontrollsiffra, eller samma sak med AI-prefixet 00 framför. Bara sådana
//    nummer frågas hos Hellmann. Formen är inte Hellmanns egen, men ett SSCC
//    är unikt i världen: känner Hellmann numret är det samma kolli. DHL och
//    PostNord har också kolli med formen, så anroparna frågar Hellmann först
//    när 17TRACK och de andra källorna saknar händelser för numret.
// 3. ☠️ En retur är inte levererad. Hellmann sätter DELIVERED också när en
//    retur kommit fram till avsändaren (returnShipmentOriginal), och deras
//    egen sida skriver då "Return".
// 4. Statusen kommer från roadStatusFilter när den finns, annars från det
//    senaste steget som nåtts. IN_CLARIFICATION (Hellmann utreder) blir en
//    avvikelse.
// 5. Tiderna lämnas som Hellmann skrev dem (ett tal blir ISO). Anroparen gör
//    dem till UTC med svenskVaggklocka, för Tyskland har samma tid som Sverige.
//    Ett datum utan klockslag (ÅÅÅÅ-MM-DD) räknas också: annars hade ett
//    levererat utan klockslag försvunnit. Svarets form är inte prövad mot en
//    riktig sändning (2026-12-13), och det är det billigaste att gardera.

/** Hellmanns publika road-API. */
export const HELLMANN_API = "https://public-road.tracking.hellmann.net/public/api/v1/road";

/** Status i samma form som 17TRACK-vägen, så att /sparning och pollen inte ser skillnad. */
export type HellmannStatus =
  | "InfoReceived"
  | "PickedUp"
  | "InTransit"
  | "OutForDelivery"
  | "Delivered"
  | "Exception"
  | "Returning";

export interface HellmannHandelse {
  /** Hellmanns tid, ISO, med eller utan tidszon. */
  tid: string;
  /** Svensk text. */
  text: string;
  /** Rubriken ovanför texten på /sparning. */
  etikett: string;
}

export interface HellmannSparning {
  status: HellmannStatus;
  /** Nyast först. */
  handelser: HellmannHandelse[];
}

/** GS1:s kontrollsiffra för de första 17 siffrorna i ett SSCC. */
function kontrollsiffra(sjutton: string): number {
  let summa = 0;
  for (let i = 0; i < sjutton.length; i++) {
    // Siffran närmast kontrollsiffran väger 3, nästa 1, och så vidare.
    const vikt = (sjutton.length - i) % 2 === 1 ? 3 : 1;
    summa += Number(sjutton[i]) * vikt;
  }
  return (10 - (summa % 10)) % 10;
}

/**
 * Kollinumret (18 siffror) när spårningsnumret har ett SSCC:s form, annars
 * null. Tar också emot formen med AI-prefixet 00 framför (20 siffror).
 */
export function hellmannKollinummer(sparningsnummer: string): string | null {
  const s = sparningsnummer.trim();
  const arton = /^\d{20}$/.test(s) && s.startsWith("00") ? s.slice(2) : s;
  if (!/^\d{18}$/.test(arton)) return null;
  if (/^0+$/.test(arton)) return null;
  return kontrollsiffra(arton.slice(0, 17)) === Number(arton[17]) ? arton : null;
}

/** Hellmanns sökning på ett kollinummer. */
export function hellmannSokUrl(kollinummer: string): string {
  return `${HELLMANN_API}/search?hps.collino=${encodeURIComponent(kollinummer)}`;
}

/**
 * Hellmann svarade inte: tidsgräns, 408, 429 eller 5xx. Ett annat 4xx (404 för
 * ett okänt nummer) är ett svar.
 */
export function hellmannSvaradeInte(httpStatus: number): boolean {
  return httpStatus === 408 || httpStatus === 429 || httpStatus >= 500;
}

type Obj = Record<string, unknown>;

function obj(v: unknown): Obj | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;
}

/**
 * En tid ur svaret: ISO-text som den är (också ett datum utan klockslag),
 * ett tal som ISO, annars null. Svarets form är inte prövad mot en riktig
 * sändning, så de vanliga avvikelserna tas om hand: mellanslag i stället för
 * T, tysk form (11.12.2026 08:37) och sekunder i stället för millisekunder.
 */
function tidAv(v: unknown): string | null {
  if (typeof v === "number" && Number.isFinite(v) && v > 0) return new Date(v < 1e11 ? v * 1000 : v).toISOString();
  if (typeof v !== "string") return null;
  let s = v.trim();
  const tysk = /^(\d{2})\.(\d{2})\.(\d{4})(?:,?\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (tysk) {
    const [, d, m, y, h, min, sek] = tysk;
    s = h ? `${y}-${m}-${d}T${h}:${min}:${sek ?? "00"}` : `${y}-${m}-${d}`;
  }
  s = s.replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/, "$1T$2");
  if (!/^\d{4}-\d{2}-\d{2}(?:$|T\d{2}:\d{2})/.test(s)) return null;
  return Number.isNaN(Date.parse(s)) ? null : s;
}

/** Ett datum utan klockslag (ÅÅÅÅ-MM-DD), som anroparen visar utan tid. */
export function hellmannDatumUtanTid(tid: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(tid);
}

/** Stegen i Hellmanns transportplan, i ordning. Flaggan säger att steget nåtts, datumet när. */
const STEG: ReadonlyArray<{
  flagga: string;
  datum: string;
  status: HellmannStatus;
  text: string;
  etikett: string;
}> = [
  {
    flagga: "shipmentInDb",
    datum: "shipmentInDbDate",
    status: "InfoReceived",
    text: "Sändningen är registrerad hos Hellmann.",
    etikett: "Registrerad",
  },
  {
    flagga: "shipmentWasTakenOverIcon",
    datum: "shipmentWasTakenOverIconDate",
    status: "PickedUp",
    text: "Hellmann har hämtat sändningen från EU-lagret.",
    etikett: "Hämtad",
  },
  {
    flagga: "shipmentOnRouteToDepotIcon",
    datum: "shipmentOnRouteToDepotIconDate",
    status: "InTransit",
    text: "Sändningen är på väg till Hellmanns terminal.",
    etikett: "På väg",
  },
  {
    flagga: "shipmentDischargedIcon",
    datum: "shipmentDischargedIconDate",
    status: "InTransit",
    text: "Sändningen har kommit fram till terminalen.",
    etikett: "Ankommen till terminal",
  },
  {
    flagga: "shipmentOnRouteToConsigneeIcon",
    datum: "shipmentOnRouteToConsigneeIconDate",
    status: "OutForDelivery",
    text: "Sändningen är ute för leverans.",
    etikett: "Ute för leverans",
  },
  {
    flagga: "shipmentDeliveredIcon",
    datum: "shipmentDeliveredIconDate",
    status: "Delivered",
    text: "Sändningen är levererad.",
    etikett: "Levererad",
  },
];

const RETUR = { text: "Sändningen är på väg tillbaka till avsändaren.", etikett: "Returneras" };

/** Sändningen ur svaret: objektet själv, eller det första i en lista. */
function sandningAv(svar: unknown): Obj | null {
  const kandidater = Array.isArray(svar) ? svar : [svar];
  for (const k of kandidater) {
    const o = obj(k);
    if (o && (obj(o.roadTransportPlanIcons) || typeof o.roadStatusFilter === "string")) return o;
  }
  return null;
}

/**
 * Transportläget ur Hellmanns svar, eller null när svaret inte är en
 * sändning. Släpper bara igenom status och händelser (egenskap 1).
 */
export function tolkaHellmannSvar(svar: unknown): HellmannSparning | null {
  const s = sandningAv(svar);
  if (!s) return null;
  const plan = obj(s.roadTransportPlanIcons) ?? {};
  const retur = Boolean(s.returnShipmentOriginal);

  const nadda = STEG.filter((st) => plan[st.flagga] === true || tidAv(plan[st.datum]) !== null);
  const steg: Array<{ ordning: number; handelse: HellmannHandelse }> = [];
  nadda.forEach((st, ordning) => {
    const tid = tidAv(plan[st.datum]);
    if (!tid) return;
    const handelse = retur && st.status === "Delivered" ? { tid, ...RETUR } : { tid, text: st.text, etikett: st.etikett };
    steg.push({ ordning, handelse });
  });
  // Nyast först. Två steg med samma tid (samma dag, när Hellmann bara anger
  // datum) står i transportplanens ordning: det senare steget först.
  steg.sort((a, b) => (Date.parse(b.handelse.tid) - Date.parse(a.handelse.tid)) || b.ordning - a.ordning);
  const handelser = steg.map((x) => x.handelse);

  const filter = String(s.roadStatusFilter ?? "").toUpperCase();
  const senaste = nadda.length > 0 ? nadda[nadda.length - 1].status : null;
  let status: HellmannStatus;
  if (filter === "DELIVERED") status = "Delivered";
  else if (filter === "IN_DELIVERY") status = "OutForDelivery";
  else if (filter === "IN_CLARIFICATION") status = "Exception";
  else status = senaste ?? "InfoReceived";
  if (retur && status === "Delivered") status = "Returning";

  if (!filter && nadda.length === 0) return null;
  return { status, handelser };
}
