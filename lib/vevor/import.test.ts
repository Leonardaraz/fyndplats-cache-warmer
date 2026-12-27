import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AliExpressProduct } from "@/lib/import/types";
import type { ImportResult } from "@/lib/import/pipeline";
import { MemoryStore } from "@/lib/store/memory";
import { RabattFel } from "./pris";
import { MinnesVevorImportLager } from "./import-lager";
import type { Sidrad } from "./lager";
import { FEL_I_FOLJD, STOPP_FOR_LARM, TAK_MARGINAL, VILA_MS, VILA_VANTAR_MS, WIX_MAX_PRODUKTER, korVevorImport, type ImportDeps } from "./import";
import { testAvlasning, testgalleri } from "./testsida";
import { ValtakFulltError } from "@/lib/wix/valtak";

// Påhittade artikelnummer, priser och rabatter.
const sku = (n: number) => `TESTSKUIMPORT${String(n).padStart(6, "0")}`;
const NU = Date.parse("2026-10-29T12:00:00.000Z");
const LASTAT = "2026-10-29T10:00:00.000Z";

let lager: MinnesVevorImportLager;
let store: MemoryStore;
let klocka: number;
let importera: ReturnType<typeof vi.fn>;
let sparaMappning: ReturnType<typeof vi.fn>;
let larma: ReturnType<typeof vi.fn>;
let prisunderlag: ReturnType<typeof vi.fn>;
let antalProdukter: ReturnType<typeof vi.fn>;
let sparaRecensioner: ReturnType<typeof vi.fn>;
let bildnycklar: ReturnType<typeof vi.fn>;
let kopplaKategorier: ReturnType<typeof vi.fn>;

function lagg(n: number, over: Parameters<typeof testAvlasning>[0] = {}) {
  const a = testAvlasning({ sku: sku(n), bilder: testgalleri(sku(n)), lastAt: LASTAT, ...over });
  lager.avlasningar.set(a.sku, a);
}

function resultat(p: AliExpressProduct): ImportResult {
  return {
    wixProductId: `wix-${p.variants[0].supplierVariantId.slice(-6)}`,
    missadeBilder: [],
    slug: "testvagn",
    supplierProductId: p.supplierProductId,
    seo: { title: p.rawTitle, metaDescription: "", descriptionHtml: "", slug: "", suggestedCategory: "", imageAltTexts: [] },
    variantMappings: p.variants.map((v, i) => ({
      supplierVariantId: v.supplierVariantId,
      sku: `FP-x-${i}`,
      choices: v.options,
      costUsd: v.costUsd,
      landedCostSek: 10,
      grossSek: 19,
      wixVariantId: `wv-${i}`,
    })),
    imageAnalysis: [],
    categorySuggestion: { collectionSlug: null, confidence: 0, reason: "", status: "uncategorized" },
    stockQuantity: 1,
    shipsFromCountries: [],
    hasEuWarehouse: false,
    warehouseClass: "UNKNOWN",
    needsAiPolish: true,
    qualityMode: "raw",
  } as ImportResult;
}

function deps(): ImportDeps {
  return {
    lager,
    mappningarFor: (ids) => store.mappningarForLeverantorsId(ids),
    importera,
    sparaMappning,
    sparaRecensioner,
    bildnycklar,
    kopplaKategorier,
    prisunderlag,
    antalProdukter,
    larma,
    nu: () => klocka,
  };
}

const schema = { manuell: false, dryRun: false, limit: 100_000, budgetMs: 200_000 };

beforeEach(() => {
  lager = new MinnesVevorImportLager();
  lager.tillstand.aktiv = true;
  store = new MemoryStore();
  klocka = NU;
  importera = vi.fn(async (p: AliExpressProduct) => resultat(p));
  sparaMappning = vi.fn((m) => store.saveMapping(m));
  larma = vi.fn(async () => undefined);
  prisunderlag = vi.fn(async () => ({ rabatt: 0.0425, usdToSek: 10 }));
  antalProdukter = vi.fn(async () => 6_000);
  sparaRecensioner = vi.fn(async (_id: string, r: unknown[]) => r.length);
  bildnycklar = vi.fn(async () => new Map<string, string>());
  kopplaKategorier = vi.fn(async () => "ok");
});

