// Pris och lager i ett annat land. Alla artikelnummer, belopp, kurser och
// multiplikatorer här är påhittade.
import { describe, expect, it } from "vitest";
import type { PricingRules } from "../import/types";
import type { FulfillmentTask } from "../orders/types";
import type { ProductMappingRecord } from "../store";
import type { AosomRow } from "./feed";
import { UnderlagetOfullstandigt } from "./frakt-per-land";
import { regelprisILand } from "./landsortiment";
import type { Leverantorsrad } from "../sync/leverantorsrad";
import { korLandspris, LAGERTAK, raknaLandspris, STATUSRAD, tolkaMultiplikator, type LandsprisDeps, type Landsprisrad } from "./landspris";
import { MIN_FEED_RADER } from "./sync";

const NU = Date.parse("2026-12-24T15:00:00Z");
const REGLER: PricingRules = {
  usdToSek: 10.5, vatRatePercent: 25, defaultMultiplier: 1.1, fixedSurchargeSek: 0,
  categoryMultipliers: {}, tiersEnabled: false, tiers: [], rounding: "charm99",
};
const KURSER = { eurToSek: 11, eurToLokal: 7.5 };
const UNDERLAG = { land: "DK" as const, regler: REGLER, multiplikator: 1.5, kurser: KURSER, nuMs: NU, elTillatet: false };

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
    expect(r.varianter[0]).toEqual({ variant: "v1", pris: null, lager: 0, golv: null, hist: [] });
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
      [rakna({ ...enkel(), supplier: "aliexpress", supplierProductId: "123" } as ProductMappingRecord, f), "ingen_koppling"],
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

describe("en vara som är märkt med el", () => {
  it("☠️ stoppas tills el är tillåtet, också när leverantörens text inte säger något", () => {
    const f = flode(rad("TEST-1"));
    const v = { mappning: enkel(), synlig: true, perArtikel: f, salda: [], el: true };
    expect(raknaLandspris("p1", v, UNDERLAG)).toMatchObject({ skal: ["el_eller_batteri"], pris: null, saljbar: false });
    expect(raknaLandspris("p1", v, { ...UNDERLAG, elTillatet: true })).toMatchObject({ skal: [], saljbar: true });
    const led = { ...v, el: false, perArtikel: flode(rad("TEST-1", { descriptionHtml: "<p>Mit LED-Beleuchtung und Akku.</p>" })) };
    expect(raknaLandspris("p1", led, { ...UNDERLAG, elTillatet: true })).toMatchObject({ skal: [], saljbar: true });
  });
});

describe("en vara som ska ha energimärke", () => {
  it("☠️ stoppas tills märket finns, också när el är tillåtet", () => {
    const v = { mappning: enkel(), synlig: true, perArtikel: flode(rad("TEST-1")), salda: [], energi: true };
    expect(raknaLandspris("p1", v, UNDERLAG)).toMatchObject({ skal: ["saknar_energimarke"], pris: null, saljbar: false });
    expect(raknaLandspris("p1", { ...v, el: true }, { ...UNDERLAG, elTillatet: true })).toMatchObject({ skal: ["saknar_energimarke"], saljbar: false });
    expect(raknaLandspris("p1", { ...v, energi: false }, UNDERLAG)).toMatchObject({ skal: [], saljbar: true });
  });
});

describe("en vara som väntar på ett besked", () => {
  it("står still tills beskedet har kommit, också när el är tillåtet", () => {
    const v = { mappning: enkel(), synlig: true, perArtikel: flode(rad("TEST-1")), salda: [], vantar: true };
    expect(raknaLandspris("p1", v, UNDERLAG)).toMatchObject({ skal: ["vantar_pa_besked"], pris: null, saljbar: false });
    expect(raknaLandspris("p1", { ...v, el: true, energi: true }, { ...UNDERLAG, elTillatet: true })).toMatchObject({ skal: ["vantar_pa_besked"], saljbar: false });
    expect(raknaLandspris("p1", { ...v, vantar: false }, UNDERLAG)).toMatchObject({ skal: [], saljbar: true });
  });
});

