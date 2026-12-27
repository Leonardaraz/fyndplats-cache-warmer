import { describe, expect, it } from "vitest";
import type { ProductMappingRecord } from "./index";
import { faltForWix, harSku, skuFilterWix, valjFalt } from "./mappningsfalt";

const rad = {
  wixProductId: "w1",
  supplierProductId: "p1",
  seoTitle: "Titel",
  draftStatus: "published",
  variants: [{ sku: "Prov-1", costUsd: 3, landedCostSek: 40, grossSek: 99 }],
} as unknown as ProductMappingRecord;

describe("valjFalt", () => {
  it("tar bara de uppräknade fälten och wixProductId", () => {
    expect(valjFalt(rad, ["seoTitle", "variants"])).toEqual({
      wixProductId: "w1",
      seoTitle: "Titel",
      variants: rad.variants,
    });
  });

  it("ett fält som saknas på raden saknas i svaret, som hos Wix", () => {
    const utan = { wixProductId: "w2", supplierProductId: "p2", variants: [] } as unknown as ProductMappingRecord;
    expect(valjFalt(utan, ["seoTitle", "categorySuggestion"])).toEqual({ wixProductId: "w2" });
  });
});

describe("faltForWix", () => {
  it("wixProductId först, och varje fält en gång", () => {
    expect(faltForWix(["seoTitle", "wixProductId", "variants", "seoTitle"])).toEqual([
      "wixProductId",
      "seoTitle",
      "variants",
    ]);
  });
});

describe("harSku", () => {
  it("hela SKU:n, stora och små bokstäver lika", () => {
    expect(harSku(rad, "prov-1")).toBe(true);
    expect(harSku(rad, "PROV-1")).toBe(true);
  });

  it("inte en SKU som bara börjar likadant, åt något håll", () => {
    expect(harSku(rad, "prov-")).toBe(false);
    expect(harSku(rad, "prov-10")).toBe(false);
  });

  it("tom SKU och rad utan varianter hittar ingenting", () => {
    expect(harSku(rad, "")).toBe(false);
    expect(harSku({ variants: [{ sku: "" }] }, "")).toBe(false);
    expect(harSku({}, "prov-1")).toBe(false);
  });
});

describe("skuFilterWix", () => {
  it("söker i varianterna med $startsWith, som struntar i stora och små bokstäver", () => {
    expect(skuFilterWix("Prov-1")).toEqual({ "variants.sku": { $startsWith: "Prov-1" } });
  });
});
