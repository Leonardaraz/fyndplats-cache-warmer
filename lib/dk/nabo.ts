// Forrige og næste vare i kategorien, i samme rækkefølge som kategorisiden. Ren modul.
import type { Kort } from "./katalog.ts";

export interface Naboer {
  forrige?: Kort;
  naeste?: Kort;
  /** Varens plads i rækken. null, når den selv er udsolgt. */
  plads: number | null;
  antal: number;
}

/** Udsolgte varer springes over, så pilene altid fører til noget, der kan købes. */
export function naboer(liste: Kort[], id: string): Naboer {
  const kan = liste.filter((k) => k.iLager);
  const i = kan.findIndex((k) => k.id === id);
  const forrige = i > 0 ? kan[i - 1] : undefined;
  // En udsolgt vare står uden for rækken: pilen fører så til den første.
  const naeste = kan[i + 1];
  return { ...(forrige ? { forrige } : {}), ...(naeste ? { naeste } : {}), plads: i < 0 ? null : i + 1, antal: kan.length };
}
