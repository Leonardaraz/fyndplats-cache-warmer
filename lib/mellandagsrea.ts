// Mellandagsrean (Leonard 2026-12-25: "fixa på svenska sidan att under mellandagarna så har
// den mellandagsrea design gör den 10/10").
//
// Utseendet är ett säsongstema som de andra (lib/sasongstema.ts, app/sasongstema.css). Det här
// temat säger dessutom "rea", och det får det bara göra när varor verkligen är nedsatta. Därför
// lägger servern in reans delar (antalet, tre nedsatta varor i toppen och raden under) med
// riktiga tal, och bara när tillräckligt många varor är nedsatta. De är dolda utan temat
// (.mr-bara i globals.css), så en sida som ligger kvar i cachen efter sista dagen visar
// butiken som vanligt.
//
// ☠️ INGET SLUTDATUM OCH INGET "UPP TILL". Varje varas sänkning börjar och slutar för sig, så
// ett datum eller en högsta rabatt hade blivit ett löfte som inte stämmer.
//
// Ren modul utan importer, som lib/rea.ts: temat kommer utifrån (aktivtTema i lib/sasongstema.ts).

/** Färre nedsatta varor än så här, och butiken kallar det inte rea. */
export const MINST_NEDSATTA = 24;

/** Varorna som helst får stå i toppen. En som inte är nedsatt längre hoppas över. */
export const REA_FORST: readonly string[] = [
  "elkamin-omramning-96-cm-rak",
  "matgrupp-bord-80-cm-stoppade-stolar",
  "smalt-konsolbord-laddstation-160-cm",
  "klostrad-naturfiber-grotta-mysbadd-stege",
];

export interface Reavara {
  slug: string;
  onSale?: boolean;
  inStock?: boolean;
  priceNum?: number;
  /** 30-dagarspriset. */
  originalPriceNum?: number;
}

/** Om startsidan ska bära rean. En förhandsvisning gör det alltid, så att den går att se i förväg. */
export function reaPagar(tema: string | null, antal: number, prov: boolean): boolean {
  return antal >= MINST_NEDSATTA && (prov || tema === "mellandagsrea");
}

/** Sänkningen i hela procent av 30-dagarspriset, avrundat nedåt. */
export function procentNed(pris: number | undefined, tidigare: number | undefined): number | null {
  if (!pris || !tidigare || !(tidigare > pris)) return null;
  const procent = Math.floor(((tidigare - pris) * 100) / tidigare);
  return procent >= 1 ? procent : null;
}

/** Störst sänkning först, en vara per avdelning innan någon avdelning får två. */
export function valjReavaror<T extends Reavara>(varor: readonly T[], antal: number, avdelning: (p: T) => string, forst: readonly string[] = []): T[] {
  const sankning = (p: T) => (p.onSale && p.inStock ? (procentNed(p.priceNum, p.originalPriceNum) ?? 0) : 0);
  const kandidater = varor.filter((p) => sankning(p) > 0).sort((a, b) => sankning(b) - sankning(a));
  const utvalda = forst.flatMap((slug) => kandidater.find((p) => p.slug === slug) ?? []);
  const kvar = kandidater.filter((p) => !utvalda.includes(p));
  const ut = utvalda.slice(0, antal);
  while (ut.length < antal && kvar.length) {
    const minst = Math.min(...kvar.map((p) => ut.filter((q) => avdelning(q) === avdelning(p)).length));
    ut.push(...kvar.splice(kvar.findIndex((p) => ut.filter((q) => avdelning(q) === avdelning(p)).length === minst), 1));
  }
  return ut;
}

/** "304 varor". Talet är exakt: det räknas om med sidan varje timme. */
export const kortAntal = (antal: number): string => `${String(antal).replace(/\B(?=(\d{3})+$)/g, "\u00a0")} varor`;
