// lib/jobb.ts
//
// Vilka jobb varje land kör.
//
// Alla Vercel-projekt som byggs ur den här koden får samma scheman ur vercel.json.
// Utan en spärr hade ett andra projekt kört samma jobb en gång till: dubbla mejl om
// kundvagnar och paket, dubbla rapporter och dubbla återbetalningar.
//
// Därför frågar varje jobb i app/api/cron först `jobbstopp` med sitt eget namn.
// Sverige kör alla. Ett annat land kör bara det som står i listan, så ett nytt jobb
// är avstängt där tills någon har lagt till det. jobb.test.ts laddar varje jobb som
// ett annat lands bygge och kontrollerar att inget ringer ut.

import { LAND, type Landskod } from "./land.ts";

export const JOBB_PER_LAND: Record<Landskod, "alla" | readonly string[]> = {
  SE: "alla",
  DK: [],
};

export function korsJobbet(namn: string, land: Landskod = LAND.kod): boolean {
  const lista = JOBB_PER_LAND[land];
  return lista === "alla" || lista.includes(namn);
}

/** Svaret när jobbet inte körs i landet, annars null. 200: ett hoppat jobb är inget fel. */
export function jobbstopp(namn: string): Response | null {
  if (korsJobbet(namn)) return null;
  return Response.json({ ok: true, hoppad: "jobbet körs inte i den här butiken" });
}