describe("körningen", () => {
  it("importerar varje avläsning som går, hoppar över resten, och avslutar varvet", async () => {
    lagg(1);
    lagg(2, { levererasTillSe: false });
    lagg(3);
    lagg(4, { status: "slut", saldo: 0 });
    lagg(5, { misslyckadAt: "2026-10-29T11:00:00.000Z" });
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ utfall: "klar", importerade: 2, fel: 0, varvKlart: true, stoppadAv: "klart" });
    expect(s.hinder).toMatchObject({ ej_levererbar: 1, misslyckad: 1 });
    // Avläsningen som är slut kommer aldrig fram: kandidaterna är bara de i lager.
    expect(s.granskade).toBe(4);
    const m = await store.mappningarForLeverantorsId([`vevor:${sku(1)}`, `vevor:${sku(3)}`]);
    expect(m.map((r) => r.supplier)).toEqual(["vevor", "vevor"]);
    expect(m.every((r) => r.draftStatus === "pending_review" && r.needsAiPolish)).toBe(true);
    expect(lager.tillstand).toMatchObject({ markor: null, varvImporterade: 0, vilaTill: null, stoppIFoljd: 0 });
    expect(lager.tillstand.senasteKorning?.importerade).toBe(2);
    expect(lager.las).toBeNull();
  });

  it("☠️ en omkörning skapar 0 nya, och ett varv utan något nytt vilar", async () => {
    lagg(1);
    lagg(2);
    await korVevorImport(deps(), schema);
    importera.mockClear();
    const s = await korVevorImport(deps(), schema);
    expect(importera).not.toHaveBeenCalled();
    expect(s).toMatchObject({ importerade: 0, redanImporterade: 2, varvKlart: true });
    expect(lager.tillstand.vilaTill).toBe(new Date(NU + VILA_MS).toISOString());
    expect((await korVevorImport(deps(), schema)).utfall).toBe("vilar");
    // För hand vilar den aldrig.
    expect((await korVevorImport(deps(), { ...schema, manuell: true })).utfall).toBe("klar");
  });

  it("☠️ ett varv utan avläsningar vilar inte: läsaren har inte hunnit läsa än", async () => {
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ utfall: "klar", granskade: 0, varvKlart: true });
    expect(lager.tillstand.vilaTill).toBeNull();
    lagg(1);
    expect((await korVevorImport(deps(), schema)).importerade).toBe(1);
  });

  it("ett varv som bara hittade hinder vilar, också när det delades på två körningar", async () => {
    lagg(1, { levererasTillSe: false });
    lagg(2, { levererasTillSe: false });
    // Förra körningen i varvet gick igenom den första och tog slut på tid.
    lager.tillstand = { ...lager.tillstand, markor: sku(1), varvGranskade: 1 };
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ varvKlart: true, importerade: 0, granskade: 1 });
    expect(lager.tillstand.vilaTill).toBe(new Date(NU + VILA_MS).toISOString());
    expect(lager.tillstand.varvGranskade).toBe(0);
  });

  it("☠️ ett varv där avläsningar väntar på nästa läsning vilar en timme, inte tjugo", async () => {
    lagg(1, { recensioner: [{ betyg: 5, text: "Från den gamla läsaren.", datum: null, namn: null }] });
    lagg(2, { levererasTillSe: false });
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ varvKlart: true, importerade: 0 });
    expect(s.hinder).toMatchObject({ recension_okand: 1 });
    expect(lager.tillstand.vilaTill).toBe(new Date(NU + VILA_VANTAR_MS).toISOString());
    expect(lager.tillstand.varvVantande).toBe(0);
  });

  it("väntande avläsningar räknas över körningar i samma varv", async () => {
    lagg(1, { levererasTillSe: false });
    lager.tillstand = { ...lager.tillstand, markor: "A", varvGranskade: 1, varvVantande: 1 };
    await korVevorImport(deps(), schema);
    expect(lager.tillstand.vilaTill).toBe(new Date(NU + VILA_VANTAR_MS).toISOString());
  });

  it("varvet räknas över körningar: den sista kan börja vid slutet av listan och ändå vila", async () => {
    lagg(1, { levererasTillSe: false });
    // Förra körningen gick igenom båda men hann inte fråga efter fler.
    lager.tillstand = { ...lager.tillstand, markor: sku(1), varvGranskade: 1, varvImporterade: 0 };
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ varvKlart: true, granskade: 0 });
    expect(lager.tillstand.vilaTill).toBe(new Date(NU + VILA_MS).toISOString());
  });

  it("en artikel i en annan rads importSparr räknas som importerad", async () => {
    lagg(1);
    await store.saveMapping({ supplierProductId: "", importSparr: `vevor:${sku(1)}`, wixProductId: "w0", variants: [] });
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ importerade: 0, redanImporterade: 1 });
  });

  it("avstängd och schemalagd: ingenting görs och ingenting skrivs", async () => {
    lagg(1);
    lager.tillstand.aktiv = false;
    const s = await korVevorImport(deps(), schema);
    expect(s.utfall).toBe("avstangd");
    expect(importera).not.toHaveBeenCalled();
    expect(lager.tillstand.senasteKorning).toBeNull();
  });

  it("torrt prov räknar men skriver ingenting, inte ens markören", async () => {
    lagg(1);
    lagg(2);
    lager.tillstand.aktiv = false;
    const s = await korVevorImport(deps(), { ...schema, manuell: true, dryRun: true, limit: 5 });
    expect(s).toMatchObject({ utfall: "klar", dryRun: true, importerade: 2 });
    expect(s.bilder.ny).toBe(2);
    expect(s.gpsr.manualEjLast).toBe(2);
    expect(importera).not.toHaveBeenCalled();
    expect(sparaMappning).not.toHaveBeenCalled();
    expect(lager.tillstand.markor).toBeNull();
    expect(lager.tillstand.senasteKorning).toBeNull();
  });

  it("limit stoppar, och nästa körning fortsätter efter markören", async () => {
    for (let n = 1; n <= 4; n++) lagg(n);
    const s = await korVevorImport(deps(), { ...schema, limit: 2 });
    expect(s).toMatchObject({ importerade: 2, stoppadAv: "limit", varvKlart: false });
    expect(lager.tillstand.markor).toBe(sku(2));
    expect(lager.tillstand.varvImporterade).toBe(2);
    importera.mockClear();
    const s2 = await korVevorImport(deps(), schema);
    expect(s2.importerade).toBe(2);
    expect(importera.mock.calls.map(([p]) => p.supplierProductId)).toEqual([`vevor:${sku(3)}`, `vevor:${sku(4)}`]);
    // Varvet importerade något, så nästa börjar direkt i stället för att vila.
    expect(lager.tillstand.vilaTill).toBeNull();
  });

  it("tidsbudgeten prövas före varje produkt", async () => {
    for (let n = 1; n <= 4; n++) lagg(n);
    importera.mockImplementation(async (p: AliExpressProduct) => {
      klocka += 80_000;
      return resultat(p);
    });
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ importerade: 3, stoppadAv: "tidsbudget" });
  });
});

