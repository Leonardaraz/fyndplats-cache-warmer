// Mellandagsrean (Leonard 2026-12-25: "fixa på svenska sidan att under mellandagarna så har
// den mellandagsrea design gör den 10/10").
//
// Utseendet är ett säsongstema som de andra (lib/sasongstema.ts, app/sasongstema.css). Det här
// temat säger dessutom "rea", och det får det bara göra när varor verkligen är nedsatta. Därför
// lägger servern in reans delar (antalet, tre nedsatta varor i toppen och raden under) med
// riktiga tal, och bara när tillräckligt många varor är rejält sänkta (REJAL_SANKNING). De är dolda utan temat
// (.mr-bara i globals.css), så en sida som ligger kvar i cachen efter sista dagen visar
// butiken som vanligt.
//
// ☠️ INGET SLUTDATUM OCH INGET "UPP TILL". Varje varas sänkning börjar och slutar för sig, så
// ett datum eller en högsta rabatt hade blivit ett löfte som inte stämmer.
//
// Ren modul utan importer, som lib/rea.ts: temat kommer utifrån (aktivtTema i lib/sasongstema.ts).

/**
 * ☠️ Så många procent måste priset ha sänkts för att varan ska räknas till rean. 17 § marknads-
 * föringslagen: "rea" får bara användas när priserna är väsentligt lägre än de normala. Lagen har
 * ingen gräns i procent (prop. 1994/95:123 s. 169: från fall till fall), och den 25 december var
 * 210 av 304 nedsatta varor sänkta med 5–9 %. De har lägre pris, men de är ingen rea.
 */
export const REJAL_SANKNING = 15;

/** Färre reavaror än så här, och butiken kallar det inte rea. Startsidan visar tolv. */
export const MINST_NEDSATTA = 12;

/** Varorna som helst får stå i toppen. En som inte är nedsatt längre hoppas över. */
export const REA_FORST: readonly string[] = [
  "baddsoffa-utdragbar-badd-forvaringskorg-armstodsfickor-morkgra",
  "snurrfatolj-beige-linnelook-svart-stalram-vridbar",
  "konstvaxt-cypress-90-cm-set-om-tva-kruka-cementfot",
  "matgrupp-bord-80-cm-stoppade-stolar",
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

const sankning = (p: Reavara): number => (p.onSale && p.inStock ? (procentNed(p.priceNum, p.originalPriceNum) ?? 0) : 0);

/** Varorna som får kallas rea: i lager och rejält sänkta. */
export const iRean = <T extends Reavara>(varor: readonly T[]): T[] => varor.filter((p) => sankning(p) >= REJAL_SANKNING);

const storstForst = <T extends Reavara>(varor: readonly T[]): T[] => iRean(varor).sort((a, b) => sankning(b) - sankning(a));

/** Rea-sidans ordning under rean: reavarorna först, sedan resten i sin vanliga ordning. */
export function rejaltForst<T extends Reavara>(varor: readonly T[]): T[] {
  const forst = storstForst(varor);
  const med = new Set(forst);
  return [...forst, ...varor.filter((p) => !med.has(p))];
}

/** Störst sänkning först, en vara per avdelning innan någon avdelning får två. */
export function valjReavaror<T extends Reavara>(varor: readonly T[], antal: number, avdelning: (p: T) => string, forst: readonly string[] = []): T[] {
  const kandidater = storstForst(varor);
  const utvalda = forst.flatMap((slug) => kandidater.find((p) => p.slug === slug) ?? []);
  const kvar = kandidater.filter((p) => !utvalda.includes(p));
  const ut = utvalda.slice(0, antal);
  while (ut.length < antal && kvar.length) {
    const minst = Math.min(...kvar.map((p) => ut.filter((q) => avdelning(q) === avdelning(p)).length));
    ut.push(...kvar.splice(kvar.findIndex((p) => ut.filter((q) => avdelning(q) === avdelning(p)).length === minst), 1));
  }
  return ut;
}

/** Rea-sidans ingress under rean. */
export const reanLede = (rejala: number, alla: number): string =>
  `${kortAntal(rejala)} är sänkta med minst ${REJAL_SANKNING}\u00a0%${alla > rejala ? `, och de står först. Sedan kommer ${kortAntal(alla - rejala)} till med lägre pris.` : "."}`;

/** "304 varor". Talet är exakt: det räknas om med sidan varje timme. */
export const kortAntal = (antal: number): string => `${String(antal).replace(/\B(?=(\d{3})+$)/g, "\u00a0")} varor`;
