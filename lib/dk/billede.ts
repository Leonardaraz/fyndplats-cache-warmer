// Bildens adress i Wix. Ren modul.
//
// Storleken väljs av butikens laddare (lib/image-loader.ts) per bredd i srcset.

import type { Bild } from "./katalog.ts";

export const bildAdress = (b: Pick<Bild, "id">): string => `https://static.wixstatic.com/media/${b.id}`;

/** En färdig storlek, för mejl, delningsbilder och flöden där ingen srcset finns. */
export const bildIStorlek = (b: Pick<Bild, "id">, px: number): string =>
  `${bildAdress(b)}/v1/fit/w_${px},h_${px},al_c,q_85/${encodeURIComponent(b.id)}`;

/** Bildens text för den som inte ser den. Första bilden är varan, resten räknas. */
export function bildtekst(namn: string, plats: number, antal: number, alt?: string): string {
  if (alt) return alt;
  return plats === 0 ? namn : `${namn}, billede ${plats + 1} af ${antal}`;
}
