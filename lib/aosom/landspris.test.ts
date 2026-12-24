// Pris och lager i ett annat land. Alla artikelnummer, belopp, kurser och
// multiplikatorer här är påhittade.
import { describe, expect, it } from "vitest";
import type { PricingRules } from "../import/types";
import type { FulfillmentTask } from "../orders/types";
import type { ProductMappingRecord } from "../store";
import type { AosomRow } from "./feed";
import { UnderlagetOfullstandigt } from "./frakt-per-land";
import { regelprisILand } from "./landsortiment";
import { korLandspris, raknaLandspris, STATUSRAD, tolkaMultiplikator, type LandsprisDeps, type Landsprisrad } from "./landspris";
import { MIN_FEED_RADER } from "./sync";

const NU = Date.parse("2026-12-24T15:00:00Z");
const REGLER: PricingRules = {
  usdToSek: 10.5, vatRatePercent: 25, defaultMultiplier: 1.1, fixedSurchargeSek: 0,
  categoryMultipliers: {}, tiersEnabled: false, tiers: [], rounding: "charm99",
};
const KURSER = { eurToSek: 11, eurToLokal: 7.5 };
const UNDERLAG = { land: "DK" as const, regler: REGLER, multiplikator: 1.5, kurser: KURSER, nuMs: NU };

function rad(sku: string, over: Partial<AosomRow> = {}): AosomRow {
  return {
    sku, name: "Gartenbank aus Holz", url: "", imageUrls: [], category: "Garten > Gartenmöbel", color: "", material: "",
    size: "", packageSize: "", weightKg: null, descriptionHtml: "<p>Stabile Bank aus Holz.</p>", bulletsHtml: "",
    qty: 5, normalPriceEur: null, wholesaleEur: 100, seFreightEur: 20, rowIndex: 1, fraktPerLand: { SE: 20, DK: 10 }, ...over,
  };
}
const enkel = (id = "p1", artikel = "TEST-1"): ProductMappingRecord =>
  ({ wixProductId: id, supplier: "aosom", supplierProductId: `aosom:${artikel}`, variants: [{ supplierVariantId: artikel, sku: "s", choices: {} }] }) as unknown as ProductMappingRecord;
const farger = (id = "p2"): ProductMappingRecord =>
  ({
    wixProductId: id, supplier: "aosom", supplierProductId: "aosom:TEST-1",
    variants: [
      { supplierVariantId: "TEST-1", wixVariantId: "v1", sku: "s1", choices: { Färg: "Svart" } },
      { supplierVariantId: "TEST-2", wixVariantId: "v2", sku: "s2", choices: { Färg: "Vit" } },
    ],
  }) as unknown as ProductMappingRecord;
const flode = (...r: AosomRow[]) => new Map(r.map((x) => [x.sku, x] as const));
const sald = (over: Partial<FulfillmentTask>): FulfillmentTask =>
  ({ wixCatalogItemId: "p1", quantity: 1, status: "pending", variantChoices: {}, ...over }) as FulfillmentTask;

const rakna = (m: ProductMappingRecord | undefined, r: Map<string, AosomRow>, over: { synlig?: boolean; salda?: FulfillmentTask[] } = {}) =>
  raknaLandspris(m?.wixProductId ?? "p1", { mappning: m, synlig: over.synlig ?? true, perArtikel: r, salda: over.salda ?? [] }, UNDERLAG);

describe("tolkaMultiplikator", () => {
  it("läser talet med komma eller punkt", () => {
    expect(tolkaMultiplikator("1,5")).toBe(1.5);
    expect(tolkaMultiplikator(" 1.5 ")).toBe(1.5);
  });
  it("☠️ saknad eller orimlig stoppar jobbet: husets multiplikator används aldrig i stället", () => {
    for (const v of [undefined, "", "abc", "0,9", "15", "1,5 %", "-2"]) expect(() => tolkaMultiplikator(v)).toThrow(UnderlagetOfullstandigt);
  });
  it("felet säger aldrig vilket tal som stod där", () => {
    expect(() => tolkaMultiplikator("15")).toThrow(/^(?!.*15)/);
  });
});

describe("regelprisILand med landets egen multiplikator", () => {
  it("ersätter husets, och avrundar likadant", () => {
    const eget = regelprisILand(rad("A"), "DK", REGLER, KURSER, 1.5);
    const samma = regelprisILand(rad("A"), "DK", { ...REGLER, defaultMultiplier: 1.5 }, KURSER);
    expect(eget).toBe(samma);
    expect(eget).toBeGreaterThan(regelprisILand(rad("A"), "DK", REGLER, KURSER)!);
  });
});

