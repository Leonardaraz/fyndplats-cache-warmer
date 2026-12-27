// Granskningskön (/admin/queue): vilka utkast som syns, i vilken ordning, och
// samma urval som ett Wix-filter.
//
// VARFÖR FILEN FINNS. Kösidan läste fram till 2026-12-15 ALLA mappningar,
// 20 509 rader i 42 anrop, 28,6 MB och 15–19 sekunder, för att visa 300 kort
// och sju räknare. Nu räknar och sorterar Wix: en räkning tar 0,26–0,56
// sekunder och de 300 första korten 0,5 sekunder (uppmätt 2026-12-15).
//
// Urvalet står här i två former som ska svara EXAKT lika: `arIKon`,
// `matcharKoFilter` och `koOrdning` för minneslagringen, och `koFilterWix` med
// `NYAST_FORST_WIX` för Wix. Testerna kör Wix-filtren genom en liten tolk med
// de regler som mättes nedan och jämför svaret med kodens.
//
// ✅ Uppmätt mot skarpa Wix 2026-12-15 (FyndplatsMappings, 20 509 rader, bara
// läsning). Varje räkning var lika med samma räkning i koden över alla rader:
//   - i kön: 8 030 utkast, EU 8 030, polering 8 018, pris 0, och per
//     leverantör 7 319 VEVOR + 703 Aosom + 8 AliExpress (de 8 utan fält)
//   - hela kollektionen: EU 20 391, inte EU 118 (10 `false` + 108 utan fältet),
//     polering 8 018, pris 3, och per leverantör 12 072 + 7 532 + 905
//   - de 300 första: samma kort i samma ordning i båda sorteringarna, och för
//     varje filter för sig. De 10 senast importerade granskade likaså.
// Och tre regler i Wix som filtren bygger på:
//   - `$ne: true` matchar också en rad UTAN fältet (de 108 ovan)
//   - `$not` negerar: 11 657 med VEVOR-prefix + 8 852 utan = 20 509
//   - en rad utan `createdAt` sorteras SIST nyast först, som `""` i koden
//
// Två skillnader som inte syns i datan, och varför de inte spelar roll:
//   - Wix `$startsWith` bryr sig inte om versaler (lib/store/wix-data.ts), koden
//     gör det. Ingen rad har prefixet i versaler (0 av 20 509), och prefixet
//     skrivs bara av våra egna importer.
//   - `$exists: false` matchar inte ett fält som är `null` (mätt 2026-10-29),
//     men `mappingSupplier` läser `null` som ett saknat fält. Typen tillåter inte
//     `null` i `supplier` och ingen rad har det. `priceUnverified` likadant:
//     `$exists` räknar en `null`, koden bara en text. Ingen rad har `null` där.

import type { Sortering } from "../db/wix-data-klient";
import type { KoFilter, KoSortering, MappingSupplier, ProductMappingRecord } from "./index";
import { AOSOM_ID_PREFIX, VEVOR_ID_PREFIX } from "./leverantorsprefix";
import { mappingSupplier } from "./supplier";

// ── i koden (minneslagringen och testerna) ──────────────────────────────────

/** Ett utkast i kön: `draftStatus` uttryckligen "pending_review". En rad utan fält räknas som publicerad. */
export function arIKon(m: Pick<ProductMappingRecord, "draftStatus">): boolean {
  return m.draftStatus === "pending_review";
}

/** Publicerad eller avvisad: köns "Senast granskade". En rad utan `draftStatus` räknas inte. */
export function arGranskad(m: Pick<ProductMappingRecord, "draftStatus">): boolean {
  return m.draftStatus === "published" || m.draftStatus === "rejected";
}

/** Köns filter på en rad. Alla som är på måste stämma. */
export function matcharKoFilter(m: ProductMappingRecord, f: KoFilter): boolean {
  if (f.euOnly && m.hasEuWarehouse !== true) return false;
  if (f.polishOnly && m.needsAiPolish !== true) return false;
  if (f.priceOnly && typeof m.priceUnverified !== "string") return false;
  return f.leverantor === undefined || mappingSupplier(m) === f.leverantor;
}