describe("spärrarna", () => {
  it("☠️ utan rabatt i konfigurationen importeras ingenting", async () => {
    lagg(1);
    prisunderlag.mockRejectedValue(new RabattFel("VEVOR PRO-rabatten saknas i konfigurationen (FyndplatsAppConfig, vevorProRabatt)"));
    const s = await korVevorImport(deps(), schema);
    expect(s.utfall).toBe("stoppad");
    expect(s.skal).toContain("saknas");
    expect(importera).not.toHaveBeenCalled();
    expect(lager.tillstand.stoppIFoljd).toBe(1);
  });

  it("☠️ Wix tak: ingenting när katalogen är nära, och körningen stannar vid taket", async () => {
    lagg(1);
    antalProdukter.mockResolvedValue(WIX_MAX_PRODUKTER - TAK_MARGINAL);
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ utfall: "stoppad", stoppadAv: "tak" });
    expect(importera).not.toHaveBeenCalled();

    for (let n = 2; n <= 4; n++) lagg(n);
    antalProdukter.mockResolvedValue(WIX_MAX_PRODUKTER - TAK_MARGINAL - 2);
    const s2 = await korVevorImport(deps(), schema);
    expect(s2).toMatchObject({ importerade: 2, stoppadAv: "tak" });
  });

  it("☠️ står läsaren fryst efter en spärr står importen också still", async () => {
    lagg(1);
    lager.fryst = { at: "2026-10-29T11:00:00.000Z", skal: "403" };
    const s = await korVevorImport(deps(), { ...schema, manuell: true });
    expect(s.utfall).toBe("fryst");
    expect(importera).not.toHaveBeenCalled();
  });

  it("en körning som redan pågår håller låset", async () => {
    lagg(1);
    lager.las = { agare: "annan", utgar: NU + 60_000 };
    expect((await korVevorImport(deps(), schema)).utfall).toBe("upptagen");
    expect(importera).not.toHaveBeenCalled();
  });
});

