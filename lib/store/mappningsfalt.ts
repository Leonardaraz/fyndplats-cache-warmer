// Läsningar av mappningstabellen som inte behöver hela rader (2026-12-16).
//
// Fyra adminsidor läste hela FyndplatsMappings för att använda några fält:
// 20 532 rader i 42 anrop, 27,4 MB och 19,0 sekunder (mätt mot Wix
// 2026-12-16). Prissättningen läste allt för fem exempel och källuppslaget
// allt för att hitta en SKU.
//
// Uppmätt samma dag, bara läsning:
//  - Med `fields` svarar Wix med bara de fälten och `_id`. `variants` kommer
//    hel, med `landedCostSek`, `grossSek` och `sku` (210 av 210 varianter).
//  - Samma ordning som hela rader: de första 100 raderna var desamma.
//  - Tiden går åt till anropen, inte till storleken. Tre fält och 1 000 rader
//    per anrop: 21 anrop och 11,0 sekunder för hela tabellen.
//  - Wix söker i varianterna: `variants.sku` med `$startsWith` hittade raden,
//    också när SKU:n satt på en senare variant än den första.
//  - `$startsWith` på `variants.sku` struntar i stora och små bokstäver, `$eq`
//    gör det inte (1 träff exakt, 0 med versaler, 0 med gemener).

import type { ProductMappingRecord } from "./index";

/** En mappningsrad med bara de uppräknade fälten och `wixProductId`, som Wix svarar med `fields`. */
export type MappningFalt<K extends keyof ProductMappingRecord> = Pick<ProductMappingRecord, K | "wixProductId">;

/** Plockar fälten ur en hel rad. Ett fält som saknas på raden saknas i svaret, som hos Wix. */
export function valjFalt<K extends keyof ProductMappingRecord>(
  m: ProductMappingRecord,
  falt: readonly K[],
): MappningFalt<K> {
  const ut: Record<string, unknown> = { wixProductId: m.wixProductId };
  for (const k of falt) {
    if (m[k] !== undefined) ut[k] = m[k];
  }
  return ut as MappningFalt<K>;
}

/** Fälten som skickas till Wix: de uppräknade och `wixProductId`, en gång var. */
export function faltForWix(falt: readonly (keyof ProductMappingRecord)[]): string[] {
  return [...new Set<string>(["wixProductId", ...falt])];
}

/**
 * Källuppslagets jämförelse, oförändrad: hela SKU:n, stora och små bokstäver
 * lika. En tom SKU hittar ingenting.
 */
export function harSku(m: { variants?: { sku?: string }[] }, sku: string): boolean {
  const sokt = sku.toLowerCase();
  if (sokt === "") return false;
  return (m.variants ?? []).some((v) => (v.sku ?? "").toLowerCase() === sokt);
}

/** Fälten SKU-sökningen läser: källuppslaget behöver id, titel och varianterna att jämföra. */
export const SKU_FALT = ["seoTitle", "variants"] as const;

/**
 * Wix-filtret för en SKU. `$startsWith` för att den struntar i stora och små
 * bokstäver. Den ger också rader där en SKU bara BÖRJAR med den sökta, och dem
 * gallrar `harSku` bort efteråt.
 */
export function skuFilterWix(sku: string): Record<string, unknown> {
  return { "variants.sku": { $startsWith: sku } };
}