describe("raknaLandspris", () => {
  it("en vanlig vara får pris och Aosoms saldo", () => {
    const r = rakna(enkel(), flode(rad("TEST-1", { qty: 7 })));
    expect(r).toMatchObject({ saljbar: true, skal: [], varianter: [{ variant: null, lager: 7 }] });
    expect(r.pris).toBe(regelprisILand(rad("TEST-1"), "DK", REGLER, KURSER, 1.5));
    expect(r.varianter[0].pris).toBe(r.pris);
  });

  it("☠️ slut hos Aosom går inte att köpa, men priset finns kvar och inget är fel", () => {
    const r = rakna(enkel(), flode(rad("TEST-1", { qty: 0 })));
    expect(r).toMatchObject({ saljbar: false, skal: [], varianter: [{ lager: 0 }] });
    expect(r.pris).toBeGreaterThan(0);
  });

  it("det vi har sålt men Aosom inte visar än dras av", () => {
    const f = flode(rad("TEST-1", { qty: 2 }));
    expect(rakna(enkel(), f, { salda: [sald({})] }).varianter[0].lager).toBe(1);
    expect(rakna(enkel(), f, { salda: [sald({ quantity: 3 })] })).toMatchObject({ saljbar: false, varianter: [{ lager: 0 }] });
    // En order för en annan vara, och en gammal beställning, rör ingenting.
    expect(rakna(enkel(), f, { salda: [sald({ wixCatalogItemId: "annan" })] }).varianter[0].lager).toBe(2);
    expect(rakna(enkel(), f, { salda: [sald({ status: "ordered", orderedAt: "2026-12-20T00:00:00Z" })] }).varianter[0].lager).toBe(2);
  });

  it("varje färg får sitt eget pris och lager, och en såld färg dras från sin egen", () => {
    const f = flode(rad("TEST-1", { qty: 4 }), rad("TEST-2", { qty: 6, wholesaleEur: 200 }));
    const r = rakna(farger(), f, { salda: [sald({ wixCatalogItemId: "p2", wixVariantId: "v2", quantity: 2 })] });
    expect(r.varianter.map((v) => [v.variant, v.lager])).toEqual([["v1", 4], ["v2", 4]]);
    expect(r.varianter[1].pris).toBeGreaterThan(r.varianter[0].pris!);
    expect(r.pris).toBe(r.varianter[0].pris);
  });

  it("en färg som inte går att skicka stoppas, och de andra säljs", () => {
    const r = rakna(farger(), flode(rad("TEST-1", { fraktPerLand: { DK: 999.9 } }), rad("TEST-2")));
    expect(r.varianter[0]).toEqual({ variant: "v1", pris: null, lager: 0 });
    expect(r).toMatchObject({ saljbar: true, skal: ["ej_skeppbar"] });
    expect(r.pris).toBe(r.varianter[1].pris);
  });

  it("priset på sidan är lägsta priset som går att köpa, annars lägsta kända", () => {
    const billig = rad("TEST-1", { qty: 0 });
    const dyr = rad("TEST-2", { wholesaleEur: 300, qty: 2 });
    const r = rakna(farger(), flode(billig, dyr));
    expect(r.pris).toBe(r.varianter[1].pris);
    expect(rakna(farger(), flode(billig, { ...dyr, qty: 0 })).pris).toBe(r.varianter[0].pris);
  });

  it("☠️ allt som stoppar hela varan ger ett skäl, inget pris och inget lager", () => {
    const f = flode(rad("TEST-1"), rad("TEST-2"));
    const fall: [Landsprisrad, string][] = [
      [rakna(undefined, f), "ingen_koppling"],
      [rakna(enkel(), f, { synlig: false }), "dold_i_sverige"],
      [rakna({ ...enkel(), supplier: "vevor", supplierProductId: "vevor:TEST-1" } as ProductMappingRecord, f), "ingen_koppling"],
      [rakna({ ...farger(), variants: farger().variants.map((v) => ({ ...v, wixVariantId: "v1" })) } as ProductMappingRecord, f), "tvetydig"],
      [rakna(enkel(), flode(rad("TEST-1", { descriptionHtml: "<p>Mit LED-Beleuchtung und Akku.</p>" }))), "el_eller_batteri"],
    ];
    for (const [r, skal] of fall) {
      expect(r.skal, skal).toEqual([skal]);
      expect(r).toMatchObject({ saljbar: false, pris: null });
      expect(r.varianter.every((v) => v.pris === null && v.lager === 0)).toBe(true);
    }
  });

  it("varianternas skäl: saknas i flödet, utan inköpspris, för dyr frakt", () => {
    expect(rakna(enkel(), flode()).skal).toEqual(["saknas_i_flodet"]);
    expect(rakna(enkel(), flode(rad("TEST-1", { wholesaleEur: null }))).skal).toEqual(["utan_inkopspris"]);
    expect(rakna(enkel(), flode(rad("TEST-1", { wholesaleEur: 5 }))).skal).toEqual(["frakttung"]);
  });
});