/** Nyast importerad först. En rad utan `createdAt` sist. */
export function nyastForst(a: ProductMappingRecord, b: ProductMappingRecord): number {
  return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
}

/** EU-lager först, sedan nyast först. Ett saknat `hasEuWarehouse` är inte EU, precis som `false`. */
export function euForst(a: ProductMappingRecord, b: ProductMappingRecord): number {
  const aEu = a.hasEuWarehouse ? 1 : 0;
  const bEu = b.hasEuWarehouse ? 1 : 0;
  if (aEu !== bEu) return bEu - aEu;
  return nyastForst(a, b);
}

export function koOrdning(sort: KoSortering): (a: ProductMappingRecord, b: ProductMappingRecord) => number {
  return sort === "eu" ? euForst : nyastForst;
}

// ── i Wix ───────────────────────────────────────────────────────────────────

type WixFilter = Record<string, unknown>;

/** Utkasten i kön. */
export const I_KON_WIX: WixFilter = { draftStatus: "pending_review" };

/** Publicerade och avvisade. */
export const GRANSKADE_WIX: WixFilter = { draftStatus: { $in: ["published", "rejected"] } };

/** EU-lager. */
export const EU_WIX: WixFilter = { hasEuWarehouse: true };

/** Inte EU-lager: `false` OCH en rad utan fältet. `$ne` tar med båda (uppmätt, se överst). */
export const INTE_EU_WIX: WixFilter = { hasEuWarehouse: { $ne: true } };

/** Nyast importerad först. */
export const NYAST_FORST_WIX: Sortering = [{ fieldName: "createdAt", order: "DESC" }];

/** Raden saknar leverantörsfältet. Då läser `mappingSupplier` id-prefixet. */
const UTAN_LEVERANTORSFALT: WixFilter = { $or: [{ supplier: { $exists: false } }, { supplier: "" }] };

/**
 * Prefixet i `supplierProductId` för de leverantörer som har ett, samma som
 * `mappingSupplier` läser. AliExpress har inget: en rad utan fält och utan
 * känt prefix är AliExpress.
 */
const ID_PREFIX: Record<Exclude<MappingSupplier, "aliexpress">, string> = {
  aosom: AOSOM_ID_PREFIX,
  vevor: VEVOR_ID_PREFIX,
};

const medPrefix = (prefix: string): WixFilter => ({ supplierProductId: { $startsWith: prefix } });

/**
 * `mappingSupplier(m) === leverantör` som Wix-filter: det sparade fältet, och
 * för en rad utan fält prefixet. En post per leverantör, så att typen kräver
 * ett svar för varje ny leverantör.
 */
export const LEVERANTOR_WIX: Record<MappingSupplier, WixFilter> = {
  aliexpress: {
    $or: [
      { supplier: "aliexpress" },
      { $and: [UTAN_LEVERANTORSFALT, ...Object.values(ID_PREFIX).map((p) => ({ $not: medPrefix(p) }))] },
    ],
  },
  aosom: { $or: [{ supplier: "aosom" }, { $and: [UTAN_LEVERANTORSFALT, medPrefix(ID_PREFIX.aosom)] }] },
  vevor: { $or: [{ supplier: "vevor" }, { $and: [UTAN_LEVERANTORSFALT, medPrefix(ID_PREFIX.vevor)] }] },
};

/** Köns filter som Wix-filter: utkasten i kön och de filter som är på. */
export function koFilterWix(f: KoFilter): WixFilter {
  const delar: WixFilter[] = [I_KON_WIX];
  if (f.euOnly) delar.push(EU_WIX);
  if (f.polishOnly) delar.push({ needsAiPolish: true });
  if (f.priceOnly) delar.push({ priceUnverified: { $exists: true } });
  if (f.leverantor !== undefined) delar.push(LEVERANTOR_WIX[f.leverantor]);
  return delar.length === 1 ? I_KON_WIX : { $and: delar };
}
