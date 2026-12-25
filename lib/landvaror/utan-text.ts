// Varor som syns i den svenska butiken men saknar text på landets språk.
//
// En vara som publiceras i Sverige får ingen text för det andra landet av sig själv, och
// då finns den inte där. Ingenting felar, så det märks inte: 25 december 2026 saknades över
// tusen varor fast texterna troddes vara klara.
//
// Raden "undantag" i landets textsamling bär de åtta första tecknen i id:t för varor som
// har lagts åt sidan med flit, till exempel leksaker som kräver varningar på språket.
//
// ☠️ BUTIKENS EGEN SYNLIGHET GÄLLER, inte registrets `draftStatus`. Samma dag syntes drygt
// trehundra varor i butiken som registret kallade ogranskade.

import { assertNever } from "@/lib/assert-never";
import type { ProductMappingRecord } from "@/lib/store";
import { mappingSupplier } from "@/lib/store/supplier";

type Rad = Pick<ProductMappingRecord, "wixProductId" | "supplier" | "supplierProductId">;

export interface UtanTextDeps {
  mappningar: () => Promise<readonly Rad[]>;
  /** Vilka av varorna som syns i den svenska butiken. */
  synliga: (ids: string[]) => Promise<ReadonlySet<string>>;
}

/** AliExpress stannar i Sverige (Leonard 2026-12-24). */
function saljsILandet(m: Rad): boolean {
  const leverantor = mappingSupplier(m);
  switch (leverantor) {
    case "aosom":
    case "vevor":
      return true;
    case "aliexpress":
    case "okand":
      return false;
    default:
      return assertNever(leverantor, "leverantör");
  }
}

export async function varorUtanText(
  har: { texter: Iterable<string>; byggda: Iterable<string>; undantag: string },
  deps: UtanTextDeps,
): Promise<string[]> {
  const korta = new Set(har.undantag.split(/\s+/).filter(Boolean));
  for (const t of har.texter) if (t.startsWith("n_")) korta.add(t.slice(2));
  const byggda = new Set(har.byggda);
  const ids = (await deps.mappningar())
    .filter((m) => m.wixProductId && saljsILandet(m) && !byggda.has(m.wixProductId) && !korta.has(m.wixProductId.slice(0, 8)))
    .map((m) => m.wixProductId);
  if (!ids.length) return [];
  const synliga = await deps.synliga(ids);
  // Ett id ingen frågade efter betyder att filtret inte bet, och då säger svaret inget om de här.
  const fragade = new Set(ids);
  for (const id of synliga) if (!fragade.has(id)) throw new Error("svaret gällde varor vi inte frågade efter");
  return ids.filter((id) => synliga.has(id));
}