describe("korLandspris", () => {
  const fyllnad = Array.from({ length: MIN_FEED_RADER }, (_, i) => rad(`FYLL-${i}`));
  function deps(over: Partial<LandsprisDeps> = {}): LandsprisDeps & { sparade: { id: string; data: Record<string, unknown> }[] } {
    const sparade: { id: string; data: Record<string, unknown> }[] = [];
    return {
      sparade,
      hamtaFlodet: async () => [...fyllnad, rad("TEST-1"), rad("TEST-2")],
      varor: async () => ["p1", "p2"],
      mappningar: async () => new Map([["p1", enkel()], ["p2", farger()]]),
      synliga: async (ids) => new Set(ids),
      salda: async () => [],
      regler: async () => REGLER,
      multiplikator: async () => "1,5",
      forra: async () => new Map(),
      spara: async (r) => {
        sparade.push(...r);
        return { fel: [] };
      },
      kurser: KURSER,
      nu: () => NU,
      ...over,
    };
  }

  it("sparar en rad per vara och en statusrad", async () => {
    const d = deps();
    const s = await korLandspris("DK", { dryRun: false }, d);
    expect(s).toMatchObject({ varor: 2, saljbara: 2, slut: 0, stoppade: 0, andrade: 2, fel: 0 });
    expect(d.sparade.map((r) => r.id)).toEqual(["p1", "p2", STATUSRAD]);
    expect(d.sparade[0].data).toMatchObject({ saljbar: true, skal: [] });
    expect(d.sparade[2].data).toMatchObject({ tid: new Date(NU).toISOString(), varor: 2, saljbara: 2 });
  });

  it("skriver bara det som ändrats, och statusraden varje gång", async () => {
    const forsta = deps();
    await korLandspris("DK", { dryRun: false }, forsta);
    const forra = new Map(forsta.sparade.map((r) => [r.id, r.data] as const));
    const d = deps({ forra: async () => forra });
    expect(await korLandspris("DK", { dryRun: false }, d)).toMatchObject({ andrade: 0 });
    expect(d.sparade.map((r) => r.id)).toEqual([STATUSRAD]);
  });

  it("torrkörningen skriver ingenting", async () => {
    const d = deps();
    expect(await korLandspris("DK", { dryRun: true }, d)).toMatchObject({ dryRun: true, andrade: 2 });
    expect(d.sparade).toEqual([]);
  });

  it("☠️ en halv varufil, en saknad landskolumn eller en saknad multiplikator skriver ingenting", async () => {
    for (const over of [
      { hamtaFlodet: async () => fyllnad.slice(0, 10) },
      { hamtaFlodet: async () => fyllnad.map((r) => ({ ...r, fraktPerLand: { SE: 1 } })) },
      { multiplikator: async () => undefined },
    ] as Partial<LandsprisDeps>[]) {
      const d = deps(over);
      await expect(korLandspris("DK", { dryRun: false }, d)).rejects.toThrow(UnderlagetOfullstandigt);
      expect(d.sparade).toEqual([]);
    }
  });

  it("ett sparfel räknas och hörs", async () => {
    const d = deps({ spara: async (r) => ({ fel: r.slice(0, 1).map((x) => ({ id: x.id, fel: "nej" })) }) });
    expect((await korLandspris("DK", { dryRun: false }, d)).fel).toBeGreaterThan(0);
  });

  it("☠️ svaret bär varken pris, artikelnummer eller multiplikator", async () => {
    const s = JSON.stringify(await korLandspris("DK", { dryRun: false }, deps()));
    expect(s).not.toMatch(/TEST-|1\.5|1,5|pris/i);
  });

  it("utan varor görs ingenting", async () => {
    const d = deps({ varor: async () => [] });
    expect(await korLandspris("DK", { dryRun: false }, d)).toMatchObject({ varor: 0, andrade: 0 });
    expect(d.sparade).toEqual([]);
  });
});
