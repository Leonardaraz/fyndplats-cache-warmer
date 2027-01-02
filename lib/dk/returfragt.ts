// Returfrakten, som kunden betalar själv. Lagen kräver att kostnaden står före köpet
// när varan inte kan skickas tillbaka med posten (forbrugeraftaleloven § 8, nr. 12).
// Ren modul.
//
// Samma gränser som i Sverige (lib/retur-frakt.ts). Saknas vikten eller längden står
// det vad som gäller för en stor vara och vad det kostar, men inte att varan är stor.

import { PAKET_MAX_KG, PAKET_MAX_SIDA_CM } from "../retur-frakt.ts";
import type { Vararad } from "./katalog.ts";

/** Ungefär vad en stor vara kostar att skicka till returlagret i Tyskland, med moms.
 *  Samma spann som i Sverige, 500–5 000 svenska kronor, omräknat till danska. Prislistorna
 *  det bygger på står i lib/retur-frakt.ts. Lagen vill ha en ärlig högsta kostnad. */
export const STOR_RETUR = "400–3.500 kr.";

export const STOR_REGEL = `Varer, der er længere end ${PAKET_MAX_SIDA_CM} cm eller vejer mere end ${PAKET_MAX_KG} kg med emballage, kan ikke sendes som almindelig pakke.`;

const kendt = (n: number | undefined): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

export type Returslags = "pakke" | "stor" | "ukendt";

/** Er varen stor, almindelig, eller mangler der et mål? Et ukendt mål er ikke det samme som en stor vare. */
export function returslags(p: Vararad["paket"]): Returslags {
  const kg = p?.kg;
  const cm = p?.cm;
  if ((kendt(kg) && kg > PAKET_MAX_KG) || (kendt(cm) && cm > PAKET_MAX_SIDA_CM)) return "stor";
  return kendt(kg) && kendt(cm) ? "pakke" : "ukendt";
}

const GRAENSE = `med emballage længere end ${PAKET_MAX_SIDA_CM} cm eller tungere end ${PAKET_MAX_KG} kg, kan den ikke sendes som almindelig pakke`;

/** Meningen på varusidan, eller null när varan går som vanlig pakke. */
export function returfragtFor(p: Vararad["paket"]): string | null {
  const slags = returslags(p);
  if (slags === "pakke") return null;
  if (slags === "ukendt") return `Returnering: Er varen ${GRAENSE}. Så bestiller og betaler du selv transporten til vores returlager i EU, og den koster cirka ${STOR_RETUR}`;
  return `Returnering: Varen er for stor til at blive sendt som almindelig pakke. Du bestiller og betaler selv transporten til vores returlager i EU, og den koster cirka ${STOR_RETUR}`;
}

/** Meningen i kassan: de stora varorna vid namn, och priset en gång. */
export function returfragtIKassen(rader: readonly { namn: string; retur?: "stor" | "ukendt" }[]): string | null {
  const store = rader.filter((r) => r.retur === "stor");
  const ukendt = rader.some((r) => r.retur === "ukendt");
  if (!store.length && !ukendt) return null;
  const pris = `transporten til vores returlager i EU koster cirka ${STOR_RETUR}`;
  const hvem = store.length < rader.length ? store.map((r) => r.namn).join(" og ") : store.length > 1 ? "Varerne" : "Varen";
  const om = store.length ? `${hvem} er for ${store.length > 1 ? "store" : "stor"} til almindelig pakke, og ${pris}` : `Er en vare ${GRAENSE}, og ${pris}`;
  return `Fortryder du, betaler du selv returfragten. ${om}`;
}
