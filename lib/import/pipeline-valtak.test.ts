// Valtakskontrollen i importProduct (lib/wix/valtak.ts, docs/claude/49-valtaket.md).
//
// 2026-12-11 var Wix delade lista "Storlek" full (999 av 1 000). create-product nekades,
// och bilderna som importen redan laddat upp blev kvar i Media Manager utan produkt.
// Här provas att kontrollen körs INNAN bilderna laddas upp, och att en produkt som
// får plats importeras precis som förut.
//
// Samma stödkod som pipeline-deselected.test.ts: Wix, bilder, audit och AI mockas, och
// importen körs i RÅ-läge. Bara läsningen av Wix listor (queryCustomizations) är utbytt;
// själva kontrollen är den riktiga.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AliExpressProduct, PricingRules } from "./types";
import type { WixCustomization } from "../wix/prune-customizations";

const { analyzeImages, suggestCategory, generateProductContent } = vi.hoisted(() => ({
  analyzeImages: vi.fn(async (urls: string[]) =>
    urls.map((url) => ({ url, verdict: "ok" as const, reason: "" })),
  ),
  suggestCategory: vi.fn(async () => ({ collectionSlug: null, confidence: 0, reason: "" })),
  generateProductContent: vi.fn(),
}));

vi.mock("../claude/client", () => ({
  analyzeImages,
  suggestCategory,
  completeJsonRouted: vi.fn(),
  TEXT_MODEL: "textmodell-i-prov",
}));

vi.mock("./generate", () => ({ generateProductContent }));

const { createProduct, importMediaUrls, queryCustomizations } = vi.hoisted(() => ({
  createProduct: vi.fn(async (input: { slug?: string; variants?: { sku: string }[] }) => ({
    id: "wix-prod-1",
    slug: input.slug || "produkt",
    revision: "1",
    variants: (input.variants ?? []).map((v, i) => ({ id: `v${i}`, sku: v.sku })),
  })),
  importMediaUrls: vi.fn(async (items: { url: string }[]) =>
    items.map((it, i) => ({ url: it.url, id: `m${i}` })),
  ),
  queryCustomizations: vi.fn(),
}));

vi.mock("../wix/client", () => ({
  createProduct,
  getCollections: vi.fn(async () => []),
  addProductToCollection: vi.fn(async () => undefined),
  linkChoiceMedia: vi.fn(async () => 0),
}));

vi.mock("../wix/media", () => ({
  importMediaUrls,
  importMediaByUrl: vi.fn(async (url: string) => ({ url, id: "x" })),
}));

vi.mock("../wix/prune-customizations", () => ({ queryCustomizations }));

vi.mock("../audit", () => ({ audit: vi.fn(async () => undefined) }));

import { importProduct } from "./pipeline";
import { nollstallValtakCache, ValtakFulltError } from "../wix/valtak";

const RULES: PricingRules = {
  usdToSek: 10,
  vatRatePercent: 25,
  defaultMultiplier: 2,
  fixedSurchargeSek: 0,
  categoryMultipliers: {},
  tiersEnabled: false,
  tiers: [],
  rounding: "none",
};

/**
 * En produkt med två storlekar som Storlek-listan inte har. Ett ensamt mått ("90 cm")
 * heter Storlek; ett mått i flera led ("90x30 cm") heter Mått (lib/import/valnamn.ts).
 */
function storleksprodukt(id: string, storlekar: [string, string]): AliExpressProduct {
  return {
    supplierProductId: id,
    sourceUrl: `https://www.aliexpress.com/item/${id}.html`,
    rawTitle: "Praktisk förvaringshylla i stål med fyra hyllplan",
    rawDescription:
      "En stabil förvaringshylla i pulverlackerat stål med fyra justerbara hyllplan. " +
      "Passar i förrådet, garaget eller tvättstugan. Enkel att montera utan verktyg.",
    imageUrls: ["https://img.example/1.jpg", "https://img.example/2.jpg"],
    variants: [
      { supplierVariantId: `${id}-a`, options: { Size: storlekar[0] }, costUsd: 20, stock: 10, included: true },
      { supplierVariantId: `${id}-b`, options: { Size: storlekar[1] }, costUsd: 25, stock: 10, included: true },
    ],
    specifications: { Material: "Stål" },
    packageContents: ["1 x Hylla"],
  };
}

/** Wix-listan "Storlek" (text) med `antal` val: påhittade mått plus de som skickas med. */
function storleksLista(antal: number, finns: string[] = []): WixCustomization {
  const val = [...Array.from({ length: antal - finns.length }, (_, i) => `${i + 1} mm`), ...finns];
  return {
    id: "storlek",
    name: "Storlek",
    renderType: "TEXT_CHOICES",
    customizationType: "PRODUCT_OPTION",
    choiceCount: val.length,
    choices: val.map((n, i) => ({ choiceId: `c${i}`, name: n })),
  };
}

const ENV_KEYS = [
  "IMPORT_KEEP_DESELECTED_VARIANTS",
  "IMPORT_VARIANT_TRIM",
  "IMPORT_DRAFT_DEFAULT",
  "VARIANT_AI_TRANSLATION_ENABLED",
  "IMPORT_VARIANT_IMAGE_BACKFILL",
  "IMPORT_DESCRIPTION_BACKFILL",
] as const;
const savedEnv = new Map<string, string | undefined>();