describe("fel", () => {
  it("☠️ en produkt utan mappningsrad spärrar artikeln, så nästa varv inte skapar den igen", async () => {
    lagg(1);
    lagg(2);
    sparaMappning.mockImplementationOnce(async () => {
      throw new Error("WDE0014");
    });
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ importerade: 1, fel: 1 });
    expect(s.foraldralosa).toEqual(["wix-000001"]);
    expect(lager.tillstand.foraldralosa.map((f) => f.wixProductId)).toEqual(["wix-000001"]);
    importera.mockClear();
    const s2 = await korVevorImport(deps(), { ...schema, manuell: true });
    expect(importera).not.toHaveBeenCalled();
    expect(s2.redanImporterade).toBe(2);
  });

  it("☠️ fem fel i följd stoppar körningen, och markören står kvar före felen", async () => {
    for (let n = 1; n <= 8; n++) lagg(n);
    importera.mockImplementation(async (p: AliExpressProduct) => {
      if (p.supplierProductId === `vevor:${sku(1)}`) return resultat(p);
      throw new Error("Wix svarar 503");
    });
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ utfall: "stoppad", stoppadAv: "fel_i_foljd", importerade: 1, fel: FEL_I_FOLJD });
    expect(lager.tillstand.markor).toBe(sku(1));
    expect(lager.tillstand.stoppIFoljd).toBe(1);
  });

  it("☠️ en full vallista i Wix är inget fel: fem i rad stoppar inte körningen", async () => {
    // 2026-12-11: "Storlek" var full. Räknades varje nekad artikel som fel hade fem i
    // rad stoppat körningen med markören före dem, och importen fastnat där.
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    for (let n = 1; n <= 8; n++) lagg(n);
    const brist = { name: "Storlek", renderType: "TEXT_CHOICES", befintliga: 1000, nya: 2, tak: 1000 };
    importera.mockImplementation(async (p: AliExpressProduct) => {
      if (p.supplierProductId === `vevor:${sku(1)}`) return resultat(p);
      throw new ValtakFulltError([brist]);
    });
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ utfall: "klar", stoppadAv: "klart", varvKlart: true, importerade: 1, fel: 0, valtak: 7 });
    expect(warn).toHaveBeenCalledWith("[vevor-import] hoppar över:", expect.stringContaining("Storlek"));
    expect(error).not.toHaveBeenCalled();
    // Ingen av dem fick en mappning eller spärr: de prövas igen i nästa varv.
    importera.mockClear();
    await korVevorImport(deps(), { ...schema, manuell: true });
    expect(importera).toHaveBeenCalledTimes(7);
    warn.mockRestore();
    error.mockRestore();
  });

  it("ett vanligt fel efter en full vallista räknas fortfarande som fel", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (let n = 1; n <= 3; n++) lagg(n);
    importera
      .mockImplementationOnce(async () => {
        throw new ValtakFulltError([{ name: "Storlek", renderType: "TEXT_CHOICES", befintliga: 1000, nya: 1, tak: 1000 }]);
      })
      .mockImplementationOnce(async () => {
        throw new Error("Wix svarar 503");
      });
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ importerade: 1, fel: 1, valtak: 1 });
    vi.restoreAllMocks();
  });

  it("☠️ en full vallista larmar samma dag, högst en gång per dygn, och utan artikelnummer", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (let n = 1; n <= 3; n++) lagg(n);
    importera.mockImplementation(async () => {
      throw new ValtakFulltError([{ name: "Storlek", renderType: "TEXT_CHOICES", befintliga: 1000, nya: 2, tak: 1000 }]);
    });
    await korVevorImport(deps(), schema);
    expect(larma).toHaveBeenCalledTimes(1);
    const [amne, text] = larma.mock.calls[0] as [string, string];
    expect(amne).toContain("vallista full");
    expect(text).toContain('"Storlek" (1000 av 1000 val)');
    expect(text).toContain("hoppade över 3 artiklar");
    for (let n = 1; n <= 3; n++) expect(text).not.toContain(sku(n));
    expect(lager.tillstand.valtakLarmAt).toBe(new Date(NU).toISOString());
    // Samma dygn: inget nytt larm, fast artiklarna hoppas över igen.
    klocka = NU + 3_600_000;
    await korVevorImport(deps(), { ...schema, manuell: true });
    expect(larma).toHaveBeenCalledTimes(1);
    // Ett dygn senare: ett nytt.
    klocka = NU + 25 * 3_600_000;
    await korVevorImport(deps(), { ...schema, manuell: true });
    expect(larma).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });

  it("en körning utan full vallista larmar inte, och torrläget larmar aldrig", async () => {
    lagg(1);
    await korVevorImport(deps(), schema);
    await korVevorImport(deps(), { ...schema, dryRun: true, manuell: true });
    expect(larma).not.toHaveBeenCalled();
    expect(lager.tillstand.valtakLarmAt).toBeNull();
  });

  it("ett enstaka fel flyttar markören, och artikeln prövas igen i nästa varv", async () => {
    lagg(1);
    lagg(2);
    importera.mockImplementationOnce(async () => {
      throw new Error("en trasig bild");
    });
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ utfall: "klar", importerade: 1, fel: 1, varvKlart: true });
    importera.mockClear();
    await korVevorImport(deps(), schema);
    expect(importera.mock.calls.map(([p]) => p.supplierProductId)).toEqual([`vevor:${sku(1)}`]);
  });

  it("larmet går vid tredje stoppet i följd, och högst en gång per dygn", async () => {
    lagg(1);
    prisunderlag.mockRejectedValue(new RabattFel("VEVOR PRO-rabatten saknas i konfigurationen"));
    for (let i = 0; i < STOPP_FOR_LARM - 1; i++) await korVevorImport(deps(), schema);
    expect(larma).not.toHaveBeenCalled();
    await korVevorImport(deps(), schema);
    expect(larma).toHaveBeenCalledTimes(1);
    await korVevorImport(deps(), schema);
    expect(larma).toHaveBeenCalledTimes(1);
    // En lyckad körning nollar räkningen.
    prisunderlag.mockResolvedValue({ rabatt: 0.0425, usdToSek: 10 });
    await korVevorImport(deps(), schema);
    expect(lager.tillstand.stoppIFoljd).toBe(0);
  });
});

describe("☠️ svaret", () => {
  it("bär inga artikelnummer, bara antal och Wix-id", async () => {
    lagg(1);
    lagg(2);
    sparaMappning.mockImplementationOnce(async () => {
      throw new Error(`mappningen för vevor:${sku(1)} föll`);
    });
    const s = await korVevorImport(deps(), schema);
    const text = JSON.stringify(s);
    expect(text).not.toMatch(/TESTSKUIMPORT/);
    expect(text).toContain("wix-000001");
  });
});

