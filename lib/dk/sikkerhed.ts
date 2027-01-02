// Producenten på varans säkerhetsflik. Namnet och adressen kommer från motorn vid
// körning (samma källa som den svenska fliken, lib/gpsr.ts), aldrig ur källkoden.
// Säkerhetsraderna är varans egna, på danska.

import { getGpsr } from "../gpsr";

export interface Producent {
  navn: string;
  linjer: string[];
  mejl: string;
}

export async function hamtaProducent(id: string): Promise<Producent | null> {
  const a = (await getGpsr(id))?.ansvarig;
  if (!a) return null;
  const by = [a.postnummer, a.ort].filter(Boolean).join(" ");
  return { navn: a.namn, linjer: [a.gata, [by, a.land].filter(Boolean).join(", ")], mejl: a.epost };
}

export const BRUGSANVISNING = "Læs brugsanvisningen, før du samler og bruger varen, og gem den.";
