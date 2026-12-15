// Granskningsköns urval i två former: koden (minneslagringen) och Wix-filtret.
// De ska svara EXAKT lika, annars visar kösidan andra antal och kort i drift än
// i provet. Wix-filtren körs här genom en liten tolk med de regler som mättes
// mot skarpa Wix 2026-12-15 (lib/store/granskningsko.ts, överst).
//
// Raderna är påhittade. Prefixen följs av "prov-", inga riktiga artikelnummer.

import { describe, expect, it } from "vitest";
import { LEVERANTORER, type KoFilter, type ProductMappingRecord } from "./index";
import {
  arGranskad,
  arIKon,
  EU_WIX,
  euForst,
  GRANSKADE_WIX,
  INTE_EU_WIX,
  koFilterWix,
  koOrdning,
  matcharKoFilter,
  NYAST_FORST_WIX,
  nyastForst,
} from "./granskningsko";

// ── Wix-tolken ──────────────────────────────────────────────────────────────

type Rad = Record<string, unknown>;

/** Ett fältvillkor: likhet, eller ett objekt med en operator. */
function falt(v: unknown, villkor: unknown): boolean {
  if (villkor === null || typeof villkor !== "object" || Array.isArray(villkor)) return v === villkor;
  const [[op, arg], ...ovriga] = Object.entries(villkor as Record<string, unknown>);
  if (ovriga.length > 0) throw new Error("ett fält tar en operator");
  switch (op) {
    // `null` räknas som ett fält som finns (uppmätt 2026-10-29).
    case "$exists":
      return (v !== undefined) === arg;
    // Matchar också en rad utan fältet (uppmätt 2026-12-15).
    case "$ne":
      return v !== arg;
    case "$in":
      return (arg as unknown[]).includes(v);
    // Utan hänsyn till versaler (uppmätt 2026-10-29).
    case "$startsWith":
      return typeof v === "string" && v.toLowerCase().startsWith(String(arg).toLowerCase());
    default:
      throw new Error(`operatorn ${op} finns inte i tolken`);
  }
}

function wix(filter: Rad, rad: Rad): boolean {
  return Object.entries(filter).every(([nyckel, varde]) => {
    if (nyckel === "$and") return (varde as Rad[]).every((f) => wix(f, rad));
    if (nyckel === "$or") return (varde as Rad[]).some((f) => wix(f, rad));
    if (nyckel === "$not") return !wix(varde as Rad, rad);
    if (nyckel.startsWith("$")) throw new Error(`operatorn ${nyckel} finns inte i tolken`);
    return falt(rad[nyckel], varde);
  });
}

/** Wix sortering på en text: tecken för tecken, och en rad utan fältet sist i fallande ordning (uppmätt). */
function wixSortera(rader: ProductMappingRecord[], sortering: typeof NYAST_FORST_WIX): ProductMappingRecord[] {
  const [{ fieldName, order }] = sortering;
  const ut = [...rader];
  return ut.sort((a, b) => {
    const x = (a as unknown as Rad)[fieldName];
    const y = (b as unknown as Rad)[fieldName];
    if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1;
    const jfr = String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0;
    return order === "DESC" ? -jfr : jfr;
  });
}

// ── raderna: alla former som finns, och några som inte finns men kunde ──────

function allaRader(): ProductMappingRecord[] {
  const ut: ProductMappingRecord[] = [];
  const draftStatusar = ["pending_review", "published", "rejected", undefined];
  // "" och ett okänt värde: båda förekommer inte i dag men är fri text i databasen.
  const leverantorsfalt = ["aliexpress", "aosom", "vevor", undefined, "", "okänd"];
  const idn = ["1005001234567890", "aosom:prov-1", "vevor:prov-2", "", undefined];
  const eu = [true, false, undefined];
  const polering = [true, false, undefined];
  const pris = ["Varianten kunde inte bekräftas", "", undefined];
  let n = 0;
  for (const draftStatus of draftStatusar)
    for (const supplier of leverantorsfalt)
      for (const supplierProductId of idn)
        for (const hasEuWarehouse of eu)
          for (const needsAiPolish of polering)
            for (const priceUnverified of pris) {
              n++;
              const rad: Rad = { wixProductId: `w${n}`, variants: [] };
              const falt: Rad = {
                draftStatus,
                supplier,
                supplierProductId,
                hasEuWarehouse,
                needsAiPolish,
                priceUnverified,
                // Unika tider, så att ordningen inte beror på hur lika tider bryts.
                createdAt: n % 7 === 0 ? undefined : new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
              };
              // Ett fält som saknas ska SAKNAS, inte vara `undefined`: det är så raden ser ut i Wix.
              for (const [k, v] of Object.entries(falt)) if (v !== undefined) rad[k] = v;
              ut.push(rad as unknown as ProductMappingRecord);
            }
  return ut;
}

const RADER = allaRader();
const rad = (m: ProductMappingRecord) => m as unknown as Rad;
const idn = (rader: ProductMappingRecord[]) => rader.map((m) => m.wixProductId);