describe("steg 8: betyget, syskonen och recensionerna", () => {
  const syskon = (...n: number[]) => n.map((m) => ({ sku: sku(m), webbId: String(m).padStart(12, "0"), kanKopas: true }));
  const rec = (text: string, artikel: string | null = null) => ({ betyg: 5, text, datum: "2026-09-01", namn: "Test P.", artikel });

  it("☠️ lågt betyg med minst fem recensioner importeras inte, och en avläsning utan betyg väntar", async () => {
    // Tre olika varor (egna SPU:er).
    lagg(1, { spu: "11111", betyg: { snitt: 3.5, antal: 196 } });
    lagg(2, { spu: "22222", betyg: undefined });
    lagg(3, { spu: "33333", betyg: { snitt: 3.5, antal: 4 } });
    const s = await korVevorImport(deps(), schema);
    expect(s.hinder).toMatchObject({ lagt_betyg: 1, betyg_okant: 1 });
    expect(s.importerade).toBe(1);
    expect(importera).toHaveBeenCalledTimes(1);
  });

  it("☠️ en avläsning utan specifikation från före 2026-10-30 väntar, och ett sådant syskon får familjen att vänta", async () => {
    // Egna SPU:er: artikel 1 och 2 är olika varor och ingen SPU-grupp.
    lagg(1, { spu: "11111", spec: [], punkter: [] });
    lagg(2, { spu: "22222", spec: [], punkter: [], specKalla: null });
    lagg(3, { egenskaper: [["Färg", "Svart"]], syskon: syskon(4) });
    lagg(4, { egenskaper: [["Färg", "Vit"]], syskon: syskon(3), spec: [], punkter: [] });
    const s = await korVevorImport(deps(), schema);
    // Artikel 1 och 4 väntar på sin specifikation, och familjen 3+4 väntar på
    // syskonet: familjens flik visar varje varians värde (2026-10-30).
    expect(s.hinder).toMatchObject({ spec_okant: 2, syskon_vantar: 1 });
    // Bara artikel 2 (den lagade läsaren, sidan utan specifikation).
    expect(importera).toHaveBeenCalledTimes(1);
    expect(importera.mock.calls[0][0].variants.map((v: { supplierVariantId: string }) => v.supplierVariantId)).toEqual([sku(2)]);
  });

  it("syskonen blir EN produkt med en variant per artikel, och ett syskon som är slut följer med", async () => {
    lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2, 3) });
    lagg(2, { egenskaper: [["Färg", "Vit"]], syskon: syskon(1, 3) });
    lagg(3, { egenskaper: [["Färg", "Röd"]], syskon: syskon(1, 2), status: "slut", saldo: 0 });
    const s = await korVevorImport(deps(), schema);
    expect(importera).toHaveBeenCalledTimes(1);
    const p = importera.mock.calls[0][0] as AliExpressProduct;
    expect(p.variants.map((v) => [v.supplierVariantId, v.options.Färg, v.stock])).toEqual([
      [sku(1), "Svart", 12],
      [sku(2), "Vit", 12],
      [sku(3), "Röd", 0],
    ]);
    expect(s).toMatchObject({ importerade: 1, redanImporterade: 1, familjer: { sammanslagna: 1, varianter: 3 } });
    const [m] = await store.mappningarForLeverantorsId([`vevor:${sku(2)}`]);
    expect(m.supplierProductId).toBe(`vevor:${sku(1)}`);
    expect(m.vevorArtiklar).toEqual([`vevor:${sku(1)}`, `vevor:${sku(2)}`, `vevor:${sku(3)}`]);
    // Synken läser raden som en artikel per variant.
    const { artikelbild } = await import("@/lib/aosom/artiklar");
    expect(artikelbild(m, "vevor:").typ).toBe("flera");

    // ☠️ En omkörning skapar ingenting, inte heller när det slutsålda syskonet kommer tillbaka.
    importera.mockClear();
    lagg(3, { egenskaper: [["Färg", "Röd"]], syskon: syskon(1, 2) });
    const igen = await korVevorImport(deps(), { ...schema, manuell: true });
    expect(importera).not.toHaveBeenCalled();
    expect(igen.redanImporterade).toBe(3);
  });

  it("☠️ en ny artikel i en familj som redan finns blir ingen egen produkt", async () => {
    lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2) });
    lagg(2, { egenskaper: [["Färg", "Vit"]], syskon: syskon(1) });
    await korVevorImport(deps(), schema);
    importera.mockClear();
    lagg(4, { egenskaper: [["Färg", "Blå"]], syskon: syskon(1, 2) });
    const s = await korVevorImport(deps(), { ...schema, manuell: true });
    expect(importera).not.toHaveBeenCalled();
    expect(s.hinder.syskon_finns).toBe(1);
  });

  it("☠️ ett syskon som redan har en egen produkt följer inte med", async () => {
    await store.saveMapping({
      supplierProductId: `vevor:${sku(2)}`,
      supplier: "vevor",
      wixProductId: "wix-befintlig",
      variants: [{ supplierVariantId: sku(2), sku: "FP-b", choices: {}, costUsd: 1 }],
      vevorArtiklar: [`vevor:${sku(2)}`],
    } as never);
    lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2) });
    lagg(2, { egenskaper: [["Färg", "Vit"]], syskon: syskon(1) });
    const s = await korVevorImport(deps(), schema);
    expect(importera).toHaveBeenCalledTimes(1);
    expect((importera.mock.calls[0][0] as AliExpressProduct).variants).toHaveLength(1);
    expect(s).toMatchObject({ importerade: 1, redanImporterade: 1, familjer: { sammanslagna: 0 } });
  });

  it("syskon som inte går att skilja åt blir egna produkter, och räknas", async () => {
    lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2) });
    lagg(2, { egenskaper: [["Storlek", "S"]], syskon: syskon(1) });
    const s = await korVevorImport(deps(), schema);
    expect(importera).toHaveBeenCalledTimes(2);
    // Det andra syskonet ser att det första redan har en egen produkt, och är då ensamt.
    expect(s.familjer?.ejSammanslagna.olika_axlar).toBe(1);
  });

  it("☠️ ett länkat syskon med annan effekt blir en egen produkt (familjeregeln, Leonard 2026-10-30)", async () => {
    lagg(1, { egenskaper: [["Kraft", "850 W"]], syskon: syskon(2) });
    lagg(2, { egenskaper: [["Kraft", "1800 W"]], syskon: syskon(1) });
    const s = await korVevorImport(deps(), schema);
    expect(importera).toHaveBeenCalledTimes(2);
    for (const c of importera.mock.calls) expect((c[0] as AliExpressProduct).variants).toHaveLength(1);
    expect(s.familjer).toMatchObject({ sammanslagna: 0 });
    expect(s.familjer?.ejSammanslagna.funktion).toBe(1);
  });

  it("artiklar med samma SPU utan länkar blir en produkt när bara färgen skiljer", async () => {
    const hink = (n: number, farg: string) =>
      lagg(n, {
        spu: "55555",
        namn: `VEVOR Testhink ${farg}`,
        egenskaper: [],
        syskon: [],
        spec: [["Artikelmodellnummer", `TEST-${n}`], ["Färg", farg], ["Material", "Plast"]],
      });
    hink(1, "Svart");
    hink(2, "Vit");
    lagg(3, { spu: "66666" });
    const s = await korVevorImport(deps(), schema);
    expect(importera).toHaveBeenCalledTimes(2);
    const p = importera.mock.calls[0][0] as AliExpressProduct;
    expect(p.variants.map((v) => [v.supplierVariantId, v.options.Färg])).toEqual([
      [sku(1), "Svart"],
      [sku(2), "Vit"],
    ]);
    expect(s.familjer).toMatchObject({ sammanslagna: 1, varianter: 2, spu: 1 });
    // Den andra hinken är redan med i familjen och blir ingen egen produkt.
    expect(s.redanImporterade).toBe(1);
  });

  it("☠️ ett ensamt syskon i en länkad familjs SPU blir ingen SPU-grupp", async () => {
    lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2) });
    lagg(2, { egenskaper: [["Färg", "Vit"]], syskon: syskon(1) });
    lagg(3, { egenskaper: [["Färg", "Röd"]], syskon: [] });
    const s = await korVevorImport(deps(), schema);
    expect(importera).toHaveBeenCalledTimes(2);
    expect(s.hinder.syskon_finns).toBe(0);
    expect(s.familjer).toMatchObject({ sammanslagna: 1, spu: 0 });
  });

  it("☠️ ett syskon utan betyg gör att familjen väntar", async () => {
    lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2) });
    lagg(2, { egenskaper: [["Färg", "Vit"]], syskon: syskon(1), status: "slut", saldo: 0, betyg: undefined });
    const s = await korVevorImport(deps(), schema);
    expect(importera).not.toHaveBeenCalled();
    expect(s.hinder).toMatchObject({ syskon_vantar: 1, betyg_okant: 0 });
  });

  const sida = (n: number, over: Partial<Sidrad> = {}): Sidrad => ({
    webbId: String(n).padStart(12, "0"),
    sokvag: `/test-${n}`,
    klass: "katalog",
    nastaLasning: LASTAT,
    sku: null,
    senastForsokAt: null,
    senastUtfall: null,
    senastOkAt: null,
    iKartan: true,
    saknadIKartanSedan: null,
    saknasForstaAt: null,
    borta: false,
    ...over,
  });

  it("☠️ ett syskon som inte lästs men står i läsarens kö gör att familjen väntar", async () => {
    lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2) });
    lager.sidor.set(sida(2).webbId, sida(2));
    const s = await korVevorImport(deps(), schema);
    expect(importera).not.toHaveBeenCalled();
    expect(s.hinder.syskon_vantar).toBe(1);

    // När syskonet lästs blir det en familj.
    lagg(2, { egenskaper: [["Färg", "Vit"]], syskon: syskon(1) });
    const sen = await korVevorImport(deps(), { ...schema, manuell: true });
    expect(importera).toHaveBeenCalledTimes(1);
    expect(sen.familjer).toMatchObject({ sammanslagna: 1, varianter: 2 });
  });

  it("☠️ ett oläst syskon som inte står i kön, är borta eller inte går att läsa väntar familjen inte på", async () => {
    for (const rad of [undefined, sida(2, { borta: true }), sida(2, { senastUtfall: "saknas" }), sida(2, { senastUtfall: "tolkningsfel:ej_produktsida" })]) {
      lager = new MinnesVevorImportLager();
      lager.tillstand.aktiv = true;
      store = new MemoryStore();
      importera.mockClear();
      lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2) });
      if (rad) lager.sidor.set(rad.webbId, rad);
      const s = await korVevorImport(deps(), schema);
      expect(importera, JSON.stringify(rad ?? null)).toHaveBeenCalledTimes(1);
      expect(s.hinder.syskon_vantar).toBe(0);
    }
  });

  it("recensionerna från hela familjen sparas på produkten, och ett fel där fäller inte importen", async () => {
    lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2), recensioner: [rec("Stabil vagn, rullar fint i sanden.", sku(1))] });
    lagg(2, { egenskaper: [["Färg", "Vit"]], syskon: syskon(1), recensioner: [rec("Bra pris och snabb montering, nöjd.", sku(2))] });
    lagg(3, { recensioner: [rec("Fungerar som den ska efter en månad.", sku(3))] });
    sparaRecensioner.mockImplementationOnce(async (_id: string, r: unknown[]) => r.length).mockRejectedValueOnce(new Error("Wix svarade inte"));
    const s = await korVevorImport(deps(), schema);
    expect(sparaRecensioner).toHaveBeenCalledTimes(2);
    expect(sparaRecensioner.mock.calls[0][1].map((r: { text: string }) => r.text)).toEqual([
      "Stabil vagn, rullar fint i sanden.",
      "Bra pris och snabb montering, nöjd.",
    ]);
    // ☠️ På en familj bär recensionen varianten kunden köpte ("Köpt: …", 2026-10-30).
    expect(sparaRecensioner.mock.calls[0][1].map((r: { kopt?: string }) => r.kopt)).toEqual(["Svart", "Vit"]);
    // En ensam produkt får ingen variant.
    expect(sparaRecensioner.mock.calls[1][1].map((r: { kopt?: string }) => r.kopt)).toEqual([undefined]);
    expect(s).toMatchObject({ importerade: 2, fel: 0, recensioner: { lasta: 3, sparade: 2, produkter: 1, fel: 1 } });
  });

  it("☠️ bara recensioner om produktens egna artiklar sparas (2026-10-30)", async () => {
    // VEVOR visar familjens recensioner på varje artikel: här en recension av
    // en annan artikel och en vars artikel inte går att avgöra.
    lagg(1, {
      recensioner: [
        rec("Stabil vagn, rullar fint i sanden.", sku(1)),
        rec("Den större modellen är bättre.", sku(9)),
        rec("Vet inte vilken jag köpte.", null),
      ],
    });
    const s = await korVevorImport(deps(), schema);
    expect(sparaRecensioner.mock.calls[0][1].map((r: { text: string }) => r.text)).toEqual(["Stabil vagn, rullar fint i sanden."]);
    expect(s.recensioner).toMatchObject({ lasta: 1, sparade: 1 });
  });

  it("☠️ en avläsning som inte säger vilken artikel recensionerna gäller väntar på nästa läsning", async () => {
    lagg(1, { recensioner: [{ betyg: 5, text: "Från den gamla läsaren.", datum: null, namn: null }] });
    // En annan vara (egen SPU), så att de två inte blir en SPU-grupp.
    lagg(2, { spu: "67890", recensioner: [] });
    const s = await korVevorImport(deps(), schema);
    expect(s.hinder).toMatchObject({ recension_okand: 1 });
    expect(importera).toHaveBeenCalledTimes(1);
  });

  it("en produkt utan recensioner anropar inte recensionslagret", async () => {
    lagg(1);
    await korVevorImport(deps(), schema);
    expect(sparaRecensioner).not.toHaveBeenCalled();
  });

  it("☠️ samma foto under två artiklars adresser laddas upp en gång och blir gemensamt", async () => {
    lagg(1, { egenskaper: [["Storlek", "S"]], syskon: syskon(2) });
    lagg(2, { egenskaper: [["Storlek", "M"]], syskon: syskon(1) });
    // Samma innehåll på varje plats i båda artiklarna: storlekarna har samma foton.
    bildnycklar.mockImplementation(async (urls: string[]) => {
      const ut = new Map<string, string>();
      for (const u of urls) ut.set(u, `md5-${u.replace(/us%2F[^%]+%2F/, "")}`);
      return ut;
    });
    const s = await korVevorImport(deps(), schema);
    expect(bildnycklar).toHaveBeenCalledTimes(1);
    const p = importera.mock.calls[0][0] as AliExpressProduct;
    const enaArtikeln = p.imageUrls.filter((u) => u.includes(sku(1)));
    expect(p.imageUrls).toEqual(enaArtikeln);
    expect(p.gemensammaBilder).toEqual(p.imageUrls);
    expect(p.valBilder).toEqual({ Storlek: {} });
    expect(s.familjer?.gemensammaBilder).toBe(p.imageUrls.length);
  });

  it("torrläget räknar familjen och skriver ingenting", async () => {
    lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2) });
    lagg(2, { egenskaper: [["Färg", "Vit"]], syskon: syskon(1) });
    const s = await korVevorImport(deps(), { ...schema, dryRun: true });
    expect(bildnycklar).not.toHaveBeenCalled();
    expect(importera).not.toHaveBeenCalled();
    expect(sparaMappning).not.toHaveBeenCalled();
    expect(s).toMatchObject({ importerade: 1, redanImporterade: 1, familjer: { sammanslagna: 1, varianter: 2 } });
  });

  it("☠️ en familj utan mappningsrad spärrar varje artikel på den", async () => {
    lagg(1, { egenskaper: [["Färg", "Svart"]], syskon: syskon(2) });
    lagg(2, { egenskaper: [["Färg", "Vit"]], syskon: syskon(1) });
    sparaMappning.mockRejectedValueOnce(new Error("Wix tog inte emot raden"));
    const s = await korVevorImport(deps(), schema);
    expect(s.foraldralosa).toHaveLength(1);
    expect(lager.tillstand.foraldralosa.map((f) => f.sku)).toEqual([sku(1), sku(2)]);
    importera.mockClear();
    await korVevorImport(deps(), { ...schema, manuell: true });
    expect(importera).not.toHaveBeenCalled();
  });
});

