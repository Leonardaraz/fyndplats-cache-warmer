// lib/leveransdatum.ts
// "ons 14 – mån 19 oktober": leveransintervallet som produktsidan
// (components/delivery-estimate.tsx) och varukorgen (components/cart.tsx)
// visar. En definition, så att de två aldrig visar olika datum för samma köp.
//
// Räknas i WEBBLÄSAREN, aldrig på servern: sidorna är ISR-cachade, och ett
// serverberäknat datum hade frusit i cachen och visat fel datum dagar senare.
//
// Dagarna skickas in (DELIVERY_MIN_DAYS/DELIVERY_MAX_DAYS i lib/shipping.ts)
// i stället för att importeras: filen har inga importer alls, så att den går
// att köra direkt i testerna (node --test löser inte importer utan filändelse).

// Röda dagar med fast datum, och julafton och nyårsafton, som är lediga som
// röda dagar. "månad-dag" utan nollor.
const FASTA_HELGDAGAR = new Set(["1-1", "1-6", "5-1", "6-6", "12-24", "12-25", "12-26", "12-31"]);

// Påskdagen (gregorianska kalendern, Meeus/Jones/Butcher). Räknas ut, så att
// listan aldrig blir gammal.
function paskdagen(ar: number): Date {
  const a = ar % 19;
  const b = Math.floor(ar / 100);
  const c = ar % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const s = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
  return new Date(ar, Math.floor(s / 31) - 1, (s % 31) + 1);
}

/** En vardag då det är ledigt i Sverige. Lördag och söndag sköter addBusinessDays. */
export function arHelgdag(d: Date): boolean {
  if (FASTA_HELGDAGAR.has(`${d.getMonth() + 1}-${d.getDate()}`)) return true;
  // Midsommarafton: fredagen mellan 19 och 25 juni.
  if (d.getMonth() === 5 && d.getDay() === 5 && d.getDate() >= 19 && d.getDate() <= 25) return true;
  // Långfredagen, annandag påsk och Kristi himmelsfärdsdag.
  const pask = paskdagen(d.getFullYear());
  return [-2, 1, 39].some((n) => {
    const h = new Date(pask.getFullYear(), pask.getMonth(), pask.getDate() + n);
    return h.getMonth() === d.getMonth() && h.getDate() === d.getDate();
  });
}

// Lägg n arbetsdagar till ett datum. Lördagar, söndagar och svenska helgdagar
// hoppas över (sedan 2026-12-22: före det räknades juldagarna som arbetsdagar).
export function addBusinessDays(from: Date, n: number): Date {
  const d = new Date(from);
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6 && !arHelgdag(d)) added++; // 0 = söndag, 6 = lördag
  }
  return d;
}

/** Månaden i hela ord, eller "short" ("dec") där raden är smal. */
export type Manadsform = "long" | "short";

export function formatRange(a: Date, b: Date, manad: Manadsform = "long"): string {
  // Kort veckodag ("tis", "fre") för konkretion. Vissa ICU-versioner lägger en
  // punkt ("tis.") — strippa den defensivt så det alltid blir rent.
  const wd = (d: Date) => d.toLocaleDateString("sv-SE", { weekday: "short" }).replace(".", "");
  const sameMonth = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
  if (sameMonth) {
    // "tis 6 – fre 10 juli"
    const month = b.toLocaleDateString("sv-SE", { month: manad }).replace(".", "");
    return `${wd(a)} ${a.getDate()} – ${wd(b)} ${b.getDate()} ${month}`;
  }
  // "tis 29 juni – fre 3 juli"
  const f = (d: Date) => `${wd(d)} ${d.toLocaleDateString("sv-SE", { day: "numeric", month: manad }).replace(".", "")}`;
  return `${f(a)} – ${f(b)}`;
}

/** Leveransintervallet för en beställning lagd `nu`. */
export function leveransIntervall(nu: Date, minDagar: number, maxDagar: number, manad: Manadsform = "long"): string {
  return formatRange(addBusinessDays(nu, minDagar), addBusinessDays(nu, maxDagar), manad);
}

/**
 * Samma intervall för en given dag ("2026-10-09"), till servern. Där är klockan
 * UTC, och butikens dygn börjar en eller två timmar tidigare, så anroparen
 * skickar in den svenska dagen (idagISO i lib/price-history.ts). Dagen läses
 * som lokal middag, så att veckodag och datum blir samma i alla tidszoner.
 * Null när dagen inte går att läsa.
 */
export function leveransIntervallForDag(isoDag: string, minDagar: number, maxDagar: number): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDag);
  if (!m) return null;
  const dag = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  if (dag.getDate() !== Number(m[3])) return null; // 2026-02-31 o.d.
  return leveransIntervall(dag, minDagar, maxDagar);
}
