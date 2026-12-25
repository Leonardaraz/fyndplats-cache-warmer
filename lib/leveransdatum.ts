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

// Lägg n arbetsdagar till ett datum. Bara lördagar och söndagar hoppas över:
// röda dagar räknas som vanliga vardagar (Leonard 2026-12-25).
export function addBusinessDays(from: Date, n: number): Date {
  const d = new Date(from);
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) added++; // 0 = söndag, 6 = lördag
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