describe("kategorierna (Leonards ja 2026-10-31)", () => {
  const kat = (l1: string, l2: string, l3: string) => [
    { id: "1", namn: l1 },
    { id: "2", namn: l2 },
    { id: "3", namn: l3 },
  ];

  it("en vara med en regel kopplas till avdelning och underkategori efter att raden skrivits", async () => {
    lagg(1, { kategorier: kat("Verktyg", "Svetsning och lödning", "Svetsmaskiner"), namn: "Svetsmaskin 200 A" });
    const s = await korVevorImport(deps(), schema);
    expect(kopplaKategorier).toHaveBeenCalledTimes(1);
    expect(kopplaKategorier.mock.calls[0][1]).toEqual({ avdelning: "Verktyg & Maskiner", kategori: "Svetsning" });
    // Raden fanns före kopplingen.
    expect(sparaMappning.mock.invocationCallOrder[0]).toBeLessThan(kopplaKategorier.mock.invocationCallOrder[0]);
    expect(s.kategorier).toEqual({ kopplade: 1, omappade: 0, vapenskap: 0, spritapparat: 0, fel: 0 });
  });

  it("☠️ ett vapenskåp får ingen kategori och märks på raden, så att det inte kan publiceras", async () => {
    lagg(1, { kategorier: kat("Verktyg", "Säkerhet och trygghet", "Kassaskåp"), namn: "Vapenskåp för 5 gevär" });
    const s = await korVevorImport(deps(), schema);
    expect(kopplaKategorier).not.toHaveBeenCalled();
    const [m] = await store.mappningarForLeverantorsId([`vevor:${sku(1)}`]);
    expect(m.vevorGranskning?.vapenskap).toBe(true);
    expect(s.kategorier).toEqual({ kopplade: 0, omappade: 0, vapenskap: 1, spritapparat: 0, fel: 0 });
  });

  it("☠️ ett vapenskåp bland en familjs artiklar märker hela produkten och ger ingen kategori", async () => {
    const svets = kat("Verktyg", "Svetsning och lödning", "Svetsmaskiner");
    const syskon = (...n: number[]) => n.map((m) => ({ sku: sku(m), webbId: String(m).padStart(12, "0"), kanKopas: true }));
    lagg(1, { kategorier: svets, namn: "Förvaringsskåp i stål", egenskaper: [["Färg", "Svart"]], syskon: syskon(2) });
    lagg(2, { kategorier: svets, namn: "Vapenskåp för 5 gevär", egenskaper: [["Färg", "Vit"]], syskon: syskon(1) });
    const s = await korVevorImport(deps(), schema);
    expect(kopplaKategorier).not.toHaveBeenCalled();
    const [m] = await store.mappningarForLeverantorsId([`vevor:${sku(1)}`]);
    expect(m.vevorGranskning?.vapenskap).toBe(true);
    expect(s.kategorier).toMatchObject({ kopplade: 0, vapenskap: 1 });
  });

  it("☠️ en vara i Hjälpmedel flaggas för Leonards granskning, också när namnet inte låter som vård", async () => {
    lagg(1, { kategorier: kat("Bad", "Badrumssäkerhet", "Duschstolar"), namn: "Hopfällbar duschstol i teak" });
    lagg(2, { kategorier: kat("Verktyg", "Svetsning och lödning", "Svetsmaskiner"), namn: "Svetsmaskin" });
    await korVevorImport(deps(), schema);
    const [hjalp] = await store.mappningarForLeverantorsId([`vevor:${sku(1)}`]);
    const [svets] = await store.mappningarForLeverantorsId([`vevor:${sku(2)}`]);
    expect(hjalp.vevorGranskning?.medicinteknik).toBe(true);
    expect(svets.vevorGranskning?.medicinteknik).toBe(false);
    expect(kopplaKategorier.mock.calls.map((c) => c[1])).toContainEqual({ avdelning: "Skönhet & Hälsa", kategori: "Hjälpmedel" });
  });

  it("☠️ en spritapparat får ingen kategori och märks på raden (alkohollagen 2 kap. 1 §)", async () => {
    lagg(1, { kategorier: kat("Kök", "Bordsartiklar och bardisk", "Bryggutrustning"), namn: "Alkoholdestillator, 30 l" });
    const s = await korVevorImport(deps(), schema);
    expect(kopplaKategorier).not.toHaveBeenCalled();
    const [m] = await store.mappningarForLeverantorsId([`vevor:${sku(1)}`]);
    expect(m.vevorGranskning?.spritapparat).toBe(true);
    expect(m.vevorGranskning?.vapenskap).toBeUndefined();
    expect(s.kategorier).toEqual({ kopplade: 0, omappade: 0, vapenskap: 0, spritapparat: 1, fel: 0 });
  });

  it("en vara utan regel importeras utan kategori och räknas", async () => {
    lagg(1);
    const s = await korVevorImport(deps(), schema);
    expect(kopplaKategorier).not.toHaveBeenCalled();
    const [m] = await store.mappningarForLeverantorsId([`vevor:${sku(1)}`]);
    expect(m.vevorGranskning?.vapenskap).toBeUndefined();
    expect(s.kategorier).toMatchObject({ kopplade: 0, omappade: 1 });
  });

  it("☠️ ett fel i kopplingen fäller inte importen: produkten och raden finns, felet räknas", async () => {
    kopplaKategorier.mockRejectedValueOnce(new Error("Wix 500"));
    lagg(1, { kategorier: kat("Verktyg", "Svetsning och lödning", "Svetsmaskiner"), namn: "Svetsmaskin" });
    lagg(2, { kategorier: kat("Verktyg", "Svetsning och lödning", "Svetsmaskiner"), namn: "Svetsmaskin" });
    const s = await korVevorImport(deps(), schema);
    expect(s).toMatchObject({ importerade: 2, fel: 0 });
    expect(s.kategorier).toMatchObject({ kopplade: 1, fel: 1 });
  });

  it("torrläget kopplar ingenting men räknar vad som hade kopplats", async () => {
    lagg(1, { kategorier: kat("Verktyg", "Svetsning och lödning", "Svetsmaskiner"), namn: "Svetsmaskin" });
    lagg(2, { kategorier: kat("Verktyg", "Säkerhet och trygghet", "Kassaskåp"), namn: "Pistolskåp" });
    const s = await korVevorImport(deps(), { ...schema, dryRun: true, manuell: true });
    expect(kopplaKategorier).not.toHaveBeenCalled();
    expect(s.kategorier).toEqual({ kopplade: 1, omappade: 0, vapenskap: 1, spritapparat: 0, fel: 0 });
  });
});
