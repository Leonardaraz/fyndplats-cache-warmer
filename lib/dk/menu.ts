// Menyns träd: avdelningarna och deras kategorier, med danska namn och adresser.
// Ren modul.

import type { Katalog } from "./katalog.ts";

export interface Menypunkt {
  adresse: string;
  navn: string;
}
export type Menyavdelning = Menypunkt & { kategorier: Menypunkt[] };

/** Bara kategorier med minst en vara att visa. En avdelning utan kategorier utgår. */
export function menyAv(k: Pick<Katalog, "avdelningar" | "listor">): Menyavdelning[] {
  const harVaror = (id: string) => (k.listor.get(id)?.length ?? 0) > 0;
  return k.avdelningar
    .map((a) => ({
      adresse: a._id,
      navn: a.namn,
      kategorier: a.kategorier.filter((x) => harVaror(x._id)).map((x) => ({ adresse: x._id, navn: x.namn })),
    }))
    .filter((a) => a.kategorier.length > 0);
}

/** Bilden för varje menypunkt: den första varan i lager. adress → bildens fil. */
export function menyBilder(k: Pick<Katalog, "listor">): Record<string, string> {
  const ut: Record<string, string> = {};
  const tagna = new Set<string>();
  for (const [id, lista] of k.listor) {
    // Avdelningen och dess första kategori börjar annars med samma foto.
    const kort = lista.find((x) => x.bild && !tagna.has(x.bild.id)) ?? lista.find((x) => x.bild);
    if (!kort?.bild) continue;
    tagna.add(kort.bild.id);
    ut[id] = kort.bild.id;
  }
  return ut;
}
