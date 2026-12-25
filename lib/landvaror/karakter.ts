// Tillverkarens eget snittbetyg, till ett annat lands butik.
//
// ☠️ ALDRIG SNITTET AV VÅRA EGNA RECENSIONER. Importen tar bort omdömen under tre
// stjärnor (lib/import/review-import.ts), så snittet av dem som är kvar är ett urval.
// Danska riktlinjer förbjuder att välja ut omdömen efter om de är bra eller dåliga.
// Tillverkarens tal bygger på alla köpares röster, också de låga.

import { artikelbild } from "@/lib/aosom/artiklar";
import { assertNever } from "@/lib/assert-never";
import type { ProductMappingRecord } from "@/lib/store";
import { mappingSupplier } from "@/lib/store/supplier";
import { SYNKPROFILER } from "@/lib/sync/leverantorsrad";
import type { VevorBetyg } from "@/lib/vevor/sida";

export interface Karakter {
  snit: number;
  /** Antalet omdömen bakom snittet. */
  antal: number;
}

function rimlig(snit: unknown, antal: unknown): Karakter | undefined {
  if (typeof snit !== "number" || !(snit >= 1 && snit <= 5)) return undefined;
  if (typeof antal !== "number" || !Number.isInteger(antal) || antal < 1) return undefined;
  return { snit, antal };
}

/** En färgsida har en artikel per färg, och de kan ha var sitt betyg. */
function artiklar(m: ProductMappingRecord): string[] {
  const bild = artikelbild(m, SYNKPROFILER.vevor.prefix);
  if (bild.typ === "flera") return bild.varianter.map((v) => v.artikel);
  return bild.typ === "en" && bild.artikel ? [bild.artikel] : [];
}

/** Artiklarna vars avläsning bär betyget. */
export const vevorArtiklar = (mappningar: readonly ProductMappingRecord[]): string[] => [
  ...new Set(mappningar.filter((m) => mappingSupplier(m) === "vevor").flatMap(artiklar)),
];

export function karakterAv(m: ProductMappingRecord, vevor: ReadonlyMap<string, VevorBetyg | null | undefined>): Karakter | undefined {
  const leverantor = mappingSupplier(m);
  switch (leverantor) {
    case "aosom":
      return rimlig(m.aosomRating, m.aosomReviewCount);
    case "vevor":
      return artiklar(m).flatMap((a) => rimlig(vevor.get(a)?.snitt, vevor.get(a)?.antal) ?? []).sort((a, b) => b.antal - a.antal)[0];
    case "aliexpress":
    case "okand":
      return undefined;
    default:
      return assertNever(leverantor, "leverantör");
  }
}