beforeEach(() => {
  vi.clearAllMocks();
  nollstallValtakCache();
  for (const k of ENV_KEYS) savedEnv.set(k, process.env[k]);
  process.env.VARIANT_AI_TRANSLATION_ENABLED = "false";
  process.env.IMPORT_VARIANT_IMAGE_BACKFILL = "false";
  process.env.IMPORT_DESCRIPTION_BACKFILL = "false";
  delete process.env.IMPORT_KEEP_DESELECTED_VARIANTS;
  delete process.env.IMPORT_VARIANT_TRIM;
  delete process.env.IMPORT_DRAFT_DEFAULT;
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    const v = savedEnv.get(k);
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  vi.restoreAllMocks();
});

/** Kör en import med en rymlig lista och läser vilka val produkten fick (efter översättning). */
async function valSomSkickas(produkt: AliExpressProduct): Promise<{ namn: string; val: string[] }> {
  queryCustomizations.mockResolvedValue([storleksLista(10)]);
  await importProduct(produkt, RULES, undefined, { enableAI: false });
  const input = createProduct.mock.calls.at(-1)![0] as unknown as { options: { name: string; choices: { name: string }[] }[] };
  vi.clearAllMocks();
  nollstallValtakCache();
  return { namn: input.options[0].name, val: input.options[0].choices.map((c) => c.name) };
}

describe("importProduct — valtakskontrollen", () => {
  it("en produkt som får plats importeras som förut: bilder upp, produkten skapad", async () => {
    queryCustomizations.mockResolvedValue([storleksLista(913)]);
    await importProduct(storleksprodukt("AE-1", ["90 cm", "120 cm"]), RULES, undefined, { enableAI: false });
    expect(importMediaUrls).toHaveBeenCalledTimes(1);
    expect(createProduct).toHaveBeenCalledTimes(1);
    const input = createProduct.mock.calls[0][0] as unknown as { options: { name: string; choices: unknown[] }[] };
    expect(input.options[0].name).toBe("Storlek");
    expect(input.options[0].choices).toHaveLength(2);
  });

  it("☠️ en produkt som inte får plats laddar inte upp en enda bild och skapas inte", async () => {
    queryCustomizations.mockResolvedValue([storleksLista(1000)]);
    const fel = await importProduct(storleksprodukt("AE-2", ["90 cm", "120 cm"]), RULES, undefined, { enableAI: false }).catch(
      (e) => e,
    );
    expect(fel).toBeInstanceOf(ValtakFulltError);
    expect(fel.message).toContain('"Storlek" har 1000 av 1000 val och produkten behöver 2 nya');
    expect(importMediaUrls).not.toHaveBeenCalled();
    expect(createProduct).not.toHaveBeenCalled();
  });

  it("storlekar som redan finns i listan tar ingen ny plats, också när listan är full", async () => {
    const produkt = storleksprodukt("AE-3", ["90 cm", "120 cm"]);
    const { namn, val } = await valSomSkickas(produkt);
    expect(namn).toBe("Storlek");
    queryCustomizations.mockResolvedValue([storleksLista(1000, val)]);
    await importProduct(produkt, RULES, undefined, { enableAI: false });
    expect(createProduct).toHaveBeenCalledTimes(1);
  });

  it("nästa produkt i samma körning räknar med den förras nya storlekar", async () => {
    queryCustomizations.mockResolvedValue([storleksLista(998)]);
    await importProduct(storleksprodukt("AE-4", ["90 cm", "120 cm"]), RULES, undefined, { enableAI: false });
    expect(createProduct).toHaveBeenCalledTimes(1);
    // 998 + 2 = 1 000: två till får inte plats.
    await expect(
      importProduct(storleksprodukt("AE-5", ["150 cm", "180 cm"]), RULES, undefined, { enableAI: false }),
    ).rejects.toBeInstanceOf(ValtakFulltError);
    expect(createProduct).toHaveBeenCalledTimes(1);
    expect(importMediaUrls).toHaveBeenCalledTimes(1);
    expect(queryCustomizations).toHaveBeenCalledTimes(1);
  });

  it("☠️ mått i flera led hamnar i Mått och får plats fast Storlek är full (förslag B)", async () => {
    queryCustomizations.mockResolvedValue([storleksLista(1000)]);
    await importProduct(storleksprodukt("AE-8", ["90x30 cm", "120x40 cm"]), RULES, undefined, { enableAI: false });
    expect(importMediaUrls).toHaveBeenCalledTimes(1);
    expect(createProduct).toHaveBeenCalledTimes(1);
    const input = createProduct.mock.calls[0][0] as unknown as { options: { name: string; choices: { name: string }[] }[] };
    expect(input.options[0].name).toBe("Mått");
    expect(input.options[0].choices).toHaveLength(2);
  });

  it("går listorna inte att läsa skapas produkten som förut, utan kontroll", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    queryCustomizations.mockRejectedValue(new Error("Wix customizations/query misslyckades (429)"));
    await importProduct(storleksprodukt("AE-6", ["90 cm", "120 cm"]), RULES, undefined, { enableAI: false });
    expect(importMediaUrls).toHaveBeenCalledTimes(1);
    expect(createProduct).toHaveBeenCalledTimes(1);
  });

  it("en produkt utan val läser inga listor", async () => {
    const enkel = storleksprodukt("AE-7", ["90 cm", "90 cm"]);
    enkel.variants = [enkel.variants[0]];
    await importProduct(enkel, RULES, undefined, { enableAI: false });
    expect(queryCustomizations).not.toHaveBeenCalled();
    expect(createProduct).toHaveBeenCalledTimes(1);
  });
});
