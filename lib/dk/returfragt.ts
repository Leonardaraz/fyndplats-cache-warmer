// Returfrakten, som kunden betalar själv. Lagen kräver att kostnaden står före köpet
// när varan inte kan skickas tillbaka med posten (forbrugeraftaleloven § 8, nr. 12).
// Ren modul.
//
// Samma gränser som i Sverige (lib/retur-frakt.ts): saknas vikten eller längden
// räknas varan som stor, för en upplysning för mycket är aldrig fel.

import { PAKET_MAX_KG, PAKET_MAX_SIDA_CM } from "../retur-frakt.ts";
import type { Vararad } from "./katalog.ts";

/** Ungefär vad en stor vara kostar att skicka till returlagret i Tyskland, med moms.
 *  Samma spann som i Sverige, 500–5 000 svenska kronor, omräknat till danska. Prislistorna
 *  det bygger på står i lib/retur-frakt.ts. Lagen vill ha en ärlig högsta kostnad. */
export const STOR_RETUR = "400–3.500 kr.";

export const STOR_REGEL = `Varer, der er længere end ${PAKET_MAX_SIDA_CM} cm eller vejer mere end ${PAKET_MAX_KG} kg med emballage, kan ikke sendes som almindelig pakke.`;

const kendt = (n: number | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

export function erStor(p: Vararad["paket"]): boolean {
  return !kendt(p?.kg) || !kendt(p?.cm) || p.kg > PAKET_MAX_KG || p.cm > PAKET_MAX_SIDA_CM;
}

/** Meningen på varusidan och i kassan, eller null när varan går som vanlig pakke. */
export function returfragtFor(p: Vararad["paket"]): string | null {
  if (!erStor(p)) return null;
  return `Returnering: Varen er for stor til at blive sendt som almindelig pakke. Du bestiller og betaler selv transporten til vores returlager i Tyskland, og den koster cirka ${STOR_RETUR}`;
}