describe("lagret", () => {
  it("skrivs aldrig högre än så många som går att köpa, så att raden står still när hyllan är full", () => {
    expect(rakna(enkel(), flode(rad("TEST-1", { qty: 900 }))).varianter[0].lager).toBe(LAGERTAK);
    expect(rakna(enkel(), flode(rad("TEST-1", { qty: LAGERTAK - 1 }))).varianter[0].lager).toBe(LAGERTAK - 1);
  });
});

describe("raknaLandspris, VEVOR", () => {
  const vevor = (id = "w1"): ProductMappingRecord =>
    ({ wixProductId: id, supplier: "vevor", supplierProductId: "vevor:V-1", variants: [{ supplierVariantId: "V-1", sku: "s", choices: {} }] }) as unknown as ProductMappingRecord;
  const besked = (over: Partial<Leverantorsrad> = {}): Leverantorsrad => ({
    leverantor: "vevor", artikel: "V-1", status: "i_lager", saldo: 9, landadKostnadSek: 1000, forraLandadKostnadSek: 1000, lastAt: "2026-12-24T14:00:00Z", ...over,
  });
  const ut = (b: Leverantorsrad | undefined, over: { fore?: Record<string, unknown>; salda?: FulfillmentTask[] } = {}) =>
    raknaLandspris("w1", { mappning: vevor(), synlig: true, perArtikel: new Map(), vevor: new Map(b ? [["V-1", b]] : []), salda: over.salda ?? [], fore: over.fore }, UNDERLAG);

  it("får landets pris ur den svenska landade kostnaden, och VEVOR:s saldo", () => {
    const r = ut(besked());
    expect(r).toMatchObject({ saljbar: true, skal: [], varianter: [{ variant: null, lager: 9 }] });
    // Högre än bara kostnaden i kronor, lägre än i svenska kronor: kursen är med.
    expect(r.pris).toBeGreaterThan(1000);
    expect(r.pris).toBeLessThan(1500);
    expect(ut(besked({ landadKostnadSek: 2000, forraLandadKostnadSek: 2000 })).pris).toBeGreaterThan(r.pris! * 1.8);
  });

  it("☠️ ett nytt pris kräver två avläsningar: till dess står det gamla kvar, och utan ett gammalt gäller det högsta", () => {
    const gammalt = { varianter: [{ pris: 777, lager: 3 }], pris: 777, saljbar: true, skal: [] };
    const hopp = besked({ landadKostnadSek: 500, forraLandadKostnadSek: 1000 });
    expect(ut(hopp, { fore: gammalt })).toMatchObject({ pris: 777, varianter: [{ lager: 9 }] });
    expect(ut(hopp).pris).toBe(ut(besked()).pris);
    expect(ut(besked({ forraLandadKostnadSek: null }), { fore: gammalt }).pris).toBe(777);
  });

  it("☠️ okänt är inte slut: den sparade raden står kvar, och utan en säljs varan inte", () => {
    const gammalt = { varianter: [{ pris: 777, lager: 3 }], pris: 777, saljbar: true, skal: [] };
    for (const b of [undefined, besked({ status: "okand", saldo: 0, landadKostnadSek: null })]) {
      expect(ut(b, { fore: gammalt })).toMatchObject({ pris: 777, saljbar: true, skal: [], varianter: [{ pris: 777, lager: 3 }] });
      expect(ut(b)).toMatchObject({ pris: null, saljbar: false, skal: ["inte_avlast"] });
    }
  });

  it("slut, borta och utan leverans", () => {
    expect(ut(besked({ status: "slut", saldo: 0 }))).toMatchObject({ saljbar: false, skal: [], varianter: [{ lager: 0 }] });
    expect(ut(besked({ status: "borta", saldo: 0, landadKostnadSek: null })).skal).toEqual(["saknas_i_flodet"]);
    expect(ut(besked({ status: "ej_levererbar" })).skal).toEqual(["ej_skeppbar"]);
    expect(ut(besked({ landadKostnadSek: null, forraLandadKostnadSek: null })).skal).toEqual(["utan_inkopspris"]);
  });

  it("det vi har sålt men inte beställt dras av", () => {
    expect(ut(besked({ saldo: 2 }), { salda: [sald({ wixCatalogItemId: "w1" })] }).varianter[0].lager).toBe(1);
  });
});

