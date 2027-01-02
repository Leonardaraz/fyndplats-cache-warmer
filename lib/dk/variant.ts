// Valen på varusidan: vilken variant som är vald och vilka bilder den visar. Ren modul.

import type { Val, Variant } from "./katalog.ts";

type Lager = (id: string) => number;

export function startVariant(varianter: Variant[], lager: Lager, onskad?: string | null): Variant {
  return varianter.find((v) => v.id === onskad) ?? varianter.find((v) => lager(v.id) > 0) ?? varianter[0];
}

/** Varianten när kunden byter värde på en axel. Finns inte kombinationen tas den första med värdet. */
export function findVariant(varianter: Variant[], valda: string[], axel: number, vaerdi: string): Variant | undefined {
  const onskat = valda.map((v, i) => (i === axel ? vaerdi : v));
  return varianter.find((v) => v.val.every((x, i) => x === onskat[i])) ?? varianter.find((v) => v.val[axel] === vaerdi);
}

export function vaerdiStatus(varianter: Variant[], valda: string[], axel: number, vaerdi: string, lager: Lager): "ok" | "udsolgt" | "findes ikke" {
  const onskat = valda.map((v, i) => (i === axel ? vaerdi : v));
  const v = varianter.find((x) => x.val.every((y, i) => y === onskat[i]));
  return !v ? "findes ikke" : lager(v.id) > 0 ? "ok" : "udsolgt";
}

/** Bildernas platser för de valda värdena: värdets egna bilder och de som inget värde äger. */
export function billederFor(antal: number, val: Val[], valda: string[]): number[] {
  const alla = Array.from({ length: antal }, (_, i) => i);
  const agda = new Set<number>();
  const egna = new Set<number>();
  val.forEach((axel, i) => {
    for (const v of axel.varden) {
      for (const b of v.bilder ?? []) {
        agda.add(b);
        if (v.namn === valda[i]) egna.add(b);
      }
    }
  });
  const ut = egna.size ? alla.filter((i) => egna.has(i) || !agda.has(i)) : alla;
  return ut.length ? ut : alla;
}
