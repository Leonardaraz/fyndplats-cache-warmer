// En vara som syns i butiken ska stå som publicerad i varuregistret.
//
// Poleringen publicerar varan i Wix och stämplar sedan raden. Uteblir stämpeln står raden
// kvar som `pending_review` fast varan går att köpa, och ingenting felar. Läsaren går på
// stämpeln (prioritet.ts): lagret läses då en gång om dygnet i stället för var fjärde timme,
// och en slutsåld vara kan säljas i upp till ett dygn. 2026-12-25 gällde det 318 varor.
//
// Ordervakten läser redan synligheten för varje VEVOR-vara en gång om dygnet, så rättelsen
// kostar bara skrivningarna.
//
// ☠️ BARA `draftStatus` OCH `reviewedAt` SKRIVS. `needsAiPolish` rörs inte: en vara kan ha
// blivit synlig utan att vara polerad (docs/claude/05-aosom-synken/13-variantsinfo-patch-
// publicerar.md), och då ska den stå kvar i poleringens kö.

import type { ProductMappingRecord } from "@/lib/store";
import type { Patchutfall } from "@/lib/db/wix-data-klient";

/** Så många skrivningar i luften: hundratals rader första gången, sedan en handfull. */
const SAMTIDIGT = 10;

/**
 * Wix-id för de synliga raderna som väntar på en granskning som redan är gjord. `hinder` är
 * varorna som inte får vara publicerade. De ska larma i vakten, inte bli godkända här.
 */
export function ostamplade(synliga: readonly ProductMappingRecord[], hinder: { has: (id: string) => boolean }): string[] {
  return synliga.filter((m) => m.draftStatus === "pending_review" && !hinder.has(m.wixProductId)).map((m) => m.wixProductId);
}

export async function stamplaSynliga(
  ids: readonly string[],
  stampla: (wixProductId: string) => Promise<Patchutfall>,
): Promise<{ stamplade: number; fel: number }> {
  const svar = { stamplade: 0, fel: 0 };
  for (let i = 0; i < ids.length; i += SAMTIDIGT) {
    for (const u of await Promise.allSettled(ids.slice(i, i + SAMTIDIGT).map(stampla))) {
      if (u.status === "rejected") svar.fel++;
      else if (u.value === "applied") svar.stamplade++;
    }
  }
  return svar;
}