describe("korLandspris", () => {
  const fyllnad = Array.from({ length: MIN_FEED_RADER }, (_, i) => rad(`FYLL-${i}`));
  function deps(over: Partial<LandsprisDeps> = {}): LandsprisDeps & { sparade: { id: string; data: Record<string, unknown> }[] } {
    const sparade: { id: string; data: Record<string, unknown> }[] = [];
    return {
      sparade,
      hamtaFlodet: async () => [...fyllnad, rad("TEST-1"), rad("TEST-2")],
      varor: async () => [{ id: "p1" }, { id: "p2" }],
      lasVevor: async () => new Map(),
      elTillatet: async () => false,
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

  it("VEVOR läses bara när listan har sådana varor, och Aosoms lista bara när den har Aosoms", async () => {
    const lasta: string[] = [];
    const las = {
      hamtaFlodet: async () => (lasta.push("aosom"), [...fyllnad, rad("TEST-1"), rad("TEST-2")]),
      lasVevor: async () => (lasta.push("vevor"), new Map<string, Leverantorsrad>()),
    };
    await korLandspris("DK", { dryRun: true }, deps(las));
    expect(lasta).toEqual(["aosom"]);
    lasta.length = 0;
    const w = { ...enkel("p1", "V-1"), supplier: "vevor", supplierProductId: "vevor:V-1" } as ProductMappingRecord;
    const s = await korLandspris("DK", { dryRun: true }, deps({ ...las, varor: async () => [{ id: "p1", el: true }], mappningar: async () => new Map([["p1", w]]) }));
    expect(lasta).toEqual(["vevor"]);
    expect(s.perSkal).toEqual({ el_eller_batteri: 1 });
  });

  it("märkningen i landets lista når räkningen", async () => {
    const s = await korLandspris("DK", { dryRun: true }, deps({ varor: async () => [{ id: "p1", energi: true }, { id: "p2" }] }));
    expect(s.perSkal).toEqual({ saknar_energimarke: 1 });
    const v = await korLandspris("DK", { dryRun: true }, deps({ varor: async () => [{ id: "p1", vantar: true }, { id: "p2" }] }));
    expect(v.perSkal).toEqual({ vantar_pa_besked: 1 });
  });

  it("utan varor görs ingenting", async () => {
    const d = deps({ varor: async () => [] });
    expect(await korLandspris("DK", { dryRun: false }, d)).toMatchObject({ varor: 0, andrade: 0 });
    expect(d.sparade).toEqual([]);
  });
});

describe("golvet och prisminnet", () => {
  it("☠️ dagens fynd går in i prisminnet när dagen är slut, också när priset står still", async () => {
    const sparat: { id: string; data: Record<string, unknown> }[] = [];
    const idag = new Date(NU).toISOString().slice(0, 10);
    const igar = new Date(NU - 86_400_000).toISOString().slice(0, 10);
    const fyllnad = Array.from({ length: MIN_FEED_RADER }, (_, i) => rad(`FYLL-${i}`));
    const kor = async (forra: Map<string, Record<string, unknown>>, fund?: LandsprisDeps["fund"]) => {
      sparat.length = 0;
      return korLandspris("DK", { dryRun: false }, {
        hamtaFlodet: async () => [...fyllnad, rad("TEST-1")], varor: async () => [{ id: "p1" }], lasVevor: async () => new Map(), elTillatet: async () => false,
        mappningar: async () => new Map([["p1", enkel()]]), synliga: async (ids) => new Set(ids), salda: async () => [], regler: async () => REGLER, multiplikator: async () => "1,5",
        forra: async () => forra, spara: async (r) => (sparat.push(...r), { fel: [] }), kurser: KURSER, nu: () => NU, ...(fund ? { fund } : {}),
      });
    };
    await kor(new Map());
    const { pris } = sparat[0].data as { pris: number };
    const forra = new Map([["p1", { ...sparat[0].data, varianter: [{ ...(sparat[0].data.varianter as object[])[0], hist: [["2020-01-01", pris]] }] }]]);
    expect(await kor(forra)).toMatchObject({ andrade: 0 });
    const fyndet = { _id: "x", vare: "p1", dag: igar, plads: 1, fra: "", til: "", varianter: [{ variant: null, stige: [pris, pris - 100] }] };
    expect(await kor(forra, async () => [fyndet])).toMatchObject({ andrade: 1 });
    expect((sparat[0].data.varianter as { hist: unknown }[])[0].hist).toEqual([["2020-01-01", pris], [igar, pris - 100], [idag, pris]]);
  });

  it("golvet är landad kostnad gånger 1,10, uppåt till hela kronor", () => {
    // (100 + 10) × 7,5 × 1,25 = 1 031,25, gånger 1,10 = 1 134,375.
    expect(rakna(enkel(), flode(rad("TEST-1"))).varianter[0].golv).toBe(1135);
  });

  it("en variant utan pris har inget golv", () => {
    expect(rakna(enkel(), flode(rad("TEST-1", { fraktPerLand: { SE: 20 } }))).varianter[0]).toMatchObject({ pris: null, golv: null });
  });

  it("minns när ett pris började gälla, och lägger till en rad när det ändras", () => {
    const dag = (iso: string) => ({ ...UNDERLAG, nuMs: Date.parse(iso) });
    const ett = raknaLandspris("p1", { mappning: enkel(), synlig: true, perArtikel: flode(rad("TEST-1")), salda: [] }, dag("2027-01-02T00:35:00Z"));
    const pris = ett.varianter[0].pris!;
    expect(ett.varianter[0].hist).toEqual([["2027-01-02", pris]]);

    const samma = raknaLandspris("p1", { mappning: enkel(), synlig: true, perArtikel: flode(rad("TEST-1")), salda: [], fore: { varianter: ett.varianter } }, dag("2027-01-05T00:35:00Z"));
    expect(samma.varianter[0].hist).toEqual([["2027-01-02", pris]]);

    const lagre = raknaLandspris("p1", { mappning: enkel(), synlig: true, perArtikel: flode(rad("TEST-1", { wholesaleEur: 80 })), salda: [], fore: { varianter: ett.varianter } }, dag("2027-01-09T00:35:00Z"));
    expect(lagre.varianter[0].hist).toEqual([["2027-01-02", pris], ["2027-01-09", lagre.varianter[0].pris]]);
    expect(lagre.varianter[0].pris!).toBeLessThan(pris);
  });

  it("glömmer det som är för gammalt, men aldrig priset som gällde när fönstret började", () => {
    const fore = { varianter: [{ pris: 900, lager: 5, hist: [["2026-10-01", 1500], ["2026-11-01", 1400], ["2027-02-20", 900]] }] };
    const r = raknaLandspris("p1", { mappning: enkel(), synlig: true, perArtikel: flode(rad("TEST-1")), salda: [], fore }, { ...UNDERLAG, nuMs: Date.parse("2027-03-01T00:35:00Z") });
    expect(r.varianter[0].hist).toEqual([["2026-11-01", 1400], ["2027-02-20", 900], ["2027-03-01", r.varianter[0].pris]]);
  });

  it("minnet står kvar medan varan är stoppad", () => {
    const fore = { varianter: [{ pris: 900, lager: 5, hist: [["2027-02-20", 900]] }] };
    const r = raknaLandspris("p1", { mappning: enkel(), synlig: false, perArtikel: flode(rad("TEST-1")), salda: [], fore }, UNDERLAG);
    expect(r).toMatchObject({ pris: null, varianter: [{ hist: [["2027-02-20", 900]] }] });
  });
});
