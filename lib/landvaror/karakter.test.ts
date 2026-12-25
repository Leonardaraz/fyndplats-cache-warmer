// Alla artikelnummer och tal här är påhittade.
import { describe, expect, it } from "vitest";
import type { ProductMappingRecord } from "../store";
import { karakterAv, vevorArtiklar } from "./karakter";

const m = (over: Record<string, unknown>) => ({ wixProductId: "p1", variants: [], ...over }) as unknown as ProductMappingRecord;
const aosom = (over: Record<string, unknown> = {}) => m({ supplier: "aosom", supplierProductId: "aosom:TEST-1", variants: [{ supplierVariantId: "TEST-1", choices: {} }], ...over });
const vevor = m({
  supplier: "vevor", supplierProductId: "vevor:TEST-A",
  variants: [{ supplierVariantId: "TEST-A", wixVariantId: "v1", choices: {} }, { supplierVariantId: "TEST-B", wixVariantId: "v2", choices: {} }],
});

describe("karakterAv", () => {
  it("är tillverkarens eget snitt och antal, också när det är lågt", () => {
    expect(karakterAv(aosom({ aosomRating: 3.42, aosomReviewCount: 88 }), new Map())).toEqual({ snit: 3.42, antal: 88 });
  });
  it("tar artikeln med flest omdömen när färgerna har var sitt", () => {
    const l = new Map([["TEST-A", { snitt: 5, antal: 2 }], ["TEST-B", { snitt: 4.1, antal: 60 }]]);
    expect(karakterAv(vevor, l)).toEqual({ snit: 4.1, antal: 60 });
    expect(karakterAv(vevor, new Map([["TEST-A", null]]))).toBeUndefined();
  });
  it("är tom utan omdömen, och för en leverantör vars betyg vi själva har sorterat", () => {
    for (const x of [aosom(), aosom({ aosomRating: 4.8 }), aosom({ aosomRating: 0, aosomReviewCount: 3 }), aosom({ aosomRating: 7, aosomReviewCount: 3 }), aosom({ aosomRating: 4, aosomReviewCount: 0 })])
      expect(karakterAv(x, new Map())).toBeUndefined();
    expect(karakterAv(m({ supplier: "aliexpress", supplierProductId: "1", aosomRating: 4, aosomReviewCount: 9 }), new Map())).toBeUndefined();
  });
});

it("vevorArtiklar tar bara artiklarna som har ett betyg att läsa", () => {
  expect(vevorArtiklar([vevor, aosom()]).sort()).toEqual(["TEST-A", "TEST-B"]);
});