function allaFilter(): KoFilter[] {
  const ut: KoFilter[] = [];
  for (const euOnly of [false, true])
    for (const polishOnly of [false, true])
      for (const priceOnly of [false, true])
        for (const leverantor of [undefined, ...LEVERANTORER]) {
          ut.push({ euOnly, polishOnly, priceOnly, ...(leverantor ? { leverantor } : {}) });
        }
  return ut;
}

describe("granskningskön: koden och Wix-filtret svarar lika", () => {
  it("raderna täcker varje form, och varje leverantör finns i kön", () => {
    expect(RADER.length).toBe(4 * 6 * 5 * 3 * 3 * 3);
    for (const l of LEVERANTORER) {
      expect(RADER.filter((m) => arIKon(m) && matcharKoFilter(m, { leverantor: l })).length).toBeGreaterThan(0);
    }
  });

  it.each(allaFilter().map((f) => [JSON.stringify(f), f] as const))("samma rader med %s", (_namn, f) => {
    const iKoden = RADER.filter((m) => arIKon(m) && matcharKoFilter(m, f));
    const iWix = RADER.filter((m) => wix(koFilterWix(f), rad(m)));
    expect(idn(iWix)).toEqual(idn(iKoden));
    expect(iKoden.length).toBeGreaterThan(0);
  });

  it("utan filter är det bara köns villkor, samma som översikten räknar", () => {
    expect(koFilterWix({})).toEqual({ draftStatus: "pending_review" });
    expect(koFilterWix({ euOnly: false, polishOnly: false, priceOnly: false })).toEqual({ draftStatus: "pending_review" });
  });

  it("en rad utan draftStatus räknas som publicerad: varken i kön eller bland de granskade", () => {
    const utan = RADER.filter((m) => rad(m).draftStatus === undefined);
    expect(utan.length).toBeGreaterThan(0);
    for (const m of utan) {
      expect(arIKon(m)).toBe(false);
      expect(arGranskad(m)).toBe(false);
      expect(wix(koFilterWix({}), rad(m))).toBe(false);
      expect(wix(GRANSKADE_WIX, rad(m))).toBe(false);
    }
  });

  it("de granskade: samma rader i koden och i Wix", () => {
    expect(idn(RADER.filter((m) => wix(GRANSKADE_WIX, rad(m))))).toEqual(idn(RADER.filter(arGranskad)));
  });

  it("EU och inte EU delar varje rad i två, och en rad utan fältet är inte EU", () => {
    for (const m of RADER) {
      expect(wix(EU_WIX, rad(m))).not.toBe(wix(INTE_EU_WIX, rad(m)));
      expect(wix(EU_WIX, rad(m))).toBe(m.hasEuWarehouse === true);
    }
  });

  it("nyast först: Wix sortering ger kodens ordning, med raderna utan createdAt sist", () => {
    const iKon = RADER.filter(arIKon);
    const iKoden = [...iKon].sort(nyastForst);
    expect(idn(wixSortera(iKon, NYAST_FORST_WIX))).toEqual(idn(iKoden));
    expect(iKoden.at(-1)?.createdAt).toBeUndefined();
    expect(iKoden[0]?.createdAt).toBeDefined();
  });

  it("EU först: EU-raderna nyast först och sedan resten nyast först ger kodens ordning", () => {
    for (const f of allaFilter().filter((x) => !x.euOnly)) {
      const iKoden = RADER.filter((m) => arIKon(m) && matcharKoFilter(m, f)).sort(koOrdning("eu"));
      const eu = wixSortera(RADER.filter((m) => wix(koFilterWix({ ...f, euOnly: true }), rad(m))), NYAST_FORST_WIX);
      const resten = wixSortera(
        RADER.filter((m) => wix({ $and: [koFilterWix(f), INTE_EU_WIX] }, rad(m))),
        NYAST_FORST_WIX,
      );
      expect(idn([...eu, ...resten])).toEqual(idn(iKoden));
    }
  });

  it("EU först lägger `false` och ett saknat fält ihop, sorterade på datum", () => {
    const m = (id: string, createdAt: string, hasEuWarehouse?: boolean) =>
      ({ wixProductId: id, createdAt, ...(hasEuWarehouse === undefined ? {} : { hasEuWarehouse }) }) as ProductMappingRecord;
    const rader = [
      m("utan-ny", "2026-12-03T00:00:00.000Z"),
      m("falsk-mellan", "2026-12-02T00:00:00.000Z", false),
      m("eu-gammal", "2026-11-01T00:00:00.000Z", true),
      m("utan-gammal", "2026-12-01T00:00:00.000Z"),
    ];
    expect(idn([...rader].sort(euForst))).toEqual(["eu-gammal", "utan-ny", "falsk-mellan", "utan-gammal"]);
  });

  it("☠️ en okänd leverantör syns i kön men under ingen leverantör, i båda formerna", () => {
    const okand = RADER.filter((m) => arIKon(m) && rad(m).supplier === "okänd");
    expect(okand.length).toBeGreaterThan(0);
    for (const m of okand) {
      for (const l of LEVERANTORER) {
        expect(matcharKoFilter(m, { leverantor: l })).toBe(false);
        expect(wix(koFilterWix({ leverantor: l }), rad(m))).toBe(false);
      }
      expect(wix(koFilterWix({}), rad(m))).toBe(true);
    }
  });
});
