// Menyns träd: avdelningarna och deras kategorier, med danska namn och adresser.
// Ren modul.

import type { Katalog, Kort } from "./katalog.ts";
import { MENUVALG, type Menuvalg } from "./menubilleder.ts";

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

/**
 * Bilden för varje menypunkt: adress → bildens fil. Valen står i menubilleder.ts.
 * Avdelningarna tar sina egna först. Sedan väljer kategorierna, den med minst varor
 * först, så att en liten inte blir utan för att en stor tog dess enda vara. Sist temana
 * och de avdelningar som inte har något eget val.
 */
export function menyBilder(k: Pick<Katalog, "listor" | "varor" | "kategorier">, valg: Menuvalg = { afdelinger: {}, gode: [] }): Record<string, string> {
  const ut: Record<string, string> = {};
  const tagna = new Set<string>();
  const tag = (id: string, kort: Kort | undefined) => {
    if (!kort?.bild) return;
    tagna.add(kort.bild.id);
    ut[id] = kort.bild.id;
  };
  const svensk = (x: Kort) => k.varor.get(x.id)?.svenskAdress ?? "";
  for (const [id, adress] of Object.entries(valg.afdelinger)) tag(id, k.listor.get(id)?.find((x) => x.iLager && svensk(x) === adress));
  const sist = (id: string) => (k.kategorier.get(id)?.avdelning ? 0 : 1);
  const resten = [...k.listor].filter(([id]) => !ut[id]).sort(([a, x], [b, y]) => sist(a) - sist(b) || x.length - y.length);
  for (const [id, lista] of resten) {
    const ledig = (x: Kort) => Boolean(x.bild) && !tagna.has(x.bild!.id);
    const gott = valg.gode.map((s) => lista.find((x) => x.iLager && ledig(x) && s.has(svensk(x)))).find(Boolean);
    tag(id, gott ?? lista.find(ledig) ?? lista.find((x) => x.bild));
  }
  return ut;
}

const minne = new WeakMap<object, Record<string, string>>();
/** Menyns bilder, också till knapparna på kategorisidorna. Räknas en gång per inläst katalog. */
export function kategoribilleder(k: Parameters<typeof menyBilder>[0]): Record<string, string> {
  const fanns = minne.get(k);
  if (fanns) return fanns;
  const nya = menyBilder(k, MENUVALG);
  minne.set(k, nya);
  return nya;
}
