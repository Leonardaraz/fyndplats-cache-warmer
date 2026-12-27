import { describe, it, expect } from "vitest";
import {
  runAosomSync,
  synligtSaldo,
  landadKostnadSek,
  medSaldaAvdragna,
  vantarPaFlodet,
  NYSS_BESTALLD_MS,
  aosomTillRad,
  planeraProdukt,
  planeraFlerartikel,
  LAGER_BUFFERT,
  MIN_FEED_RADER,
  STORT_PRISHOPP_PCT,
  planeraPris,
  jamforelsePris,
  aterkomnaLagerrader,
  PRIS_SAMTIDIGA,
  STRYPNING_STOPP,
  arStrypning,
  medOmforsokVid429,
  type AosomSyncDeps,
  type SaldOrderrad,
} from "./sync";
import type { RestockUtskick } from "../restock/notify";
import { MIN_WIX_PRODUKTER, type WixProduktPris } from "../wix/v3-products";
import type { AosomRow } from "./feed";
import type { ProductMappingRecord } from "../store";
import type { PricingRules } from "../import/types";
import { computePriceWithRules } from "../import/pricing";
import { AOSOM_PROFIL, type Leverantorsprofil, type Leverantorsrad } from "../sync/leverantorsrad";
import { aosomArtikelbild } from "./artiklar";

const FX = { eurToSek: 11.1, usdToSek: 10.5 };

/**
 * Synliga saldon för fixturens tal: standardraden har 50, och de andra
 * testerna använder 13, 60 och 125. Räknas ur `LAGER_BUFFERT`, så att testerna
 * mäter samma sak vad bufferten än är — den var 3 fram till 2026-10-01, och
 * testerna bar då talen 47, 10, 57 och 122 inskrivna.
 */
const S50 = synligtSaldo(50);
const S13 = synligtSaldo(13);
const S60 = synligtSaldo(60);
const S125 = synligtSaldo(125);

const REGLER: PricingRules = {
  usdToSek: 10.5,
  defaultMultiplier: 1.2,
  fixedSurchargeSek: 0,
  categoryMultipliers: {},
  tiersEnabled: false,
  tiers: [],
  rounding: "charm9",
  vatRatePercent: 25,
};

function rad(sku: string, over: Partial<AosomRow> = {}): AosomRow {
  return {
    sku,
    name: `Produkt ${sku}`,
    url: `https://www.aosom.de/item/x~${sku}.html`,
    imageUrls: [],
    category: "Haus & Wohnen",
    color: "", material: "", size: "", packageSize: "",
    weightKg: 5,
    descriptionHtml: "", bulletsHtml: "",
    qty: 50,
    normalPriceEur: 100,
    wholesaleEur: 40,
    seFreightEur: 20,
    rowIndex: 1,
    ...over,
  };
}

/** Feeden måste passera MIN_FEED_RADER, annars kastar synken med flit. */
function feedMed(...rader: AosomRow[]): AosomRow[] {
  const utfyllnad = Array.from({ length: MIN_FEED_RADER }, (_, i) => rad(`ZZ-utfyllnad-${i}`));
  return [...rader, ...utfyllnad];
}

/** Priset regeln ger för standardraden — så "oförändrat" verkligen är oförändrat. */
const BASPRIS = computePriceWithRules(
  landadKostnadSek(rad("bas"), FX.eurToSek) / FX.usdToSek,
  REGLER,
  null,
).grossSek;

function mappning(sku: string, over: Partial<ProductMappingRecord> = {}): ProductMappingRecord {
  const landad = landadKostnadSek(rad(sku), FX.eurToSek);
  return {
    supplierProductId: `aosom:${sku}`,
    supplier: "aosom",
    wixProductId: `wix-${sku}`,
    variants: [
      {
        supplierVariantId: sku,
        // ☠️ Wix-SKU:n måste skilja sig från Aosoms artikelnummer i fixturen.
        // Tidigare stod det bara `sku`, alltså samma sträng i båda rollerna — och
        // då kunde inget test se att synken skickade FEL nyckel till prisskrivningen
        // (den skickade feedens artikelnummer där Wix ville ha variantens egen SKU).
        // Buggen levde i produktion tills en polering jämförde mappning mot Wix.
        sku: `FP-${sku}`,
        wixVariantId: `wixvar-${sku}`,
        choices: {},
        costUsd: landad / FX.usdToSek,
        landedCostSek: landad,
        grossSek: BASPRIS,
        shipFrom: "DE",
      },
    ],
    ...over,
  };
}

/**
 * Butikens prislista. Måste passera MIN_WIX_PRODUKTER, annars kastar synken —
 * samma form som `feedMed`.
 *
 * Utan argument speglar den mappningens pris, så "oförändrad" i de gamla
 * testerna betyder fortfarande oförändrad.
 */
function wixPriser(over: Record<string, number | null> = {}): Map<string, WixProduktPris> {
  const m = new Map<string, WixProduktPris>();
  for (let i = 0; i < MIN_WIX_PRODUKTER; i++) {
    m.set(`wix-ZZ-utfyllnad-${i}`, { priceSek: BASPRIS, variantCount: 1 });
  }
  for (const id of ["wix-A-1", "wix-B-2"]) m.set(id, { priceSek: BASPRIS, variantCount: 1 });
  for (const [id, pris] of Object.entries(over)) {
    if (pris === null) m.delete(id);
    else m.set(id, { priceSek: pris, variantCount: 1 });
  }
  return m;
}

/**
 * Lagerposter för fejk-butiken. Ett produkt-id → en post, som Aosom har det.
 *
 * ☠️ Posten bär ett annat `id` än produkten, med flit. Fixturen fick tidigare
 * `setStock` produkt-id:t direkt; nu går skrivningen på LAGERPOSTENS id, och
 * en fixtur som lät de två vara samma sträng hade inte kunnat se skillnad på
 * rätt och fel nyckel. Exakt den förväxlingen lät prissynken skriva till
 * ingenting i en månad (`sku` i mappningen mot `sku` i Wix-varianten).
 */
function lagerpost(wixProductId: string, quantity = 0) {
  return { id: `inv-${wixProductId}`, revision: "1", productId: wixProductId, quantity };
}

function deps(over: Partial<AosomSyncDeps> = {}) {
  const lager: { id: string; antal: number }[] = [];
  const priser: { id: string; pris: number; kostnad: number; variant: { wixVariantId?: string; sku?: string } }[] = [];
  const sparade: ProductMappingRecord[] = [];
  const bas: AosomSyncDeps = {
    fetchFeed: async () => feedMed(rad("A-1"), rad("B-2")),
    listWixPriser: async () => wixPriser(),
    listAosom: async () => [mappning("A-1"), mappning("B-2")],
    lasLagerposter: async (ids) => ids.map((id) => lagerpost(id)),
    skrivLager: async (updates) => {
      for (const u of updates) {
        // Bokförs under PRODUKTENS id så testerna läser som förut.
        lager.push({ id: u.id.replace(/^inv-/, ""), antal: u.quantity });
      }
      return { lyckade: updates.map((u) => u.id), misslyckade: [] };
    },
    setPrice: async (id, variant, pris, kostnad) => {
      priser.push({ id, pris, kostnad, variant });
    },
    sparaMappningar: async (rader) => {
      sparade.push(...rader);
      return { fel: [] };
    },
    // Raderna så som de står i lagret när synken ska stämpla. Standard: samma
    // rader som körningen läste, alltså ingenting har hänt under körningen.
    lasMappningar: async (ids) =>
      new Map((await bas.listAosom()).filter((m) => ids.includes(m.wixProductId)).map((m) => [m.wixProductId, m])),
    // Inga sålda orderrader, om testet inte säger annat.
    lasSaldaOrderrader: async () => [],
    // Ingen levande fyndauktion, om testet inte säger annat.
    lasAuktionsprodukter: async () => new Set<string>(),
    fx: FX,
    rules: REGLER,
    ...over,
  };
  return { d: bas, lager, priser, sparade };
}

describe("synligtSaldo", () => {
  it("☠️ ingen buffert: Aosoms saldo visas som det är (Leonard 2026-10-06)", () => {
    // "Ta bort den där 1 kvar bufferten." Har Aosom 1 kvar visar vi 1, inte
    // "Slutsåld". Det som hindrar att samma enhet säljs två gånger är
    // `medSaldaAvdragna`, inte bufferten.
    expect(LAGER_BUFFERT).toBe(0);
    expect(synligtSaldo(1)).toBe(1);
    expect(synligtSaldo(2)).toBe(2);
    expect(synligtSaldo(50)).toBe(50);
  });

  it("drar av bufferten", () => {
    expect(synligtSaldo(50)).toBe(50 - LAGER_BUFFERT);
    expect(synligtSaldo(100)).toBe(100 - LAGER_BUFFERT);
  });

  it("saldon på eller under bufferten visas som slutsålt", () => {
    for (let q = 0; q <= LAGER_BUFFERT; q++) expect(synligtSaldo(q)).toBe(0);
    expect(synligtSaldo(0)).toBe(0);
  });

  it("skräpvärden blir 0, aldrig NaN eller negativt", () => {
    expect(synligtSaldo(NaN)).toBe(0);
    expect(synligtSaldo(-7)).toBe(0);
  });
});

describe("runAosomSync", () => {
  it("torrkörning är default och skriver ingenting", async () => {
    const { d, lager, priser, sparade } = deps();
    const s = await runAosomSync(d);
    expect(s.dryRun).toBe(true);
    expect(lager).toHaveLength(0);
    expect(priser).toHaveLength(0);
    expect(sparade).toHaveLength(0);
  });

  it("☠️ en trunkerad feed KASTAR i stället för att nolla katalogen", async () => {
    // Det här är hela skillnaden mot AE-synken: där kan ett fel nolla en produkt,
    // här kan en halvhämtad CSV nolla allt på en gång.
    const { d, lager } = deps({ fetchFeed: async () => [rad("A-1")] });
    await expect(runAosomSync(d, { dryRun: false })).rejects.toThrow(/1 rader/);
    expect(lager).toHaveLength(0);
  });

  it("speglar lagersaldot med buffert avdragen", async () => {
    const { d, lager } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 }), rad("B-2", { qty: 9 })),
    });
    await runAosomSync(d, { dryRun: false });
    expect(lager).toEqual([
      { id: "wix-A-1", antal: 50 - LAGER_BUFFERT },
      { id: "wix-B-2", antal: 9 - LAGER_BUFFERT },
    ]);
  });

  it("rad som FÖRSVUNNIT ur feeden nollas — men produkten rörs inte i övrigt", async () => {
    // Aosoms B2B-guide: "Items with low stock may be temporarily removed to avoid
    // overselling." Raden är ett lagerbesked, inte en avpublicering.
    const { d, lager, priser } = deps({ fetchFeed: async () => feedMed(rad("A-1")) });
    const s = await runAosomSync(d, { dryRun: false });
    expect(lager).toContainEqual({ id: "wix-B-2", antal: 0 });
    expect(s.urFeeden).toBe(1);
    // Inget pris skrivs för en rad som inte finns — det finns inget att räkna på.
    expect(priser.some((p) => p.id === "wix-B-2")).toBe(false);
  });

  it("saldot kommer tillbaka av sig självt när raden gör det", async () => {
    const utan = deps({
      fetchFeed: async () => feedMed(rad("A-1")),
      listAosom: async () => [mappning("B-2", { aosomSyncedQty: 47 })],
    });
    await runAosomSync(utan.d, { dryRun: false });
    expect(utan.lager).toEqual([{ id: "wix-B-2", antal: 0 }]);

    const med = deps({
      fetchFeed: async () => feedMed(rad("B-2", { qty: 50 })),
      listAosom: async () => [mappning("B-2", { aosomSyncedQty: 0 })],
    });
    await runAosomSync(med.d, { dryRun: false });
    expect(med.lager).toEqual([{ id: "wix-B-2", antal: 50 - LAGER_BUFFERT }]);
  });

  it("oförändrat saldo rör inte Wix alls", async () => {
    const { d, lager } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: 50 - LAGER_BUFFERT })],
      // Oförändrat betyder att BUTIKEN också står på stämpelns tal. Skiljer de
      // sig åt är det drift, och drift skrivs (se "lagerdrift" nedan).
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, 50 - LAGER_BUFFERT)),
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(lager).toHaveLength(0);
    expect(s.oforandrade).toBe(1);
  });

  it("priset följer kostnaden UPPÅT", async () => {
    const { d, priser } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { wholesaleEur: 60 })),
      listAosom: async () => [mappning("A-1")],
    });
    await runAosomSync(d, { dryRun: false });
    expect(priser).toHaveLength(1);
    expect(priser[0].pris).toBeGreaterThan(BASPRIS);
  });

  it("priset följer kostnaden NEDÅT — tvåvägs, per Leonards beslut", async () => {
    const { d, priser } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { wholesaleEur: 35, seFreightEur: 15 })),
      listAosom: async () => [mappning("A-1")],
    });
    await runAosomSync(d, { dryRun: false });
    expect(priser).toHaveLength(1);
    expect(priser[0].pris).toBeLessThan(BASPRIS);
  });

  // ☠️ REGRESSIONSTEST för buggen som gjorde hela tvåvägs-prissynken verkningslös
  // (hittad 2026-08-29 under en polering, inte av ett larm). Synken skickade loopens
  // `sku` — feedens artikelnummer — till prisskrivningen, som matchar mot WIX-variantens
  // egen SKU. De kan aldrig vara samma sträng, så updateV3VariantPrices hittade ingen
  // variant, hoppade över PATCH:en och returnerade tyst. Synken räknade ändå upp
  // `prisUppdaterade` och skrev mappningen. Resultat: mappningen sa 3 529 kr medan
  // kunden såg 4 539 kr, och produkten stod kvar på revision 1 — aldrig rörd.
  //
  // `setStock` tog samma argument men ignorerade det (`_sku`) och slog upp på
  // produkt-id. Därför fungerade lagret, och därför såg felet ut som om det inte fanns.
  it("prisskrivningen får WIX-variantens identitet, aldrig Aosoms artikelnummer", async () => {
    const { d, priser } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { wholesaleEur: 60 })),
      listAosom: async () => [mappning("A-1")],
    });
    await runAosomSync(d, { dryRun: false });
    expect(priser).toHaveLength(1);
    expect(priser[0].variant.wixVariantId).toBe("wixvar-A-1");
    expect(priser[0].variant.sku).toBe("FP-A-1");
    // Artikelnumret är feedens nyckel och hör inte hemma i en Wix-variantsökning.
    expect(priser[0].variant.sku).not.toBe("A-1");
    expect(priser[0].variant.wixVariantId).not.toBe("A-1");
  });

  it("☠️ Aosom har inget tak (Leonard 2026-11-25): ett prishopp över 40 % SKRIVS, och står i storaHopp", async () => {
    // Fram till 2026-11-25 stoppades hoppet och väntade på ett godkännande. Nu
    // följer priset regelpriset, och raden säger vilka priser som hoppade.
    const { d, priser, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { wholesaleEur: 400 })),
      listAosom: async () => [mappning("A-1")],
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(priser).toHaveLength(1);
    expect(s.varningar).toEqual([]);
    expect(s.godkandaHopp).toEqual([]);
    expect(s.storaHopp).toEqual([expect.objectContaining({ wixProductId: "wix-A-1", fran: BASPRIS, till: priser[0].pris })]);
    expect(Math.abs(s.storaHopp[0].andringPct)).toBeGreaterThan(STORT_PRISHOPP_PCT);
    // ☠️ Bara det publika id:t och beloppen: raden skrivs i en publik logg.
    expect(Object.values(s.storaHopp[0])).not.toContain("A-1");
    expect(Object.keys(s.storaHopp[0]).sort()).toEqual(["andringPct", "fran", "till", "wixProductId"]);
    // Samma skrivväg som ett vanligt pris: mappningen följer butiken.
    expect(sparade[0].variants[0].grossSek).toBe(priser[0].pris);
  });

  it("en torrkörning skriver inget men säger vilka stora hopp den skulle skriva", async () => {
    const { d, priser } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { wholesaleEur: 400 })),
      listAosom: async () => [mappning("A-1")],
    });
    const s = await runAosomSync(d, { dryRun: true });
    expect(priser).toHaveLength(0);
    expect(s.storaHopp.map((h) => h.wixProductId)).toEqual(["wix-A-1"]);
  });

  it("ett hopp på högst 40 % skrivs utan att stå i storaHopp", async () => {
    const { d, priser } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { wholesaleEur: 45 })),
      listAosom: async () => [mappning("A-1")],
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(priser).toHaveLength(1);
    expect(s.storaHopp).toEqual([]);
  });

  it("godkannPrisandring gör ingenting utan tak: hoppet skrivs och räknas som stort, inte som godkänt", async () => {
    for (const godkannPrisandring of [new Set(["wix-A-1"]), new Set(["wix-B-2"])]) {
      const { d, priser } = deps({
        fetchFeed: async () => feedMed(rad("A-1", { wholesaleEur: 400 })),
        listAosom: async () => [mappning("A-1")],
      });
      const s = await runAosomSync(d, { dryRun: false, godkannPrisandring });
      expect(priser).toHaveLength(1);
      expect(s.godkandaHopp).toEqual([]);
      expect(s.storaHopp).toHaveLength(1);
    }
  });

  describe("taket och godkännandet står kvar i motorn, för en profil som har ett tak", () => {
    // Ingen leverantör har ett tak sedan 2026-11-25. Grenen prövas direkt mot
    // `planeraPris` med Aosoms profil och det gamla taket på 40 %, så att ett
    // tak är ett tal i en profil den dag det behövs igen. Gunghästens rosa
    // (2026-09-30): 1 199 kr i butiken, 699 kr enligt regeln, och Leonard
    // godkände sänkningen.
    const MED_TAK: Leverantorsprofil = { ...AOSOM_PROFIL, maxPrisandringPct: 40 };
    const pdeps = { fx: FX, rules: REGLER, now: () => Date.parse("2026-11-25T12:00:00.000Z") };
    const dyr = landadKostnadSek(rad("A-1", { wholesaleEur: 400 }), FX.eurToSek);
    const nagotDyrare = landadKostnadSek(rad("A-1", { wholesaleEur: 45 }), FX.eurToSek);
    const plan = (landad: number, profil: Leverantorsprofil, tillat = false) =>
      planeraPris(landad, null, profil, undefined, undefined, { pris: BASPRIS }, "A-1", pdeps, tillat);

    it("över taket utan godkännande: inget pris, och raden står i varningar", () => {
      const ut = plan(dyr, MED_TAK);
      expect(ut.nyttPris).toBeNull();
      expect(ut.varning).toMatchObject({ sku: "A-1", fran: BASPRIS });
      expect(Math.abs(ut.varning!.andringPct)).toBeGreaterThan(40);
      expect(ut.godkantHopp).toBeNull();
      expect(ut.stortHopp).toBeNull();
    });

    it("över taket med godkännande: priset skrivs och räknas som godkänt, inte som stort", () => {
      const ut = plan(dyr, MED_TAK, true);
      expect(ut.nyttPris).toBeGreaterThan(BASPRIS);
      expect(ut.varning).toBeNull();
      expect(ut.godkantHopp).toEqual({ fran: BASPRIS, till: ut.nyttPris, andringPct: expect.any(Number) });
      expect(ut.stortHopp).toBeNull();
    });

    it("☠️ taket gäller åt båda hållen: en sänkning över taket stoppas också (gunghästens rosa)", () => {
      // Butiken står på det dubbla, regeln ger baspriset: −50 %.
      const vanlig = landadKostnadSek(rad("A-1"), FX.eurToSek);
      const butik = BASPRIS * 2;
      const sank = (tillat: boolean) =>
        planeraPris(vanlig, null, MED_TAK, undefined, undefined, { pris: butik }, "A-1", pdeps, tillat);

      const utan = sank(false);
      expect(utan.nyttPris).toBeNull();
      expect(utan.varning).toEqual({ sku: "A-1", fran: butik, till: BASPRIS, andringPct: -50 });
      expect(utan.godkantHopp).toBeNull();

      const med = sank(true);
      expect(med.nyttPris).toBe(BASPRIS);
      expect(med.varning).toBeNull();
      expect(med.godkantHopp).toEqual({ fran: butik, till: BASPRIS, andringPct: -50 });
      expect(med.stortHopp).toBeNull();
    });

    it("under taket: priset skrivs, och ett godkännande räknas inte", () => {
      const ut = plan(nagotDyrare, MED_TAK, true);
      expect(ut.nyttPris).not.toBeNull();
      expect(ut.godkantHopp).toBeNull();
      expect(ut.stortHopp).toBeNull();
    });

    it("☠️ utan tak (profilerna i drift): samma hopp skrivs och står som stort", () => {
      expect(AOSOM_PROFIL.maxPrisandringPct).toBeNull();
      const ut = plan(dyr, AOSOM_PROFIL);
      expect(ut.nyttPris).toBeGreaterThan(BASPRIS);
      expect(ut.varning).toBeNull();
      expect(ut.godkantHopp).toBeNull();
      expect(ut.stortHopp).toEqual({ fran: BASPRIS, till: ut.nyttPris, andringPct: expect.any(Number) });
    });

    it("☠️ golvet för ett rimligt pris gäller med och utan tak: under 20 kr skrivs aldrig", () => {
      for (const profil of [MED_TAK, AOSOM_PROFIL]) {
        const ut = plan(1, profil, true);
        expect(ut.nyttPris).toBeNull();
        expect(ut.varning).toMatchObject({ sku: "A-1", fran: BASPRIS });
        expect(ut.stortHopp).toBeNull();
      }
    });
  });

  it("skriver alla tre kostnadsfälten på mappningen, aldrig bara priset", async () => {
    // Lönsamhetsöversikten och auktionens golvbud läser landedCostSek. Rättas bara
    // priset ser marginalen fantastisk ut och auktionen kan sälja under inköp.
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { wholesaleEur: 60 })),
      listAosom: async () => [mappning("A-1")],
    });
    await runAosomSync(d, { dryRun: false });
    const v = sparade[0].variants[0];
    expect(v.grossSek).toBeGreaterThan(BASPRIS);
    expect(v.landedCostSek).toBeCloseTo(landadKostnadSek(rad("A-1", { wholesaleEur: 60 }), FX.eurToSek), 5);
    expect(v.costUsd).toBeCloseTo(v.landedCostSek / FX.usdToSek, 5);
  });

  it("mappningen stämplas FÖRST efter att skrivningen gått igenom", async () => {
    // Stämplas den före hade ett misslyckat anrop bokförts som synkat och
    // produkten hoppats över för alltid.
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listAosom: async () => [mappning("A-1")],
      skrivLager: async () => { throw new Error("Wix svarade 500"); },
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.misslyckade).toBe(1);
    expect(sparade).toHaveLength(0);
  });

  it("ett fel på en produkt stoppar inte de andra", async () => {
    const { d } = deps({
      // Per-rad-utfall: A-1:s rad faller, B-2:s går igenom. Det är hela
      // skälet till att skrivningen svarar per rad — med ett aggregerat svar
      // hade B-2 antingen fällts med A-1 eller bokförts som skriven fast den
      // inte var det.
      skrivLager: async (updates) => ({
        lyckade: updates.filter((u) => u.id !== "inv-wix-A-1").map((u) => u.id),
        misslyckade: updates
          .filter((u) => u.id === "inv-wix-A-1")
          .map((u) => ({ id: u.id, fel: "Wix svarade 500" })),
      }),
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 }), rad("B-2", { qty: 50 })),
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.misslyckade).toBe(1);
    expect(s.errors[0].sku).toBe("A-1");
    expect(s.lagerUppdaterade).toBe(1);
  });

  it("markören går att fortsätta från, i artikelnummerordning", async () => {
    const { d } = deps();
    const forsta = await runAosomSync(d, { dryRun: false, limit: 1 });
    expect(forsta.cursor).toBe("A-1");
    expect(forsta.stoppedBy).toBe("limit");

    const andra = await runAosomSync(d, { dryRun: false, after: forsta.cursor! });
    expect(andra.cursor).toBeNull();
    expect(andra.granskade).toBe(1);
  });

  it("`limit` tar av SKRIVNINGAR, inte av granskningar", async () => {
    // En redan synkad produkt kostar noll Wix-anrop och får inte äta av
    // budgeten. Att det ensamt skulle räcka för att nå slutet av katalogen höll
    // inte (2026-10-13), så de schemalagda körningarna sparar sin markör
    // (?rotation=, app/api/cron/aosom-sync/rotation.test.ts).
    const synkad = mappning("A-1", { aosomSyncedQty: 50 - LAGER_BUFFERT });
    const osynkad = mappning("B-2");
    const { d, lager } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 }), rad("B-2", { qty: 50 })),
      listAosom: async () => [synkad, osynkad],
      // A-1 är synkad i butiken också, inte bara i stämpeln.
      lasLagerposter: async (ids) =>
        ids.map((id) => lagerpost(id, id === "wix-A-1" ? 50 - LAGER_BUFFERT : 0)),
    });
    const s = await runAosomSync(d, { dryRun: false, limit: 1 });
    expect(s.oforandrade).toBe(1);              // A-1 gick gratis förbi
    expect(lager).toEqual([{ id: "wix-B-2", antal: 50 - LAGER_BUFFERT }]);
    expect(s.stoppedBy).toBe("klart");          // budgeten räckte hela vägen
  });

  it("skipPrices synkar bara lagret", async () => {
    const { d, lager, priser } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50, wholesaleEur: 60 })),
      listAosom: async () => [mappning("A-1")],
    });
    await runAosomSync(d, { dryRun: false, skipPrices: true });
    expect(lager).toHaveLength(1);
    expect(priser).toHaveLength(0);
  });

  it("rapporterar feedens storlek — kvittot på att spärren passerades", async () => {
    const { d } = deps();
    const s = await runAosomSync(d);
    expect(s.feedRader).toBeGreaterThanOrEqual(MIN_FEED_RADER);
  });
});

describe("jamforelsePris — facit är butiken, inte bokföringen", () => {
  it("entydigt pris på en envariantsprodukt används", () => {
    expect(jamforelsePris({ priceSek: 3449, variantCount: 1 })).toEqual({ pris: 3449 });
  });

  it("☠️ produkt som saknas i butikens svar ger 'saknas' — aldrig en gissning", () => {
    expect(jamforelsePris(undefined)).toBe("saknas");
  });

  it("☠️ prisSPANN över flera varianter är inget pris", () => {
    // actualPriceRange min ≠ max → listV3ProductPrices sätter priceSek null.
    expect(jamforelsePris({ priceSek: null, variantCount: 2 })).toBe("flera");
  });

  it("☠️ flera varianter diskvalificerar även när spannet råkar vara entydigt", () => {
    // Två varianter som just nu kostar lika mycket är fortfarande inte "en
    // produkts pris" — synken skriver bara variant[0].
    expect(jamforelsePris({ priceSek: 3449, variantCount: 2 })).toBe("flera");
  });

  it("pris 0 är ett pris, inte ett saknat värde", () => {
    expect(jamforelsePris({ priceSek: 0, variantCount: 1 })).toEqual({ pris: 0 });
  });
});

describe("☠️ prissynken jämför mot Wix, inte mot mappningen", () => {
  it("de tjugo drivande raderna: mappning och butik oense → butiken rättas", async () => {
    // Det verkliga fallet (CLAUDE.md, 2026-08-29): den trasiga skrivningen hann
    // uppdatera mappningen, så mappningen bär det NYA priset medan Wix har kvar
    // det gamla. Mot mappningen är allt "oförändrat" — mot Wix är det drift.
    const { d, priser } = deps({
      listWixPriser: async () => wixPriser({ "wix-A-1": BASPRIS + 400 }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.prisUppdaterade).toBe(1);
    expect(priser).toHaveLength(1);
    expect(priser[0].id).toBe("wix-A-1");
    expect(priser[0].pris).toBe(BASPRIS);
    // B-2 stämmer mot butiken och rörs inte.
    expect(priser.some((p) => p.id === "wix-B-2")).toBe(false);
  });

  it("stämmer butiken redan skrivs ingenting — körningen konvergerar", async () => {
    // Äkta konvergerat läge: lagret redan i fas OCH butikens pris lika med
    // regelpriset. Då ska körningen inte röra en enda produkt — det är den
    // egenskapen som gör att cronen kan gå var sjätte timme utan markör.
    const iFas = synligtSaldo(rad("A-1").qty);
    const { d, priser, lager, sparade } = deps({
      listAosom: async () => [
        mappning("A-1", { aosomSyncedQty: iFas }),
        mappning("B-2", { aosomSyncedQty: iFas }),
      ],
      // I fas betyder att flödet, stämpeln OCH butiken säger samma tal.
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, iFas)),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser).toHaveLength(0);
    expect(lager).toHaveLength(0);
    expect(sparade).toHaveLength(0);
    expect(s.prisUppdaterade).toBe(0);
    expect(s.oforandrade).toBe(2);
  });

  it("☠️ hoppet räknas mot BUTIKENS pris, inte mappningens", async () => {
    // Butiken ligger så lågt att vägen tillbaka till regelpriset är ett stort
    // hopp. Sedan 2026-11-25 skrivs det, och raden säger vad kunden såg före.
    const lagt = Math.round(BASPRIS * 0.5);
    const { d, priser } = deps({
      listWixPriser: async () => wixPriser({ "wix-A-1": lagt }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser).toEqual([expect.objectContaining({ id: "wix-A-1", pris: BASPRIS })]);
    expect(s.varningar).toEqual([]);
    expect(s.storaHopp).toEqual([expect.objectContaining({ wixProductId: "wix-A-1", fran: lagt, till: BASPRIS })]);
    expect(s.storaHopp[0].andringPct).toBeGreaterThan(STORT_PRISHOPP_PCT);
  });

  it("☠️ en produkt som saknas i butiken får INGET pris skrivet", async () => {
    const { d, priser } = deps({
      listWixPriser: async () => wixPriser({ "wix-A-1": null }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.utanWixPris).toBe(1);
    expect(priser.some((p) => p.id === "wix-A-1")).toBe(false);
  });

  it("☠️ en handfull produkter från butiken är ett LÄSFEL — inget pris skrivs", async () => {
    // Speglar MIN_FEED_RADER. Utan spärren hade varenda produkt sett ut att
    // sakna butikspris, och prissynken hade tystnat helt utan att någon märkte.
    const { d, priser } = deps({
      // Priset avviker 10 % från det synken räknar fram — utan spärren hade
      // den här produkten definitivt fått ett nytt pris skrivet. Med spärren
      // skrivs ingenting.
      listWixPriser: async () =>
        new Map([["wix-A-1", { priceSek: Math.round(BASPRIS * 1.1), variantCount: 1 }]]),
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: 0 })],
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser).toHaveLength(0);
    expect(s.prisUppdaterade).toBe(0);
    expect(s.prislistaFel).toMatch(/läsfel|minst/i);
  });

  it("☠️ ett läsfel i prislistan fäller INTE lagersynken", async () => {
    // Skillnaden mot MIN_FEED_RADER, och hela skälet till att den här spärren
    // inte kastar: att sälja något vi inte har är ett kundfel, att inte hinna
    // rätta ett pris på ett osynligt utkast är det inte.
    const { d, lager, priser } = deps({
      listWixPriser: async () => { throw new Error("Wix svarade 429"); },
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: 0 })],
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager).toHaveLength(1);
    expect(s.lagerUppdaterade).toBe(1);
    expect(priser).toHaveLength(0);
    expect(s.prisUppdaterade).toBe(0);
  });

  it("☠️ men körningen får inte se frisk ut — felet bärs i svaret", async () => {
    const { d } = deps({
      listWixPriser: async () => { throw new Error("Wix svarade 429"); },
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.prislistaFel).toContain("429");
    // Varje produkt räknas som oprisjämförd, inte som "stämmer".
    expect(s.utanWixPris).toBe(2);
  });

  it("en läsbar prislista lämnar prislistaFel null", async () => {
    const { d } = deps();
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.prislistaFel).toBeNull();
  });

  it("skipPrices ger inget prislistefel — läsningen var aldrig tänkt att ske", async () => {
    const { d } = deps({ listWixPriser: async () => { throw new Error("ska aldrig anropas"); } });
    const s = await runAosomSync(d, { dryRun: false, skipPrices: true });
    expect(s.prislistaFel).toBeNull();
  });

  it("skipPrices hoppar över butiksläsningen helt — lagret synkas ändå", async () => {
    let last = false;
    const { d, lager, priser } = deps({
      listWixPriser: async () => { last = true; return wixPriser(); },
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: 0 })],
    });
    const s = await runAosomSync(d, { dryRun: false, skipPrices: true });

    expect(last).toBe(false);
    expect(priser).toHaveLength(0);
    expect(lager).toHaveLength(1);
    expect(s.lagerUppdaterade).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// BATCHNINGEN (2026-09-04)
//
// Loopen anropade `bulk-update-inventory` — ett BULK-API som tar en array —
// med EN produkt i taget, ~2 000 gånger per svep. Uppmätt 2026-09-02 slog det
// i Wix EDGE-spärr efter ~600 skrivningar. Pacingen gjorde det uthärdligt;
// tuggorna gör spärren irrelevant.
//
// Det som INTE fick gå förlorat i omskrivningen står nedan, och varje test
// motsvarar en rad som redan kostat pengar i det här repot.
// ═══════════════════════════════════════════════════════════════════════════

describe("runAosomSync — tuggor", () => {
  it("femtio produkter läses i ETT anrop, inte femtio", async () => {
    const manga = Array.from({ length: 50 }, (_, i) => `P-${String(i).padStart(3, "0")}`);
    const lasningar: string[][] = [];
    const skrivningar: number[] = [];
    const { d } = deps({
      fetchFeed: async () => feedMed(...manga.map((s) => rad(s, { qty: 50 }))),
      listAosom: async () => manga.map((s) => mappning(s)),
      listWixPriser: async () => wixPriser(
        Object.fromEntries(manga.map((s) => [`wix-${s}`, BASPRIS])),
      ),
      lasLagerposter: async (ids) => {
        lasningar.push(ids);
        return ids.map((id) => ({ id: `inv-${id}`, revision: "1", productId: id, quantity: 0 }));
      },
      skrivLager: async (u) => {
        skrivningar.push(u.length);
        return { lyckade: u.map((x) => x.id), misslyckade: [] };
      },
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.lagerUppdaterade).toBe(50);
    expect(lasningar).toHaveLength(1);
    expect(lasningar[0]).toHaveLength(50);
    expect(skrivningar).toEqual([50]);
  });

  it("☠️ ett radfel fäller BARA sin produkt — de andra mappningarna skrivs", async () => {
    // Hela skälet till att skrivningen svarar per rad. Med ett aggregerat svar
    // hade en enda revisionskonflikt antingen fällt hela tuggan eller bokförts
    // på fel produkt — och "Wix före mappningen" är en garanti PER PRODUKT.
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 }), rad("B-2", { qty: 50 })),
      skrivLager: async (u) => ({
        lyckade: u.filter((x) => x.id !== "inv-wix-A-1").map((x) => x.id),
        misslyckade: u
          .filter((x) => x.id === "inv-wix-A-1")
          .map((x) => ({ id: x.id, fel: "INVALID_REVISION" })),
      }),
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.misslyckade).toBe(1);
    // wixProductId är det workflowen skriver ut — artikelnumret når aldrig loggen.
    expect(s.errors[0]).toEqual({ sku: "A-1", wixProductId: "wix-A-1", error: "INVALID_REVISION" });
    expect(s.lagerUppdaterade).toBe(1);
    expect(sparade.map((m) => m.supplierProductId)).toEqual(["aosom:B-2"]);
  });

  it("☠️ en produkt med FLERA lagerrader skrivs bara om ALLA går igenom", async () => {
    // Halvskrivet lager är svårare att upptäcka än orört: mappningen hade
    // sagt "synkad" medan en variant stod kvar på gammalt saldo.
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listAosom: async () => [mappning("A-1")],
      lasLagerposter: async (ids) =>
        ids.flatMap((id) => [
          { id: `inv-${id}-a`, revision: "1", productId: id, quantity: 0 },
          { id: `inv-${id}-b`, revision: "1", productId: id, quantity: 0 },
        ]),
      skrivLager: async (u) => ({
        lyckade: u.filter((x) => x.id.endsWith("-a")).map((x) => x.id),
        misslyckade: u.filter((x) => x.id.endsWith("-b")).map((x) => ({ id: x.id, fel: "föll" })),
      }),
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.misslyckade).toBe(1);
    expect(s.lagerUppdaterade).toBe(0);
    expect(sparade).toHaveLength(0);
  });

  it("☠️ en produkt UTAN lagerrader räknas — och stämplas INTE som synkad", async () => {
    // Den gamla vägen svarade tyst `return` här och bokförde ändå produkten
    // som synkad, för alltid. Nionde gången samma klass: ett svar utan fel är
    // inget kvitto.
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listAosom: async () => [mappning("A-1")],
      lasLagerposter: async () => [],
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.utanLagerrader).toBe(1);
    expect(s.lagerUppdaterade).toBe(0);
    expect(sparade).toHaveLength(0);
  });

  it("ett läsfel bokförs på varje drabbad produkt, inte som ett tyst hopp", async () => {
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 }), rad("B-2", { qty: 50 })),
      lasLagerposter: async () => { throw new Error("Wix svarade 503"); },
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.misslyckade).toBe(2);
    expect(s.errors.every((e) => e.error.includes("503"))).toBe(true);
    expect(sparade).toHaveLength(0);
  });

  it("☠️ `limit` är EXAKT — tuggan kapas mot det som återstår", async () => {
    // Utan kapningen hade `limit: 1` skrivit hela den första tuggan. `limit`
    // finns för att hålla en serverless-rutt innanför sina 300 sekunder.
    const manga = Array.from({ length: 30 }, (_, i) => `P-${String(i).padStart(3, "0")}`);
    const { d } = deps({
      fetchFeed: async () => feedMed(...manga.map((s) => rad(s, { qty: 50 }))),
      listAosom: async () => manga.map((s) => mappning(s)),
      listWixPriser: async () => wixPriser(
        Object.fromEntries(manga.map((s) => [`wix-${s}`, BASPRIS])),
      ),
    });

    const s = await runAosomSync(d, { dryRun: false, limit: 3 });

    expect(s.lagerUppdaterade).toBe(3);
    expect(s.granskade).toBe(3);
    expect(s.stoppedBy).toBe("limit");
    expect(s.cursor).toBe("P-002");
  });

  it("lagerDrift räknar butikens saldo mot stämpeln — en rad som ändå skrivs är ingen extra skrivning", async () => {
    // Samma frågeställning som `jamforelsePris` byggdes för på priset. Båda
    // raderna vill skrivas redan för att flödet (47) skiljer sig från
    // stämpeln, så driften lägger inte till någon skrivning här — se
    // "lagerdrift" nedan för raden där den gör det.
    const { d } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 }), rad("B-2", { qty: 50 })),
      listAosom: async () => [
        { ...mappning("A-1"), aosomSyncedQty: 9 },
        { ...mappning("B-2"), aosomSyncedQty: 4 },
      ],
      // Butiken säger 9 för A-1 (stämmer) och 0 för B-2 (drivit isär).
      lasLagerposter: async (ids) =>
        ids.map((id) => ({
          id: `inv-${id}`,
          revision: "1",
          productId: id,
          quantity: id === "wix-A-1" ? 9 : 0,
        })),
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.lagerDrift).toBe(1);
    expect(s.lagerUppdaterade).toBe(2);
    expect(s.lagerDriftRattade).toBe(0);
    expect(s.lagerDriftProdukter).toEqual([]);
  });

  it("torrkörningen LÄSER lagret men skriver inget", async () => {
    // En torrkörning ska säga sanningen om vad en skarp skulle göra, och
    // `utanLagerrader` går inte att veta utan att titta. Läsningar ändrar
    // ingenting.
    let last = 0;
    let skrivet = 0;
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listAosom: async () => [mappning("A-1")],
      lasLagerposter: async (ids) => {
        last++;
        return ids.map((id) => ({ id: `inv-${id}`, revision: "1", productId: id, quantity: 0 }));
      },
      skrivLager: async (u) => { skrivet++; return { lyckade: u.map((x) => x.id), misslyckade: [] }; },
    });

    const s = await runAosomSync(d, { dryRun: true });

    expect(last).toBe(1);
    expect(skrivet).toBe(0);
    expect(sparade).toHaveLength(0);
    expect(s.lagerUppdaterade).toBe(1);
  });

  it("☠️ skrevs bara PRISET stämplas inte aosomSyncedQty", async () => {
    // Annars hade nästa körning trott att saldot redan speglats.
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { wholesaleEur: 60 })),
      // aosomSyncedQty stämmer redan, i stämpeln och i butiken, så bara
      // priset vill skrivas.
      listAosom: async () => [{ ...mappning("A-1"), aosomSyncedQty: synligtSaldo(rad("A-1").qty) }],
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, synligtSaldo(rad("A-1").qty))),
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.lagerUppdaterade).toBe(0);
    expect(s.prisUppdaterade).toBe(1);
    expect(sparade[0].aosomSyncedQty).toBe(synligtSaldo(rad("A-1").qty));
  });
});

describe("prisLast — låst pris", () => {
  // ☠️ VARFÖR LÅSET FINNS. Synken tillämpar husets regel (1,20 × landedCostSek)
  // på varje Aosom-rad var sjätte timme. Det är rätt för sortimentet i stort,
  // men en rad kan ha ett pris som satts av något annat än kostnaden — t.ex.
  // kontorsstolen f13cd415 (2026-09-05), som stod på 1 299 kr som
  // AliExpress-vara och efter ommappningen till Aosom hade fått 1 099 kr av
  // regeln. Sänkningen kom av att vi bytte LEVERANTÖR, inte av att marknaden
  // rört sig, och kunderna betalar redan 1 299.
  //
  // Utan låset finns ingen väg dit: nästa körning skriver tillbaka regelpriset
  // och det ser ut som om ändringen "inte tog".

  /** Butikens pris ligger 200 kr under regelns — utan lås SKA synken skriva. */
  const LÅGT = BASPRIS - 200;

  it("skriver INTE priset på en låst rad", async () => {
    const { d, priser } = deps({
      listAosom: async () => [mappning("A-1", { prisLast: true }), mappning("B-2")],
      listWixPriser: async () => wixPriser({ "wix-A-1": LÅGT, "wix-B-2": LÅGT }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    // Bara den olåsta raden fick sitt pris skrivet.
    expect(priser.map((p) => p.id)).toEqual(["wix-B-2"]);
    expect(s.prisUppdaterade).toBe(1);
  });

  it("KONTROLL: samma fixtur utan lås skriver båda priserna", async () => {
    // Utan den här raden bevisar testet ovan ingenting — en tom prislista ser
    // likadan ut vare sig grinden fungerar eller fixturen är fel byggd.
    const { d, priser } = deps({
      listAosom: async () => [mappning("A-1"), mappning("B-2")],
      listWixPriser: async () => wixPriser({ "wix-A-1": LÅGT, "wix-B-2": LÅGT }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser.map((p) => p.id).sort()).toEqual(["wix-A-1", "wix-B-2"]);
    expect(s.prisUppdaterade).toBe(2);
  });

  it("☠️ lagret synkas ÄNDÅ — låset rör bara priset", async () => {
    // Att sluta spegla saldot hade betytt att vi säljer något vi inte har, och
    // det är ett kundfel medan ett oförändrat pris inte är det.
    const { d, lager } = deps({
      listAosom: async () => [mappning("A-1", { prisLast: true })],
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listWixPriser: async () => wixPriser({ "wix-A-1": LÅGT }),
    });
    await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([{ id: "wix-A-1", antal: 50 - LAGER_BUFFERT }]);
  });

  it("⚠️ låsta rader RÄKNAS, de hoppas inte tyst över", async () => {
    // Ett låst pris slutar följa kostnaden — stiger Aosoms frakt äts marginalen
    // tyst. Talet i summeringen är det som gör låset synligt igen.
    const { d } = deps({
      listAosom: async () => [mappning("A-1", { prisLast: true }), mappning("B-2")],
      listWixPriser: async () => wixPriser({ "wix-A-1": LÅGT, "wix-B-2": LÅGT }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.prisLasta).toBe(1);
    expect(s.granskade).toBe(2);
  });

  it("☠️ en låst rad skrivs ALDRIG, hur långt priset än ligger från regeln, och står inte bland hoppen", async () => {
    // Grinden ligger FÖRE uträkningen med flit. Sedan taket togs bort
    // (2026-11-25) är låset det enda som håller ett pris kvar där Leonard satt
    // det: ett pris vi inte tänker skriva ska varken skrivas eller stå i raden.
    const LÅNGT_BORT = BASPRIS * 3;
    const låst = deps({
      listAosom: async () => [mappning("A-1", { prisLast: true })],
      listWixPriser: async () => wixPriser({ "wix-A-1": LÅNGT_BORT }),
    });
    const s = await runAosomSync(låst.d, { dryRun: false });
    expect(låst.priser).toEqual([]);
    expect(s.varningar).toEqual([]);
    expect(s.storaHopp).toEqual([]);
    expect(s.prisLasta).toBe(1);

    // KONTROLL: utan låset skrivs regelpriset — annars mäter testet ingenting.
    const olåst = deps({
      listAosom: async () => [mappning("A-1")],
      listWixPriser: async () => wixPriser({ "wix-A-1": LÅNGT_BORT }),
    });
    const s2 = await runAosomSync(olåst.d, { dryRun: false });
    expect(olåst.priser).toEqual([expect.objectContaining({ id: "wix-A-1", pris: BASPRIS })]);
    expect(s2.storaHopp).toEqual([expect.objectContaining({ wixProductId: "wix-A-1", fran: LÅNGT_BORT, till: BASPRIS })]);
    expect(s2.storaHopp[0].andringPct).toBeLessThan(-STORT_PRISHOPP_PCT);
  });

  it("låset gäller BARA sin egen rad", async () => {
    const { d, priser } = deps({
      listAosom: async () => [mappning("A-1", { prisLast: true }), mappning("B-2", { prisLast: false })],
      listWixPriser: async () => wixPriser({ "wix-A-1": LÅGT, "wix-B-2": LÅGT }),
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(priser).toHaveLength(1);
    expect(priser[0].id).toBe("wix-B-2");
    expect(s.prisLasta).toBe(1);
  });
});

describe("☠️ en levande fyndauktion äger priset (2026-10-13)", () => {
  // Sedan 2026-10-13 går priskörningar 09:20 och 15:20 UTC, mitt i
  // auktionstimmarna (07–19 svensk tid). Auktionens steg ligger under
  // regelpriset, så synken hade skrivit regelpriset över steget, och det hade
  // stått kvar tills tick-cronen bytte steg.

  /** Auktionens steg: 200 kr under regelpriset. Utan auktion SKA synken skriva. */
  const STEG = BASPRIS - 200;

  it("skriver INTE priset på en produkt i auktion", async () => {
    const { d, priser } = deps({
      lasAuktionsprodukter: async () => new Set(["wix-A-1"]),
      listWixPriser: async () => wixPriser({ "wix-A-1": STEG, "wix-B-2": STEG }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser.map((p) => p.id)).toEqual(["wix-B-2"]);
    expect(s.prisUppdaterade).toBe(1);
    expect(s.iAuktion).toBe(1);
    expect(s.iAuktionProdukter).toEqual(["wix-A-1"]);
  });

  it("KONTROLL: samma fixtur utan auktion skriver båda priserna", async () => {
    const { d, priser } = deps({
      listWixPriser: async () => wixPriser({ "wix-A-1": STEG, "wix-B-2": STEG }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser.map((p) => p.id).sort()).toEqual(["wix-A-1", "wix-B-2"]);
    expect(s.iAuktion).toBe(0);
  });

  it("☠️ lagret synkas ÄNDÅ — auktionen äger bara priset", async () => {
    const { d, lager } = deps({
      lasAuktionsprodukter: async () => new Set(["wix-A-1"]),
      listAosom: async () => [mappning("A-1")],
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listWixPriser: async () => wixPriser({ "wix-A-1": STEG }),
    });
    await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([{ id: "wix-A-1", antal: S50 }]);
  });

  it("☠️ en produkt i auktion får ALDRIG sitt pris skrivet, hur långt det än ligger från regeln", async () => {
    // Sedan taket togs bort (2026-11-25) är auktionslåset det enda som håller
    // synken borta från auktionens pris.
    const LÅNGT_BORT = BASPRIS * 3;
    const iAuktion = deps({
      lasAuktionsprodukter: async () => new Set(["wix-A-1"]),
      listAosom: async () => [mappning("A-1")],
      listWixPriser: async () => wixPriser({ "wix-A-1": LÅNGT_BORT }),
    });
    const s = await runAosomSync(iAuktion.d, { dryRun: false });
    expect(iAuktion.priser).toEqual([]);
    expect(s.varningar).toEqual([]);
    expect(s.storaHopp).toEqual([]);
    expect(s.iAuktion).toBe(1);

    // KONTROLL: utan auktion skrivs regelpriset.
    const utan = deps({
      listAosom: async () => [mappning("A-1")],
      listWixPriser: async () => wixPriser({ "wix-A-1": LÅNGT_BORT }),
    });
    const s2 = await runAosomSync(utan.d, { dryRun: false });
    expect(utan.priser).toEqual([expect.objectContaining({ id: "wix-A-1", pris: BASPRIS })]);
    expect(s2.storaHopp).toHaveLength(1);
  });

  it("☠️ en sammanslagen sida i auktion får inget pris på NÅGON färg", async () => {
    const bas = mappning("A-1");
    const sida: ProductMappingRecord = {
      ...bas,
      wixProductId: "wix-stol",
      variants: [
        { ...bas.variants[0], sku: "FP-stol-svart", wixVariantId: "wixvar-svart", choices: { Färg: "Svart" }, aosomSyncedQty: S50 },
        {
          ...mappning("G-7").variants[0],
          sku: "FP-stol-gra",
          wixVariantId: "wixvar-gra",
          choices: { Färg: "Grå" },
          aosomSyncedQty: S50,
        },
      ],
    };
    const sidDeps = (auktion: Set<string>) =>
      deps({
        lasAuktionsprodukter: async () => auktion,
        fetchFeed: async () => feedMed(rad("A-1"), rad("G-7")),
        listAosom: async () => [sida],
        lasMappningar: async (ids) => new Map(ids.map((id) => [id, sida])),
        lasLagerposter: async () => [
          { id: "inv-svart", revision: "1", productId: "wix-stol", variantId: "wixvar-svart", quantity: S50 },
          { id: "inv-gra", revision: "1", productId: "wix-stol", variantId: "wixvar-gra", quantity: S50 },
        ],
        lasVariantPriser: async () =>
          new Map([["wix-stol", new Map([["wixvar-svart", STEG], ["wixvar-gra", STEG]])]]),
      });

    const i = sidDeps(new Set(["wix-stol"]));
    const s = await runAosomSync(i.d, { dryRun: false });
    expect(i.priser).toEqual([]);
    expect(s.iAuktion).toBe(1);

    // KONTROLL: utan auktion skrivs båda färgerna.
    const u = sidDeps(new Set());
    const s2 = await runAosomSync(u.d, { dryRun: false });
    expect(u.priser.map((p) => p.variant.wixVariantId).sort()).toEqual(["wixvar-gra", "wixvar-svart"]);
    expect(s2.iAuktion).toBe(0);
  });

  it("☠️ går auktionerna inte att läsa skrivs INGA priser — lagret synkas och felet syns", async () => {
    let variantlasningar = 0;
    const { d, priser, lager } = deps({
      lasAuktionsprodukter: async () => {
        throw new Error("Postgres svarar inte");
      },
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 }), rad("B-2")),
      listWixPriser: async () => wixPriser({ "wix-A-1": STEG, "wix-B-2": STEG }),
      lasVariantPriser: async () => {
        variantlasningar++;
        return new Map();
      },
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser).toEqual([]);
    expect(s.prisUppdaterade).toBe(0);
    // Båda raderna saknar stämpel, så båda saldona skrivs.
    expect(lager.map((l) => l.id).sort()).toEqual(["wix-A-1", "wix-B-2"]);
    expect(s.lagerUppdaterade).toBe(2);
    expect(s.prislistaFel).toMatch(/fyndauktionerna gick inte att läsa/);
    expect(s.prislistaFel).toMatch(/Postgres svarar inte/);
    expect(variantlasningar).toBe(0);
  });

  it("läser auktionerna EN gång per körning, och inte alls utan prisdel", async () => {
    let lasningar = 0;
    const lasAuktionsprodukter = async () => {
      lasningar++;
      return new Set<string>();
    };
    // Två tuggor: CHUNK_PRODUKTER är 50, och feeden har 70 mappade rader.
    const skus = Array.from({ length: 70 }, (_, i) => `C-${String(i).padStart(2, "0")}`);
    const { d } = deps({
      lasAuktionsprodukter,
      fetchFeed: async () => feedMed(...skus.map((k) => rad(k))),
      listAosom: async () => skus.map((k) => mappning(k)),
    });
    const s = await runAosomSync(d, { dryRun: true });
    expect(s.granskade).toBe(70);
    expect(lasningar).toBe(1);

    lasningar = 0;
    await runAosomSync(d, { dryRun: true, skipPrices: true });
    expect(lasningar).toBe(0);
  });

  it("torrkörningen räknar dem också", async () => {
    const { d, priser } = deps({
      lasAuktionsprodukter: async () => new Set(["wix-A-1", "wix-B-2"]),
      listWixPriser: async () => wixPriser({ "wix-A-1": STEG, "wix-B-2": STEG }),
    });
    const s = await runAosomSync(d, { dryRun: true });
    expect(priser).toEqual([]);
    expect(s.iAuktion).toBe(2);
    expect(s.iAuktionProdukter.sort()).toEqual(["wix-A-1", "wix-B-2"]);
  });
});

describe("☠️ ej skeppbar rad — fraktsentinelen gatas i SYNKEN, inte bara vid importen", () => {
  // Bakgrund (2026-09-10): `isShippableToSe` hade fem anropare och synken var
  // inte en av dem. Massagebänken ‹REDIGERAT› importerades med fraktandel
  // 0,292 — helt normal frakt — och bar sedan Aosoms "skickas inte hit"-värde
  // 999,90 €. Synken speglade saldot vidare, och sidan låg publicerad och
  // köpbar för en vara vi inte kunde expediera. Samma mönster som den döda
  // AE-listningen: importen gatade, synken gjorde det inte.
  const SENTINEL = 999.9;

  it("nollar saldot och skriver INGET pris", async () => {
    const { d, lager, priser } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { seFreightEur: SENTINEL }), rad("B-2")),
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.ejSkeppbara).toBe(1);
    // Saldot nollas — sidan ligger KVAR (samma SEO-beslut som döda AE-listningar).
    expect(lager).toContainEqual({ id: "wix-A-1", antal: 0 });
    // ☠️ Och inget pris. `landedCostEur` adderar sentinelfrakten rakt av, så
    // regelpriset blir tiotusentals kronor på en vara som kostar 40 €.
    expect(priser.map((p) => p.id)).not.toContain("wix-A-1");
  });

  it("☠️ hamnar INTE i `varningar` — det är ett känt tillstånd, inte ett larm", async () => {
    // Det här är testet som fäller om grinden tas bort: utan den räknas
    // sentinelfrakten in. Före 2026-11-25 stoppade taket det hoppet och raden
    // fyrade en varning varje natt. ☠️ Sedan taket togs bort är grinden den
    // ENDA spärren: utan den skrivs ett pris på tiotusentals kronor.
    const { d, priser } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { seFreightEur: SENTINEL }), rad("B-2")),
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.varningar).toHaveLength(0);
    expect(s.storaHopp).toEqual([]);
    expect(priser.map((p) => p.id)).not.toContain("wix-A-1");
  });

  it("☠️ räknas INTE som slutsåld — 'Aosom har slut' och 'skickas inte hit' är olika besked", async () => {
    const { d } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { seFreightEur: SENTINEL }), rad("B-2")),
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.ejSkeppbara).toBe(1);
    expect(s.slutsalda).toBe(0);
  });

  it("en verkligt slutsåld rad räknas som slutsåld, inte som ej skeppbar", async () => {
    // Kontrollen åt andra hållet: de två räknarna får inte glida ihop.
    const { d } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 0 }), rad("B-2")),
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.slutsalda).toBe(1);
    expect(s.ejSkeppbara).toBe(0);
  });

  it("⚠️ en NORMAL frakt rörs inte av grinden — den får inte vara för bred", async () => {
    // Utan den här kontrollen kunde grinden vara skriven tvärtom och alla
    // tester ovan hade ändå gått igenom.
    const { d, lager, priser } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { seFreightEur: 20 }), rad("B-2")),
      listWixPriser: async () => wixPriser({ "wix-A-1": BASPRIS - 100 }),
    });

    const s = await runAosomSync(d, { dryRun: false });

    expect(s.ejSkeppbara).toBe(0);
    expect(lager).toContainEqual({ id: "wix-A-1", antal: 50 - LAGER_BUFFERT });
    expect(priser.map((p) => p.id)).toContain("wix-A-1");
  });
});

describe("konkurrentregeln — pris mot dealproffsen (2026-09-15)", () => {
  // ☠️ VARFÖR REGELN LEVER HÄR. Synken räknar om varje Aosom-pris var sjätte
  // timme, så ett handsatt pris är borta till kvällen och 900 lås hade slutat
  // följa kostnaden. Regeln ger raden ett MÅL i stället: strax under
  // dealproffsen, aldrig under husets regelpris, aldrig över 1,50 × landad.
  // Se lib/pricing/konkurrentregel.ts.

  const farskt = (pris: number) => ({ pris, hamtad: new Date().toISOString() });
  const gammalt = (pris: number) => ({
    pris,
    hamtad: new Date(Date.now() - 10 * 86_400_000).toISOString(),
  });

  it("lyfter priset mot strax under dealproffsen på en rad med grupp", async () => {
    const { d, priser } = deps({
      listAosom: async () => [
        mappning("A-1", { prisgrupp: "A", konkurrent: farskt(1200) }),
        mappning("B-2"),
      ],
    });
    const s = await runAosomSync(d, { dryRun: false });

    // BASPRIS är 999; 2 % under 1 200 är 1 176 → charm9 nedåt → 1 169.
    expect(priser).toEqual([
      expect.objectContaining({ id: "wix-A-1", pris: 1169 }),
    ]);
    expect(s.prisUppdaterade).toBe(1);
    expect(s.konkurrentMal).toBe(1);
    expect(s.varningar).toEqual([]);
  });

  it("☠️ KONTROLL: samma konkurrentpris UTAN grupp ändrar ingenting", async () => {
    // Opt-in per rad: att deploya regeln får inte röra ett enda pris.
    const { d, priser } = deps({
      listAosom: async () => [mappning("A-1", { konkurrent: farskt(1200) }), mappning("B-2")],
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser).toHaveLength(0);
    expect(s.konkurrentMal + s.konkurrentTak + s.konkurrentGolv + s.konkurrentFrysta).toBe(0);
  });

  it("☠️ ett gammalt konkurrentpris FRYSER raden — inget skrivs, ingen varning, och det räknas", async () => {
    // Butiken står på ett lyft pris från förra veckan. Hade regeln fallit
    // tillbaka på golvet hade synken sänkt priset 170 kr för att jämförelsen
    // stod still.
    const { d, priser } = deps({
      listAosom: async () => [mappning("A-1", { prisgrupp: "A", konkurrent: gammalt(1200) })],
      listWixPriser: async () => wixPriser({ "wix-A-1": 1169 }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser).toHaveLength(0);
    expect(s.konkurrentFrysta).toBe(1);
    expect(s.varningar).toEqual([]);
  });

  it("☠️ KONTROLL: samma rad med FÄRSKT pris skrivs — frysningen är åldern, inte fixturen", async () => {
    const { d, priser } = deps({
      listAosom: async () => [mappning("A-1", { prisgrupp: "A", konkurrent: farskt(1300) })],
      listWixPriser: async () => wixPriser({ "wix-A-1": 1169 }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser.map((p) => p.id)).toEqual(["wix-A-1"]);
    expect(s.konkurrentFrysta).toBe(0);
    expect(s.konkurrentMal + s.konkurrentTak).toBe(1);
  });

  it("deras pris under vårt golv → vi står kvar på regelpriset, och raden räknas som golv", async () => {
    const { d, priser } = deps({
      listAosom: async () => [mappning("A-1", { prisgrupp: "A", konkurrent: farskt(900) })],
    });
    const s = await runAosomSync(d, { dryRun: false });

    // Butiken står redan på BASPRIS = regelpriset → inget att skriva.
    expect(priser).toHaveLength(0);
    expect(s.konkurrentGolv).toBe(1);
  });

  it("målet över taket → konkurrentregelns tak gäller, och hoppet blir inget stort hopp", async () => {
    // Landad 832,50 → tak 1 248,75 → charm9 nedåt 1 239. Deras 2 000 hade gett 1 960.
    const { d, priser } = deps({
      listAosom: async () => [mappning("A-1", { prisgrupp: "A", konkurrent: farskt(2000) })],
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser).toEqual([expect.objectContaining({ id: "wix-A-1", pris: 1239 })]);
    expect(s.konkurrentTak).toBe(1);
    expect(s.varningar).toEqual([]);
    expect(s.storaHopp).toEqual([]);
    expect((1239 - BASPRIS) / BASPRIS * 100).toBeLessThan(STORT_PRISHOPP_PCT);
  });

  it("grupp B ligger längre under än grupp A", async () => {
    const { d, priser } = deps({
      listAosom: async () => [mappning("A-1", { prisgrupp: "B", konkurrent: farskt(1200) })],
    });
    await runAosomSync(d, { dryRun: false });

    // 5 % under 1 200 är 1 140 → charm9 nedåt → 1 139.
    expect(priser).toEqual([expect.objectContaining({ id: "wix-A-1", pris: 1139 })]);
  });

  it("☠️ prisLast vinner över regeln — ett lås är ett lås", async () => {
    const { d, priser } = deps({
      listAosom: async () => [
        mappning("A-1", { prisLast: true, prisgrupp: "A", konkurrent: farskt(1200) }),
      ],
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser).toHaveLength(0);
    expect(s.prisLasta).toBe(1);
    expect(s.konkurrentMal).toBe(0);
  });

  it("lagret synkas ändå på en fryst rad — frysningen rör bara priset", async () => {
    const { d, lager } = deps({
      listAosom: async () => [mappning("A-1", { prisgrupp: "A", konkurrent: gammalt(1200) })],
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
    });
    await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([{ id: "wix-A-1", antal: 50 - LAGER_BUFFERT }]);
  });

  it("torrkörningen räknar samma utfall utan att skriva", async () => {
    const { d, priser } = deps({
      listAosom: async () => [mappning("A-1", { prisgrupp: "A", konkurrent: farskt(1200) })],
    });
    const s = await runAosomSync(d);

    expect(s.dryRun).toBe(true);
    expect(priser).toHaveLength(0);
    expect(s.konkurrentMal).toBe(1);
  });
});

// ── FÄRGSAMMANSLAGNA SIDOR (2026-09-27) ────────────────────────────────────
// En sammanslagen sida är EN Wix-produkt med en Aosom-artikel per färg. Varje
// färg har sitt eget saldo och sitt eget pris hos Aosom. Den gamla vägen läste
// radens artikel för hela sidan och hade skrivit den första färgens saldo på
// båda — alltså sålt en färg Aosom inte har. Se lib/aosom/artiklar.ts.

describe("färgsammanslagna sidor — en artikel per variant", () => {
  const farskt = (pris: number) => ({ pris, hamtad: new Date().toISOString() });

  /** Svart (A-1, radens artikel) och grå (G-7, det pensionerade utkastets). */
  function sammanslagen(over: Partial<ProductMappingRecord> = {}): ProductMappingRecord {
    const bas = mappning("A-1");
    const landadGra = landadKostnadSek(rad("G-7"), FX.eurToSek);
    return {
      ...bas,
      wixProductId: "wix-stol",
      variants: [
        {
          ...bas.variants[0],
          sku: "FP-stol-svart",
          wixVariantId: "wixvar-svart",
          choices: { Färg: "Svart" },
          aosomSyncedQty: S50,
        },
        {
          supplierVariantId: "G-7",
          sku: "FP-stol-gra",
          wixVariantId: "wixvar-gra",
          choices: { Färg: "Grå" },
          costUsd: landadGra / FX.usdToSek,
          landedCostSek: landadGra,
          grossSek: BASPRIS,
          aosomSyncedQty: S50,
        },
      ],
      ...over,
    };
  }

  const posterStol = (svart = S50, gra = S50) => [
    { id: "inv-svart", revision: "1", productId: "wix-stol", variantId: "wixvar-svart", quantity: svart },
    { id: "inv-gra", revision: "1", productId: "wix-stol", variantId: "wixvar-gra", quantity: gra },
  ];

  /** Feed: svart 50 i lager (S50 synligt), grå 13 (S13 synligt). */
  function stolDeps(
    over: Partial<AosomSyncDeps> = {},
    feed: AosomRow[] = [rad("A-1"), rad("G-7", { qty: 13 })],
  ) {
    return deps({
      fetchFeed: async () => feedMed(...feed),
      listAosom: async () => [sammanslagen()],
      lasLagerposter: async () => posterStol(),
      lasVariantPriser: async () =>
        new Map([["wix-stol", new Map([["wixvar-svart", BASPRIS], ["wixvar-gra", BASPRIS]])]]),
      ...over,
    });
  }

  it("☠️ varje färg får sitt EGET saldo — aldrig radens", async () => {
    const { d, lager, sparade } = stolDeps();
    const s = await runAosomSync(d, { dryRun: false });

    // Svart står redan på S50. Grå har 13 hos Aosom → S13 synligt.
    expect(lager).toEqual([{ id: "gra", antal: S13 }]);
    expect(s.flerartikelrader).toBe(1);
    expect(s.lagerUppdaterade).toBe(1);
    expect(s.okandaVarianter).toBe(0);
    expect(sparade).toHaveLength(1);
    expect(sparade[0].variants.map((v) => v.aosomSyncedQty)).toEqual([S50, S13]);
    // Radens tal är sidans totala saldo.
    expect(sparade[0].aosomSyncedQty).toBe(S50 + S13);
  });

  it("en färg som försvunnit ur feeden nollas — den andra står kvar", async () => {
    const { d, lager } = stolDeps({}, [rad("A-1")]);
    const s = await runAosomSync(d, { dryRun: false });
    expect(lager).toEqual([{ id: "gra", antal: 0 }]);
    expect(s.urFeeden).toBe(1);
  });

  it("☠️ priset skrivs per variant och mot VARIANTENS pris i butiken", async () => {
    const dyrare = rad("G-7", { qty: 13, wholesaleEur: 60 });
    const vantat = computePriceWithRules(
      landadKostnadSek(dyrare, FX.eurToSek) / FX.usdToSek,
      REGLER,
      null,
    ).grossSek;
    expect(vantat).not.toBe(BASPRIS);

    const { d, priser, sparade } = stolDeps({}, [rad("A-1"), dyrare]);
    const s = await runAosomSync(d, { dryRun: false });

    expect(priser).toEqual([
      expect.objectContaining({ id: "wix-stol", pris: vantat, variant: { wixVariantId: "wixvar-gra", sku: "FP-stol-gra" } }),
    ]);
    expect(s.prisUppdaterade).toBe(1);
    expect(sparade[0].variants[1].grossSek).toBe(vantat);
    expect(sparade[0].variants[1].landedCostSek).toBe(landadKostnadSek(dyrare, FX.eurToSek));
    // Den svarta färgens pris och kostnad är orörda.
    expect(sparade[0].variants[0].grossSek).toBe(BASPRIS);
  });

  it("☠️ ett stort hopp sänker den ENA färgen, utan godkännande, och står i storaHopp", async () => {
    // Samma form som gunghästen: en färg ligger långt över husets regel. Före
    // 2026-11-25 stoppade taket sänkningen tills Leonard godkänt den.
    const billig = rad("G-7", { qty: 13, wholesaleEur: 5, seFreightEur: 5 });
    const med = stolDeps({}, [rad("A-1"), billig]);
    const s2 = await runAosomSync(med.d, { dryRun: false });
    expect(med.priser).toEqual([
      expect.objectContaining({ id: "wix-stol", variant: { wixVariantId: "wixvar-gra", sku: "FP-stol-gra" } }),
    ]);
    expect(s2.varningar).toEqual([]);
    expect(s2.godkandaHopp).toEqual([]);
    expect(s2.storaHopp).toEqual([expect.objectContaining({ wixProductId: "wix-stol", fran: BASPRIS })]);
    expect(s2.storaHopp[0].andringPct).toBeLessThan(-STORT_PRISHOPP_PCT);
    // Den svarta färgen rörs inte.
    expect(med.sparade[0].variants[0].grossSek).toBe(BASPRIS);
  });

  it("☠️ konkurrentpriset gäller bara radens EGEN artikel — den andra färgen får husets regel", async () => {
    const { d, priser } = stolDeps({
      listAosom: async () => [sammanslagen({ prisgrupp: "A", konkurrent: farskt(1200) })],
    });
    const s = await runAosomSync(d, { dryRun: false });

    // Samma tal som på en vanlig rad (se konkurrentregelns test): 1 169 på den
    // svarta. Den grå står kvar på regelpriset, alltså skrivs ingenting där.
    expect(priser).toEqual([
      expect.objectContaining({ pris: 1169, variant: { wixVariantId: "wixvar-svart", sku: "FP-stol-svart" } }),
    ]);
    expect(s.konkurrentMal).toBe(1);
  });

  it("☠️ priserna per variant läses per tugga — inte för hela katalogen före första produkten", async () => {
    // 2026-10-13: läsningen låg före loopen och tog alla ~360 sammanslagna
    // sidor, en i taget. Den åt tidsbudgeten innan en enda produkt granskats,
    // och nattens priskörning nådde aldrig svansen av katalogen.
    const andra: ProductMappingRecord = {
      ...sammanslagen(),
      wixProductId: "wix-stol2",
      supplierProductId: "aosom:Y-1",
      variants: sammanslagen().variants.map((v, i) => ({
        ...v,
        supplierVariantId: i === 0 ? "Y-1" : "Y-2",
        wixVariantId: i === 0 ? "w2-a" : "w2-b",
        sku: i === 0 ? "FP-stol2-a" : "FP-stol2-b",
      })),
    };
    const lasta: string[][] = [];
    let forbi = false;
    // Första sidan står redan rätt (grå synkad på S13), så tuggan skriver
    // ingenting och det är tidsbudgeten, inte `limit`, som stoppar.
    const forsta = sammanslagen();
    forsta.variants = forsta.variants.map((v, i) => (i === 1 ? { ...v, aosomSyncedQty: S13 } : v));
    const { d } = stolDeps(
      {
        listAosom: async () => [forsta, andra],
        lasLagerposter: async () => posterStol(S50, S13),
        lasVariantPriser: async (idn) => {
          lasta.push([...idn]);
          forbi = true;
          return new Map([["wix-stol", new Map([["wixvar-svart", BASPRIS], ["wixvar-gra", BASPRIS]])]]);
        },
        // Tidsbudgeten tar slut efter första tuggan.
        now: () => (forbi ? 10_000_000 : 0),
      },
      [rad("A-1"), rad("G-7", { qty: 13 }), rad("Y-1"), rad("Y-2")],
    );
    const s = await runAosomSync(d, { dryRun: true, limit: 1, timeBudgetMs: 1_000 });

    expect(lasta).toEqual([["wix-stol"]]);
    expect(s.granskade).toBe(1);
    expect(s.stoppedBy).toBe("tidsbudget");
    expect(s.prislistaFel).toBeNull();
  });

  it("☠️ utan priser per variant skrivs inget pris på sidan — och det syns", async () => {
    const { d, priser, lager } = stolDeps(
      { lasVariantPriser: undefined },
      [rad("A-1", { wholesaleEur: 60 }), rad("G-7", { qty: 13, wholesaleEur: 60 })],
    );
    const s = await runAosomSync(d, { dryRun: false });
    expect(priser).toEqual([]);
    expect(s.utanWixPris).toBe(1);
    expect(s.prislistaFel).toMatch(/per variant/);
    // Lagret synkas ändå — ett läsfel i prisdelen får inte stoppa det.
    expect(lager).toEqual([{ id: "gra", antal: S13 }]);
  });

  it("☠️ ett prisfel på den ena färgen stämplar ändå den andras nya pris", async () => {
    const feed = [rad("A-1", { wholesaleEur: 60 }), rad("G-7", { qty: 13, wholesaleEur: 60 })];
    const vantat = computePriceWithRules(
      landadKostnadSek(feed[0], FX.eurToSek) / FX.usdToSek,
      REGLER,
      null,
    ).grossSek;
    const { d, sparade } = stolDeps({
      setPrice: async (_id, variant) => {
        if (variant.wixVariantId === "wixvar-gra") throw new Error("Wix svarade 500");
      },
    }, feed);
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.misslyckade).toBe(1);
    expect(s.prisUppdaterade).toBe(1);
    expect(sparade).toHaveLength(1);
    expect(sparade[0].variants[0].grossSek).toBe(vantat);
    expect(sparade[0].variants[1].grossSek).toBe(BASPRIS);
  });

  it("lagerdrift mäts per variant", async () => {
    const { d } = stolDeps({ lasLagerposter: async () => posterStol(S50, 30) });
    const s = await runAosomSync(d);
    expect(s.lagerDrift).toBe(1);
  });

  it("torrkörningen räknar sidan utan att skriva", async () => {
    const { d, lager, priser, sparade } = stolDeps();
    const s = await runAosomSync(d);
    expect([lager, priser, sparade]).toEqual([[], [], []]);
    expect(s.lagerUppdaterade).toBe(1);
    expect(s.flerartikelrader).toBe(1);
  });

  it("?sku= träffar sidan på den andra färgens artikel också", async () => {
    const { d } = stolDeps();
    const s = await runAosomSync(d, { onlySkus: ["G-7"] });
    expect(s.granskade).toBe(1);
  });

  describe("☠️ okända varianter — Wix har en färg som mappningen inte känner till", () => {
    // Läget efter en sammanslagning där Wix fick den nya färgen men mappningen
    // aldrig skrevs. Den gamla vägen skrev radens saldo på varje lagerrad.

    const tvaPoster = async () => [
      { id: "inv-wix-A-1", revision: "1", productId: "wix-A-1", variantId: "wixvar-A-1", quantity: 0 },
      { id: "inv-ny", revision: "1", productId: "wix-A-1", variantId: "wixvar-ny", quantity: S50 },
    ];

    it("nollas i stället för att få radens saldo — och syns", async () => {
      const { d, lager } = deps({ listAosom: async () => [mappning("A-1")], lasLagerposter: tvaPoster });
      const s = await runAosomSync(d, { dryRun: false });
      expect(lager).toEqual([
        { id: "wix-A-1", antal: S50 },
        { id: "ny", antal: 0 },
      ]);
      expect(s.okandaVarianter).toBe(1);
      expect(s.errors.map((e) => e.error)).toEqual([
        "1 variant(er) i Wix som mappningen inte känner till — deras lager nollas",
      ]);
    });

    it("nollas även när radens eget saldo redan stämmer", async () => {
      const { d, lager } = deps({
        listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 })],
        // Radens egen post står på stämpelns tal: "redan stämmer" i butiken
        // också, inte bara i mappningen.
        lasLagerposter: async () => [
          { id: "inv-wix-A-1", revision: "1", productId: "wix-A-1", variantId: "wixvar-A-1", quantity: S50 },
          { id: "inv-ny", revision: "1", productId: "wix-A-1", variantId: "wixvar-ny", quantity: S50 },
        ],
      });
      await runAosomSync(d, { dryRun: false });
      expect(lager).toEqual([{ id: "ny", antal: 0 }]);
    });

    it("står i torrkörningen också — där ska den upptäckas", async () => {
      const { d, lager } = deps({ listAosom: async () => [mappning("A-1")], lasLagerposter: tvaPoster });
      const s = await runAosomSync(d);
      expect(lager).toEqual([]);
      expect(s.okandaVarianter).toBe(1);
    });

    it("en vanlig rad med EN lagerpost skrivs som förut, vad dess id än är", async () => {
      const { d, lager } = deps({
        listAosom: async () => [mappning("A-1")],
        lasLagerposter: async () => [
          { id: "inv-wix-A-1", revision: "1", productId: "wix-A-1", variantId: "wixvar-annat", quantity: 0 },
        ],
      });
      const s = await runAosomSync(d, { dryRun: false });
      expect(lager).toEqual([{ id: "wix-A-1", antal: S50 }]);
      expect(s.okandaVarianter).toBe(0);
    });

    it("på en sammanslagen sida nollas en tredje, okänd färg", async () => {
      const { d, lager } = stolDeps({
        lasLagerposter: async () => [
          ...posterStol(S50, S13),
          { id: "inv-rod", revision: "1", productId: "wix-stol", variantId: "wixvar-rod", quantity: 5 },
        ],
      });
      const s = await runAosomSync(d, { dryRun: false });
      expect(lager).toEqual([{ id: "gra", antal: S13 }, { id: "rod", antal: 0 }]);
      expect(s.okandaVarianter).toBe(1);
    });
  });

  it("☠️ en tvetydig rad nollar lagret, skriver inget pris och stämplas aldrig", async () => {
    const tvetydig = sammanslagen();
    tvetydig.variants[1] = { ...tvetydig.variants[1], wixVariantId: undefined };
    const { d, lager, priser, sparade } = stolDeps({
      listAosom: async () => [tvetydig],
      lasLagerposter: async () => posterStol(5, 5),
    }, [rad("A-1", { wholesaleEur: 60 }), rad("G-7", { qty: 13 })]);
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([{ id: "svart", antal: 0 }, { id: "gra", antal: 0 }]);
    expect(priser).toEqual([]);
    expect(sparade).toEqual([]);
    expect(s.tvetydiga).toBe(1);
    expect(s.errors[0].error).toMatch(/tvetydig/);
    // Skälet namnger aldrig ett artikelnummer — felen går till en publik logg.
    expect(s.errors[0].error).not.toMatch(/A-1|G-7/);
  });
});

// ── LAGERDRIFT: FACIT ÄR BUTIKEN NÄR STÄMPELN LJUGER (2026-09-30) ──────────
// Synken skrev ett saldo när flödets tal skilde sig från mappningens stämpel,
// aldrig när butikens gjorde det. Hundburen 6297606f visade varför det inte
// räcker: sammanslagningen stämplade 90 cm med flödets tal, och synken 03:20
// nollade sedan varianten i butiken som okänd — den hade läst mappningen före
// sammanslagningen. Stämpeln sa "redan skrivet", butiken sa 0, och ingen
// körning rörde varianten igen förrän Aosoms saldo på artikeln ändrades.
// `lagerDrift` räknade den hela tiden (5 av 4 486 i torrkörningen 19:5x UTC).

describe("☠️ lagerdrift — en stämpel som ljuger rättas mot butiken", () => {
  /** Hundburen: 60 cm (radens artikel A-1) och 90 cm (H-9, givarens). */
  function hundbur(): ProductMappingRecord {
    const bas = mappning("A-1");
    const landad90 = landadKostnadSek(rad("H-9"), FX.eurToSek);
    return {
      ...bas,
      wixProductId: "wix-bur",
      variants: [
        {
          ...bas.variants[0],
          sku: "FP-bur-60",
          wixVariantId: "wixvar-60",
          choices: { Storlek: "60 cm" },
          aosomSyncedQty: S50,
        },
        {
          supplierVariantId: "H-9",
          sku: "FP-bur-90",
          wixVariantId: "wixvar-90",
          choices: { Storlek: "90 cm" },
          costUsd: landad90 / FX.usdToSek,
          landedCostSek: landad90,
          grossSek: BASPRIS,
          // Stämplad med flödets tal vid sammanslagningen.
          aosomSyncedQty: S125,
        },
      ],
    };
  }

  /** Butikens saldo per storlek. */
  const posterBur = (cm60: number, cm90: number) => [
    { id: "inv-60", revision: "1", productId: "wix-bur", variantId: "wixvar-60", quantity: cm60 },
    { id: "inv-90", revision: "1", productId: "wix-bur", variantId: "wixvar-90", quantity: cm90 },
  ];

  /** Flödet säger exakt stämplarnas tal: 50 → S50 och 125 → S125 synligt. */
  function burDeps(cm60: number, cm90: number, over: Partial<AosomSyncDeps> = {}) {
    return deps({
      fetchFeed: async () => feedMed(rad("A-1"), rad("H-9", { qty: 125 })),
      listAosom: async () => [hundbur()],
      lasLagerposter: async () => posterBur(cm60, cm90),
      lasVariantPriser: async () =>
        new Map([["wix-bur", new Map([["wixvar-60", BASPRIS], ["wixvar-90", BASPRIS]])]]),
      ...over,
    });
  }

  it("☠️ hundburens 90 cm: stämpeln säger flödets tal, butiken 0 → flödets saldo skrivs", async () => {
    const { d, lager, sparade } = burDeps(S50, 0);
    const s = await runAosomSync(d, { dryRun: false });

    // Bara 90 cm. 60 cm står redan på sitt tal i butiken och rörs inte.
    expect(lager).toEqual([{ id: "90", antal: S125 }]);
    expect(s.lagerDrift).toBe(1);
    expect(s.lagerUppdaterade).toBe(1);
    expect(s.lagerDriftRattade).toBe(1);
    expect(s.lagerDriftProdukter).toEqual(["wix-bur"]);
    expect(s.misslyckade).toBe(0);
    // Stämpeln skrivs om efter den bekräftade skrivningen, per variant.
    expect(sparade).toHaveLength(1);
    expect(sparade[0].variants.map((v) => v.aosomSyncedQty)).toEqual([S50, S125]);
  });

  it("KONTROLL: samma sida där butiken stämmer rörs inte alls", async () => {
    // Utan den här raden bevisar testet ovan ingenting — skrivningen kunde ha
    // kommit av något annat än driften.
    const { d, lager, sparade } = burDeps(S50, S125);
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([]);
    expect(sparade).toEqual([]);
    expect(s.lagerDrift).toBe(0);
    expect(s.lagerDriftRattade).toBe(0);
    expect(s.oforandrade).toBe(1);
  });

  it("torrkörningen räknar rättelsen men skriver ingenting", async () => {
    const { d, lager, priser, sparade } = burDeps(S50, 0);
    const s = await runAosomSync(d);

    expect(s.dryRun).toBe(true);
    expect([lager, priser, sparade]).toEqual([[], [], []]);
    expect(s.lagerUppdaterade).toBe(1);
    expect(s.lagerDriftRattade).toBe(1);
    expect(s.lagerDriftProdukter).toEqual(["wix-bur"]);
  });

  it("en vanlig rad som drivit skrivs — en som inte drivit rörs inte", async () => {
    const { d, lager, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 }), rad("B-2", { qty: 50 })),
      listAosom: async () => [
        mappning("A-1", { aosomSyncedQty: S50 }),
        mappning("B-2", { aosomSyncedQty: S50 }),
      ],
      // A-1 har drivit (butiken 0 mot stämpeln S50). B-2 stämmer.
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, id === "wix-A-1" ? 0 : S50)),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([{ id: "wix-A-1", antal: S50 }]);
    expect(sparade.map((m) => m.wixProductId)).toEqual(["wix-A-1"]);
    expect(sparade[0].aosomSyncedQty).toBe(S50);
    expect(s.lagerDrift).toBe(1);
    expect(s.lagerDriftRattade).toBe(1);
    expect(s.lagerDriftProdukter).toEqual(["wix-A-1"]);
    expect(s.oforandrade).toBe(1);
  });

  it("☠️ ett saldo som inte gick att läsa är okänt — ingen drift, ingen skrivning", async () => {
    // Samma hållning som `aterkomnaLagerrader`: okänt är aldrig noll.
    const { d, lager } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 })],
      lasLagerposter: async (ids) => ids.map((id) => ({ id: `inv-${id}`, revision: "1", productId: id })),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([]);
    expect(s.lagerDrift).toBe(0);
    expect(s.lagerDriftRattade).toBe(0);
  });

  it("en okänd variants saldo är ingen drift på raden — den nollas som förut", async () => {
    // Den okända posten ligger FÖRST. Mätningen läste tidigare `poster[0]`,
    // alltså den okända färgens saldo, och hade kallat raden drivande.
    const { d, lager } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 })],
      lasLagerposter: async () => [
        { id: "inv-ny", revision: "1", productId: "wix-A-1", variantId: "wixvar-ny", quantity: 5 },
        { id: "inv-wix-A-1", revision: "1", productId: "wix-A-1", variantId: "wixvar-A-1", quantity: S50 },
      ],
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([{ id: "ny", antal: 0 }]);
    expect(s.okandaVarianter).toBe(1);
    expect(s.lagerDrift).toBe(0);
    expect(s.lagerDriftRattade).toBe(0);
  });

  it("☠️ `limit` är EXAKT även för rättelserna", async () => {
    const manga = ["P-001", "P-002", "P-003"];
    const { d, lager } = deps({
      fetchFeed: async () => feedMed(...manga.map((s) => rad(s, { qty: 50 }))),
      // Alla tre har drivit: stämpeln S50, fixturens butik 0.
      listAosom: async () => manga.map((s) => mappning(s, { aosomSyncedQty: S50 })),
      listWixPriser: async () => wixPriser(
        Object.fromEntries(manga.map((s) => [`wix-${s}`, BASPRIS])),
      ),
    });
    const s = await runAosomSync(d, { dryRun: false, limit: 2 });

    expect(lager.map((l) => l.id)).toEqual(["wix-P-001", "wix-P-002"]);
    expect(s.lagerDriftRattade).toBe(2);
    expect(s.stoppedBy).toBe("limit");
    expect(s.cursor).toBe("P-002");
  });

  it("☠️ en rättelse som föll stämplas inte — nästa körning försöker igen", async () => {
    const { d, sparade } = burDeps(S50, 0, {
      skrivLager: async (u) => ({
        lyckade: [],
        misslyckade: u.map((x) => ({ id: x.id, fel: "INVALID_REVISION" })),
      }),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.misslyckade).toBe(1);
    expect(s.lagerUppdaterade).toBe(0);
    expect(s.lagerDriftRattade).toBe(0);
    expect(sparade).toEqual([]);
  });

  it("⚠️ en försäljning räknas som drift — flödets saldo skrivs tillbaka", async () => {
    // Wix drar av saldot vid köp: butiken ett under stämpeln, som säger flödets
    // tal. Regeln skiljer inte en försäljning från en nollning, så avdraget
    // skrivs över vid varje körning tills Aosoms flöde visar vår order. Det som
    // skyddar sålda men ännu inte beställda enheter är avdraget för väntande
    // orderrader (`medSaldaAvdragna`, testerna nedan) — här finns inga, alltså
    // skrivs flödets tal. Se CLAUDE.md; testet låser beteendet så att en
    // ändring av det blir ett beslut.
    const { d, lager } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 })],
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, S50 - 1)),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([{ id: "wix-A-1", antal: S50 }]);
    expect(s.lagerDriftRattade).toBe(1);
  });

  it("en sida där en storlek ändrats i flödet och en annan drivit räknas en gång", async () => {
    // 60 cm: flödet 60 → S60 mot stämpeln S50, skrivs ändå. 90 cm: bara drift.
    // Produkten skrevs alltså ändå, men driften lade till en rad — den räknas.
    const { d, lager } = burDeps(S50, 0, {
      fetchFeed: async () => feedMed(rad("A-1", { qty: 60 }), rad("H-9", { qty: 125 })),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([{ id: "60", antal: S60 }, { id: "90", antal: S125 }]);
    expect(s.lagerUppdaterade).toBe(1);
    expect(s.lagerDriftRattade).toBe(1);
    expect(s.lagerDriftProdukter).toEqual(["wix-bur"]);
  });

  it("☠️ en tvetydig rad är ingen drift — den nollas och stämplas aldrig", async () => {
    // Radens tal (169) skiljer sig från butikens S50. Utan grinden hade raden
    // räknats som drivande, trots att den nollas oavsett.
    const tvetydig = { ...hundbur(), aosomSyncedQty: 169 };
    tvetydig.variants = [tvetydig.variants[0], { ...tvetydig.variants[1], wixVariantId: undefined }];
    const { d, lager, sparade } = burDeps(S50, 0, { listAosom: async () => [tvetydig] });
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.tvetydiga).toBe(1);
    expect(s.lagerDrift).toBe(0);
    expect(s.lagerDriftRattade).toBe(0);
    expect(lager).toEqual([{ id: "60", antal: 0 }]);
    expect(sparade).toEqual([]);
  });

  it("☠️ en rättelse från 0 är en återkomst — bevakarna av 90 cm får sitt mejl", async () => {
    const utskick: { id: string; varianter: string[] }[] = [];
    const svar: RestockUtskick = { bevakare: 1, skickade: 1, ejSkickade: 0, sidan: "uppfriskad" };
    const { d } = burDeps(S50, 0, {
      bevakadeProdukter: async () => new Set(["wix-bur"]),
      mejlaBevakare: async (id, opts) => {
        utskick.push({ id, varianter: opts.varianter });
        return svar;
      },
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.aterILager).toBe(1);
    expect(utskick).toEqual([{ id: "wix-bur", varianter: ["wixvar-90"] }]);
  });
});

// ── EN RAD SOM ÄNDRATS UNDER KÖRNINGEN SKRIVS INTE ÖVER (2026-09-30) ───────
// Synken läser alla mappningar när den startar och sparade tillbaka hela raden
// som den såg ut då. En körning tar minuter, och allt som skrevs på raden under
// tiden försvann tyst. Spegeln 4117e161 tappade sin sammanslagning så 03:20
// den 2026-09-30 (B71 i tools/polish-gates/FLAGGADE.md), och nästa
// sammanslagning vägrades. Nu läses raden om strax före stämpeln.

describe("☠️ en rad som ändrats under körningen skrivs inte över", () => {
  /** Stolen: svart (A-1, radens artikel) och grå (G-7). */
  function stol(): ProductMappingRecord {
    const bas = mappning("A-1");
    const landadGra = landadKostnadSek(rad("G-7"), FX.eurToSek);
    return {
      ...bas,
      wixProductId: "wix-stol",
      variants: [
        { ...bas.variants[0], sku: "FP-stol-svart", wixVariantId: "wixvar-svart", choices: { Färg: "Svart" }, aosomSyncedQty: S50 },
        {
          supplierVariantId: "G-7", sku: "FP-stol-gra", wixVariantId: "wixvar-gra", choices: { Färg: "Grå" },
          costUsd: landadGra / FX.usdToSek, landedCostSek: landadGra, grossSek: BASPRIS, aosomSyncedQty: S50,
        },
      ],
    };
  }

  /** Omläsningen svarar med `rad` för varje efterfrågat id, eller med ingenting. */
  const farsk = (rad: ProductMappingRecord | null) => async (ids: string[]) =>
    new Map(rad ? ids.map((id) => [id, rad] as const) : []);

  it("☠️ en sammanslagning under körningen skrivs inte över — stämpeln väntar", async () => {
    const fore = mappning("A-1");
    const efter: ProductMappingRecord = {
      ...fore,
      variants: [
        { ...fore.variants[0], choices: { Färg: "Svart" } },
        {
          supplierVariantId: "G-7", sku: "FP-gra", wixVariantId: "wixvar-gra", choices: { Färg: "Grå" },
          costUsd: fore.variants[0].costUsd, landedCostSek: fore.variants[0].landedCostSek,
          grossSek: BASPRIS, aosomSyncedQty: S13,
        },
      ],
    };
    const { d, lager, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1"), rad("G-7", { qty: 13 })),
      listAosom: async () => [fore],
      lasMappningar: farsk(efter),
    });
    const s = await runAosomSync(d, { dryRun: false });

    // Wix skrevs på det synken såg när körningen läste.
    expect(lager).toEqual([{ id: "wix-A-1", antal: S50 }]);
    expect(s.lagerUppdaterade).toBe(1);
    // Men raden skrivs inte tillbaka med ögonblicksbilden från körningens start.
    expect(sparade).toEqual([]);
    expect(s.stampelHoppade).toBe(1);
    expect(s.misslyckade).toBe(0);
    expect(s.errors.map((e) => e.error)).toEqual([expect.stringMatching(/ändrades under körningen/)]);
  });

  it("☠️ fält som synken inte äger står kvar — poleringens status och SKU", async () => {
    const fore = mappning("A-1", { needsAiPolish: true, draftStatus: "pending_review" });
    const efter: ProductMappingRecord = {
      ...fore,
      needsAiPolish: false,
      draftStatus: "published",
      variants: [{ ...fore.variants[0], sku: "FP-polerad-sku" }],
    };
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1")),
      listAosom: async () => [fore],
      lasMappningar: farsk(efter),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.stampelHoppade).toBe(0);
    expect(sparade).toHaveLength(1);
    expect(sparade[0]).toMatchObject({ needsAiPolish: false, draftStatus: "published", aosomSyncedQty: S50 });
    expect(sparade[0].variants[0].sku).toBe("FP-polerad-sku");
  });

  it("en ommappning under körningen stämplas inte — stämpeln hör till den gamla artikeln", async () => {
    const fore = mappning("A-1");
    const efter: ProductMappingRecord = {
      ...fore,
      supplierProductId: "aosom:Z-9",
      variants: [{ ...fore.variants[0], supplierVariantId: "Z-9" }],
    };
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1")),
      listAosom: async () => [fore],
      lasMappningar: farsk(efter),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(sparade).toEqual([]);
    expect(s.stampelHoppade).toBe(1);
  });

  it("☠️ en rad som raderats under körningen återuppstår inte", async () => {
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1")),
      listAosom: async () => [mappning("A-1")],
      lasMappningar: farsk(null),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(sparade).toEqual([]);
    expect(s.stampelHoppade).toBe(1);
  });

  it("en sammanslagen sida som fått en färg till: de kända stämplas, den nya står kvar", async () => {
    const fore = stol();
    // Den nya färgen ligger FÖRST: en stämpel som matchade på plats i listan
    // hade lagt svarts och gråts tal på fel varianter.
    const efter: ProductMappingRecord = {
      ...fore,
      variants: [
        {
          supplierVariantId: "R-5", sku: "FP-stol-rod", wixVariantId: "wixvar-rod", choices: { Färg: "Röd" },
          costUsd: fore.variants[1].costUsd, landedCostSek: fore.variants[1].landedCostSek,
          grossSek: BASPRIS, aosomSyncedQty: 8,
        },
        ...fore.variants,
      ],
    };
    const { d, lager, sparade } = deps({
      // Svart 50 → S50 (oförändrad), grå 13 → S13 (ska skrivas).
      fetchFeed: async () => feedMed(rad("A-1"), rad("G-7", { qty: 13 })),
      listAosom: async () => [fore],
      lasMappningar: farsk(efter),
      // Den röda fanns inte när synken läste lagret.
      lasLagerposter: async () => [
        { id: "inv-svart", revision: "1", productId: "wix-stol", variantId: "wixvar-svart", quantity: S50 },
        { id: "inv-gra", revision: "1", productId: "wix-stol", variantId: "wixvar-gra", quantity: S50 },
      ],
      lasVariantPriser: async () =>
        new Map([["wix-stol", new Map([["wixvar-svart", BASPRIS], ["wixvar-gra", BASPRIS]])]]),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([{ id: "gra", antal: S13 }]);
    expect(s.stampelHoppade).toBe(0);
    expect(sparade).toHaveLength(1);
    expect(sparade[0].variants.map((v) => [v.wixVariantId, v.aosomSyncedQty])).toEqual([
      ["wixvar-rod", 8],
      ["wixvar-svart", S50],
      ["wixvar-gra", S13],
    ]);
    // Radens tal är summan över den färska radens varianter.
    expect(sparade[0].aosomSyncedQty).toBe(8 + S50 + S13);
  });

  it("torrkörningen läser inte om raden — den stämplar ingenting", async () => {
    let lasningar = 0;
    const { d, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1")),
      listAosom: async () => [mappning("A-1")],
      lasMappningar: async (ids) => {
        lasningar++;
        return farsk(mappning("A-1"))(ids);
      },
    });
    const s = await runAosomSync(d);

    expect(s.lagerUppdaterade).toBe(1);
    expect(lasningar).toBe(0);
    expect(sparade).toEqual([]);
  });

  it("☠️ ett läsfel vid omläsningen stämplar ingen i tuggan — Wix är redan skrivet", async () => {
    // Raderna läses om i ett anrop per tugga. Går det inte vet synken inte
    // hur raderna ser ut nu, och en stämpel på ögonblicksbilden kan skriva
    // över det som hänt under körningen. Varje produkt räknas som misslyckad,
    // och nästa körning ser driften mot butiken och stämplar då.
    const { d, lager, sparade } = deps({
      lasMappningar: async () => {
        throw new Error("Wix svarade inte");
      },
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager.map((l) => l.id).sort()).toEqual(["wix-A-1", "wix-B-2"]);
    expect(s.lagerUppdaterade).toBe(2);
    expect(s.misslyckade).toBe(2);
    expect(s.errors).toEqual([
      { sku: "A-1", wixProductId: "wix-A-1", error: expect.stringMatching(/gick inte att läsa om: Wix svarade inte/) },
      { sku: "B-2", wixProductId: "wix-B-2", error: expect.stringMatching(/gick inte att läsa om: Wix svarade inte/) },
    ]);
    expect(sparade).toEqual([]);
  });

  it("☠️ en rad som inte sparades fäller bara sin produkt — de andra står kvar", async () => {
    // Samma regel som lagret: en rad räknas bara när lagret bekräftat den.
    const sparade: string[] = [];
    const { d } = deps({
      sparaMappningar: async (rader) => {
        sparade.push(...rader.filter((r) => r.wixProductId !== "wix-A-1").map((r) => r.wixProductId));
        return { fel: [{ wixProductId: "wix-A-1", fel: "inte bekräftad av Wix" }] };
      },
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.lagerUppdaterade).toBe(2);
    expect(s.misslyckade).toBe(1);
    expect(s.errors).toEqual([
      { sku: "A-1", wixProductId: "wix-A-1", error: expect.stringMatching(/sparades inte: inte bekräftad av Wix/) },
    ]);
    expect(sparade).toEqual(["wix-B-2"]);
  });

  it("en hoppad stämpel håller inte tillbaka tuggans andra", async () => {
    const a = mappning("A-1");
    const omMappad: ProductMappingRecord = {
      ...a,
      supplierProductId: "aosom:Z-9",
      variants: [{ ...a.variants[0], supplierVariantId: "Z-9" }],
    };
    const { d, sparade } = deps({
      lasMappningar: async () => new Map([["wix-A-1", omMappad], ["wix-B-2", mappning("B-2")]]),
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.stampelHoppade).toBe(1);
    expect(s.misslyckade).toBe(0);
    expect(sparade.map((m) => m.wixProductId)).toEqual(["wix-B-2"]);
  });

  it("☠️ stämplarna läses om och sparas i ETT anrop per tugga, inte ett per produkt", async () => {
    // Uppmätt 2026-10-29 på Wix: två anrop per skriven produkt åt runt 200 av
    // lagerkörningens 240 sekunder. 70 produkter är två tuggor (50 + 20).
    const skus = Array.from({ length: 70 }, (_, i) => `C-${String(i).padStart(2, "0")}`);
    const lasta: number[] = [];
    const sparadeOmgangar: number[] = [];
    const { d } = deps({
      fetchFeed: async () => feedMed(...skus.map((k) => rad(k))),
      listAosom: async () => skus.map((k) => mappning(k)),
      lasMappningar: async (ids) => {
        lasta.push(ids.length);
        return new Map(ids.map((id) => [id, mappning(id.replace(/^wix-/, ""))] as const));
      },
      sparaMappningar: async (rader) => {
        sparadeOmgangar.push(rader.length);
        return { fel: [] };
      },
    });
    const s = await runAosomSync(d, { dryRun: false, skipPrices: true });

    expect(s.lagerUppdaterade).toBe(70);
    expect(lasta).toEqual([50, 20]);
    expect(sparadeOmgangar).toEqual([50, 20]);
    expect(s.misslyckade).toBe(0);
  });
});

describe("aterkomnaLagerrader — slut i butiken före, i lager efter", () => {
  const post = (id: string, quantity?: number) => ({ id, revision: "1", productId: "p", variantId: `v-${id}`, quantity });
  const idn = (x: ReturnType<typeof aterkomnaLagerrader>) => x?.map((r) => r.id) ?? null;

  it("noll före och mer än noll efter", () => {
    expect(idn(aterkomnaLagerrader([post("a", 0)], new Map([["a", 4]])))).toEqual(["a"]);
  });

  it("lager före är ingen återkomst", () => {
    expect(aterkomnaLagerrader([post("a", 2)], new Map([["a", 6]]))).toBeNull();
  });

  it("☠️ en färg som kommer tillbaka räknas, också när en annan färg fanns hela tiden", () => {
    // Formuläret visas när den VALDA färgen är slut. Bevakaren av vitt
    // sängbord väntade medan ekdekor fanns (2026-09-30).
    expect(idn(aterkomnaLagerrader([post("svart", 5), post("gra", 0)], new Map([["gra", 3]])))).toEqual(["gra"]);
  });

  it("bara raderna som kom tillbaka räknas", () => {
    const rader = [post("svart", 0), post("gra", 0), post("rod", 0)];
    expect(idn(aterkomnaLagerrader(rader, new Map([["gra", 3], ["rod", 0]])))).toEqual(["gra"]);
  });

  it("☠️ ett saldo som inte gick att läsa är okänt, aldrig noll", () => {
    expect(aterkomnaLagerrader([post("a", undefined)], new Map([["a", 4]]))).toBeNull();
    expect(aterkomnaLagerrader([post("a", 0), post("b", undefined)], new Map([["a", 4]]))).toBeNull();
  });

  it("utan lagerposter finns inget att avgöra", () => {
    expect(aterkomnaLagerrader([], new Map())).toBeNull();
  });

  it("noll förblir noll", () => {
    expect(aterkomnaLagerrader([post("a", 0)], new Map([["a", 0]]))).toBeNull();
  });
});

describe("butiken får veta när kunden ser ett annat antal (2026-12-25)", () => {
  // Butikens produktsida ligger i cache i ett dygn och töms när produktens
  // ändringsdatum flyttas. En lagerskrivning flyttar det inte: av 271 synliga
  // varor vars lager ändrats samma morgon hade 6 fått ett nytt datum.
  function sidDeps(saldo: Record<string, number>, over: Partial<AosomSyncDeps> = {}) {
    const fornyade: string[][] = [];
    const x = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: LAGER_BUFFERT + 5 }), rad("B-2", { qty: LAGER_BUFFERT + 40 })),
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, saldo[id] ?? 0)),
      fornyaSidor: async (ids) => {
        fornyade.push([...ids]);
        return { sidor: ids.length, fel: null };
      },
      ...over,
    });
    return { ...x, fornyade };
  }

  it("☠️ 'Endast 2 kvar' som blev 5 förnyar sidan, 300 som blev 40 gör det inte", async () => {
    const { d, fornyade } = sidDeps({ "wix-A-1": 2, "wix-B-2": 300 });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.lagerUppdaterade).toBe(2);
    expect(fornyade).toEqual([["wix-A-1"]]);
    expect(s.synligaAndringar).toBe(1);
    expect(s.sidorFornyade).toBe(1);
    expect(s.sidorFel).toBeNull();
  });

  it("inget som syns: butiken ringer vi inte", async () => {
    const { d, fornyade } = sidDeps({ "wix-A-1": 5, "wix-B-2": 300 });
    const s = await runAosomSync(d, { dryRun: false });
    expect(fornyade).toEqual([]);
    expect(s.synligaAndringar).toBe(0);
  });

  it("torrkörningen räknar sidorna men säger inget till butiken", async () => {
    const { d, fornyade } = sidDeps({ "wix-A-1": 2, "wix-B-2": 0 });
    const s = await runAosomSync(d);
    expect(s.synligaAndringar).toBe(2);
    expect(s.sidorFornyade).toBe(0);
    expect(fornyade).toEqual([]);
  });

  it("☠️ en lagerskrivning som föll förnyar ingen sida: butiken har kvar det gamla", async () => {
    const { d, fornyade } = sidDeps({ "wix-A-1": 2, "wix-B-2": 0 }, {
      skrivLager: async (updates) => ({
        lyckade: updates.filter((u) => u.id !== "inv-wix-A-1").map((u) => u.id),
        misslyckade: [{ id: "inv-wix-A-1", fel: "INVALID_REVISION" }],
      }),
    });
    await runAosomSync(d, { dryRun: false });
    expect(fornyade).toEqual([["wix-B-2"]]);
  });

  it("☠️ föll en färg av två förnyas sidan ändå: den andra färgens antal är skrivet", async () => {
    // Nästa körning ser ingen skillnad på den skrivna färgen och hade aldrig sagt till.
    const bas = mappning("A-1");
    const stol: ProductMappingRecord = {
      ...bas,
      wixProductId: "wix-stol",
      variants: [
        { ...bas.variants[0], sku: "FP-stol-svart", wixVariantId: "wixvar-svart", choices: { Färg: "Svart" } },
        { ...bas.variants[0], supplierVariantId: "G-7", sku: "FP-stol-gra", wixVariantId: "wixvar-gra", choices: { Färg: "Grå" } },
      ],
    };
    const { d, fornyade } = sidDeps({}, {
      fetchFeed: async () => feedMed(rad("A-1", { qty: LAGER_BUFFERT + 5 }), rad("G-7", { qty: LAGER_BUFFERT + 4 })),
      listAosom: async () => [stol],
      lasLagerposter: async () => [
        { id: "inv-svart", revision: "1", productId: "wix-stol", variantId: "wixvar-svart", quantity: 2 },
        { id: "inv-gra", revision: "1", productId: "wix-stol", variantId: "wixvar-gra", quantity: 1 },
      ],
      skrivLager: async () => ({ lyckade: ["inv-svart"], misslyckade: [{ id: "inv-gra", fel: "INVALID_REVISION" }] }),
    });
    const s = await runAosomSync(d, { dryRun: false, skipPrices: true });
    expect(s.misslyckade).toBe(1);
    expect(fornyade).toEqual([["wix-stol"]]);
  });

  it("butiken får ETT besked per körning, inte ett per tugga", async () => {
    const skus = Array.from({ length: 70 }, (_, i) => `C-${String(i).padStart(2, "0")}`);
    const { d, fornyade } = sidDeps({}, {
      fetchFeed: async () => feedMed(...skus.map((k) => rad(k))),
      listAosom: async () => skus.map((k) => mappning(k)),
      lasMappningar: async (ids) => new Map(ids.map((id) => [id, mappning(id.replace(/^wix-/, ""))] as const)),
    });
    await runAosomSync(d, { dryRun: false, skipPrices: true });
    expect(fornyade).toHaveLength(1);
    expect(fornyade[0]).toHaveLength(70);
  });

  it("☠️ svarar butiken inte är synken ändå klar, och felet syns", async () => {
    const { d, sparade } = sidDeps({ "wix-A-1": 2, "wix-B-2": 300 }, {
      fornyaSidor: async () => {
        throw new Error("nätet föll");
      },
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.lagerUppdaterade).toBe(2);
    expect(sparade).toHaveLength(2);
    expect(s.misslyckade).toBe(0);
    expect(s.sidorFornyade).toBe(0);
    expect(s.sidorFel).toBe("nätet föll");
  });

  it("utan beroendet (ett prov, en körning för hand) går synken som förut", async () => {
    const { d } = sidDeps({ "wix-A-1": 2, "wix-B-2": 300 }, { fornyaSidor: undefined });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.synligaAndringar).toBe(1);
    expect(s.sidorFornyade).toBe(0);
    expect(s.sidorFel).toBeNull();
  });
});

describe("restock-mejl i Aosom-synken (2026-09-30)", () => {
  function restockDeps(over: Partial<AosomSyncDeps> = {}, bevakade = ["wix-A-1"]) {
    const utskick: { id: string; visaPris: boolean; varianter: string[] }[] = [];
    let lasningar = 0;
    const svar: RestockUtskick = { bevakare: 2, skickade: 2, ejSkickade: 0, sidan: "uppfriskad" };
    const x = deps({
      bevakadeProdukter: async () => {
        lasningar++;
        return new Set(bevakade);
      },
      mejlaBevakare: async (id, opts) => {
        utskick.push({ id, visaPris: opts.visaPris, varianter: opts.varianter });
        return svar;
      },
      ...over,
    });
    return { ...x, utskick, lasningar: () => lasningar };
  }

  it("☠️ en produkt som går från noll till lager i butiken mejlar sina bevakare", async () => {
    // Butiken står på noll (fixturens lagerpost) och feeden har 50 → S50 skrivs.
    const { d, utskick } = restockDeps();
    const s = await runAosomSync(d, { dryRun: false });

    expect(s.aterILager).toBe(2);
    // Fixturens lagerpost bär inget variant-id: då gäller mejlet hela produkten.
    expect(utskick).toEqual([{ id: "wix-A-1", visaPris: true, varianter: [] }]);
    expect(s.restockMejl).toBe(2);
    expect(s.restockEjSkickade).toBe(0);
    expect(s.restockUtskick).toEqual([
      { wixProductId: "wix-A-1", bevakare: 2, skickade: 2, ejSkickade: 0, sidan: "uppfriskad" },
    ]);
  });

  it("en produkt som redan hade lager i butiken är ingen återkomst", async () => {
    const { d, utskick } = restockDeps({
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, 10)),
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.aterILager).toBe(0);
    expect(utskick).toEqual([]);
  });

  it("torrkörningen räknar återkomsterna men mejlar ingen och läser inga bevakare", async () => {
    const { d, utskick, lasningar } = restockDeps();
    const s = await runAosomSync(d);
    expect(s.aterILager).toBe(2);
    expect(utskick).toEqual([]);
    expect(lasningar()).toBe(0);
  });

  it("☠️ en lagerskrivning som föll mejlar ingen — varan finns inte i butiken", async () => {
    const { d, utskick } = restockDeps({
      skrivLager: async (updates) => ({
        lyckade: updates.filter((u) => u.id !== "inv-wix-A-1").map((u) => u.id),
        misslyckade: [{ id: "inv-wix-A-1", fel: "INVALID_REVISION" }],
      }),
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.aterILager).toBe(1);
    expect(utskick).toEqual([]);
  });

  it("bevakningarna läses en gång per körning, och bara när något kommit tillbaka", async () => {
    const tva = restockDeps({}, ["wix-A-1", "wix-B-2"]);
    await runAosomSync(tva.d, { dryRun: false });
    expect(tva.lasningar()).toBe(1);
    expect(tva.utskick.map((u) => u.id)).toEqual(["wix-A-1", "wix-B-2"]);

    const ingen = restockDeps({ lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, 47)) });
    await runAosomSync(ingen.d, { dryRun: false });
    expect(ingen.lasningar()).toBe(0);
  });

  it("☠️ ett pris som skrevs i samma körning visas inte i mejlet", async () => {
    // Wix läsning släpar efter en skrivning. Mejlet får inte säga ett annat
    // pris än sidan.
    const { d, utskick, priser } = restockDeps({
      listWixPriser: async () => wixPriser({ "wix-A-1": BASPRIS + 100 }),
    });
    await runAosomSync(d, { dryRun: false });
    expect(priser.map((p) => p.id)).toEqual(["wix-A-1"]);
    expect(utskick).toEqual([{ id: "wix-A-1", visaPris: false, varianter: [] }]);
  });

  it("☠️ en sammanslagen sida: färgen som kom tillbaka följer med till mejlet", async () => {
    const bas = mappning("A-1");
    const landadGra = landadKostnadSek(rad("G-7"), FX.eurToSek);
    const stol: ProductMappingRecord = {
      ...bas,
      wixProductId: "wix-stol",
      variants: [
        { ...bas.variants[0], sku: "FP-stol-svart", wixVariantId: "wixvar-svart", choices: { Färg: "Svart" }, aosomSyncedQty: 0 },
        {
          supplierVariantId: "G-7", sku: "FP-stol-gra", wixVariantId: "wixvar-gra", choices: { Färg: "Grå" },
          costUsd: landadGra / FX.usdToSek, landedCostSek: landadGra, grossSek: BASPRIS, aosomSyncedQty: 0,
        },
      ],
    };
    const poster = (svart: number, gra: number) => [
      { id: "inv-svart", revision: "1", productId: "wix-stol", variantId: "wixvar-svart", quantity: svart },
      { id: "inv-gra", revision: "1", productId: "wix-stol", variantId: "wixvar-gra", quantity: gra },
    ];
    const kor = (svart: number) =>
      restockDeps(
        {
          // Svart har LAGER_BUFFERT hos Aosom (på bufferten, alltså 0), grå 13 → S13.
          fetchFeed: async () => feedMed(rad("A-1", { qty: LAGER_BUFFERT }), rad("G-7", { qty: 13 })),
          listAosom: async () => [{ ...stol, variants: stol.variants.map((v, i) => (i === 0 ? { ...v, aosomSyncedQty: svart } : v)) }],
          lasLagerposter: async () => poster(svart, 0),
          lasVariantPriser: async () =>
            new Map([["wix-stol", new Map([["wixvar-svart", BASPRIS], ["wixvar-gra", BASPRIS]])]]),
        },
        ["wix-stol"],
      );

    // Båda färgerna var slut, grå kom tillbaka.
    const bada = kor(0);
    const s1 = await runAosomSync(bada.d, { dryRun: false });
    expect(s1.aterILager).toBe(1);
    expect(bada.utskick).toEqual([{ id: "wix-stol", visaPris: true, varianter: ["wixvar-gra"] }]);

    // Svart stod på 5 hela tiden. Bevakaren väntade på grå, och får sitt mejl.
    const enFanns = kor(5);
    const s2 = await runAosomSync(enFanns.d, { dryRun: false });
    expect(s2.aterILager).toBe(1);
    expect(enFanns.utskick).toEqual([{ id: "wix-stol", visaPris: true, varianter: ["wixvar-gra"] }]);
  });

  it("en färg som tar slut är ingen återkomst", async () => {
    const { d, utskick } = restockDeps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 1 }), rad("B-2", { qty: 1 })),
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, 12)),
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.aterILager).toBe(0);
    expect(utskick).toEqual([]);
  });

  it("☠️ bevakningar som inte går att läsa fäller inte synken, men syns", async () => {
    const { d, lager } = restockDeps({
      bevakadeProdukter: async () => {
        throw new Error("Wix Data svarade 500");
      },
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(lager).toHaveLength(2);
    expect(s.misslyckade).toBe(0);
    expect(s.restockMejl).toBe(0);
    expect(s.restockFel).toMatch(/500/);
  });

  it("ett utskick som kastar fäller inte synken, och felet syns", async () => {
    const { d } = restockDeps({
      mejlaBevakare: async () => {
        throw new Error("Wix Data svarade 503");
      },
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.misslyckade).toBe(0);
    expect(s.restockFel).toMatch(/wix-A-1: .*503/);
  });

  it("bevakare som inte fick sitt mejl räknas", async () => {
    const { d } = restockDeps({
      mejlaBevakare: async () => ({ bevakare: 3, skickade: 0, ejSkickade: 3, stopp: "dold" }),
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.restockEjSkickade).toBe(3);
    expect(s.restockUtskick[0]).toMatchObject({ wixProductId: "wix-A-1", stopp: "dold" });
  });

  it("utan utskicksdeps mejlas ingen — som förut", async () => {
    const { d } = deps();
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.aterILager).toBe(2);
    expect(s.restockMejl).toBe(0);
    expect(s.restockFel).toBeNull();
  });
});

// ── SÅLT MEN INTE I FLÖDET DRAS AV (2026-10-01) ──────────────────────────────
// Leonard: "visa en mindre än Aosom, inte 3". Med 3 i buffert var det bufferten
// som hindrade att synken lade tillbaka ett sålt exemplar innan Aosoms flöde
// visat vår beställning (lagerdriften ovan skriver flödets tal efter en
// försäljning). Med 1 gör avdraget det jobbet: väntande orderrader, och
// beställda i `NYSS_BESTALLD_MS` efter att de markerats.
// Golvlampan 65ca6f6d: 4 hos Aosom, en såld men obeställd.

describe("☠️ sålt men inte i Aosoms flöde dras av", () => {
  /** En väntande orderrad. Nollan som variant-id, som på en produkt utan optioner. */
  const order = (wixProductId: string, antal = 1, over: Partial<SaldOrderrad> = {}): SaldOrderrad => ({
    wixCatalogItemId: wixProductId,
    wixVariantId: "00000000-0000-0000-0000-000000000000",
    variantChoices: {},
    quantity: antal,
    status: "pending",
    ...over,
  });
  const plan = (m: ProductMappingRecord, qty = 50) =>
    planeraProdukt(
      m,
      "A-1",
      aosomTillRad(rad("A-1", { qty }), FX.eurToSek, "2026-10-01T06:00:00Z"),
      { priceSek: BASPRIS, variantCount: 1 },
      { fx: FX, rules: REGLER },
      {},
    );
  const T0 = Date.parse("2026-10-01T06:00:00Z");
  const timmarFore = (h: number) => new Date(T0 - h * 60 * 60 * 1000).toISOString();

  describe("vantarPaFlodet", () => {
    it("en väntande orderrad dras alltid av", () => {
      expect(vantarPaFlodet({ status: "pending" }, T0)).toBe(true);
    });

    it("en beställd rad dras av tills fönstret gått ut", () => {
      expect(vantarPaFlodet({ status: "ordered", orderedAt: timmarFore(0) }, T0)).toBe(true);
      expect(vantarPaFlodet({ status: "ordered", orderedAt: timmarFore(11.9) }, T0)).toBe(true);
      expect(vantarPaFlodet({ status: "ordered", orderedAt: new Date(T0 - NYSS_BESTALLD_MS).toISOString() }, T0)).toBe(false);
      expect(vantarPaFlodet({ status: "ordered", orderedAt: timmarFore(13) }, T0)).toBe(false);
    });

    it("☠️ en beställd rad utan tid dras inte av — den är från före fältet, eller AliExpress", () => {
      expect(vantarPaFlodet({ status: "ordered" }, T0)).toBe(false);
      expect(vantarPaFlodet({ status: "ordered", orderedAt: "inte ett datum" }, T0)).toBe(false);
    });

    it("skickade, avbrutna och AliExpress-betalningar dras aldrig av", () => {
      for (const status of ["shipped", "cancelled", "pending_payment"] as const) {
        expect(vantarPaFlodet({ status, orderedAt: timmarFore(1) }, T0)).toBe(false);
      }
    });
  });

  it("en vanlig rad: flödets saldo minus bufferten minus det sålda", () => {
    const p = medSaldaAvdragna(plan(mappning("A-1", { aosomSyncedQty: S50 })), [order("wix-A-1", 2)]);
    expect(p.onskatSaldo).toBe(S50 - 2);
    expect(p.nyttSaldo).toBe(S50 - 2);
    expect(p.saldaAvdragna).toBe(2);
  });

  it("aldrig under noll", () => {
    const p = medSaldaAvdragna(plan(mappning("A-1"), 4), [order("wix-A-1", 7)]);
    expect(p.onskatSaldo).toBe(0);
  });

  it("KONTROLL: utan orderrader är planen orörd", () => {
    const fore = plan(mappning("A-1", { aosomSyncedQty: S50 }));
    const efter = medSaldaAvdragna(fore, []);
    expect(efter).toBe(fore);
    expect(efter.nyttSaldo).toBeNull();
  });

  it("en orderrad med noll eller negativt antal dras inte av", () => {
    const fore = plan(mappning("A-1", { aosomSyncedQty: S50 }));
    expect(medSaldaAvdragna(fore, [order("wix-A-1", 0), order("wix-A-1", -3)])).toBe(fore);
  });

  it("☠️ golvlampan: 4 hos Aosom och en såld → 2 skrivs, inte 3", async () => {
    // Stämpeln 1 och butiken 1: läget efter lagerkörningen 22:44 UTC, med den
    // gamla bufferten.
    const { d, lager, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 4 })),
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: 1 })],
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, 1)),
      lasSaldaOrderrader: async () => [order("wix-A-1")],
    });
    const s = await runAosomSync(d, { dryRun: false });

    expect(lager).toEqual([{ id: "wix-A-1", antal: synligtSaldo(4) - 1 }]);
    expect(sparade[0].aosomSyncedQty).toBe(synligtSaldo(4) - 1);
    expect(s.saldaAvdragna).toBe(1);
    expect(s.saldaAvdragnaProdukter).toEqual(["wix-A-1"]);
  });

  it("KONTROLL: samma lampa utan väntande order får flödets tal minus bufferten", async () => {
    const { d, lager } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 4 })),
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: 1 })],
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, 1)),
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(lager).toEqual([{ id: "wix-A-1", antal: synligtSaldo(4) }]);
    expect(s.saldaAvdragna).toBe(0);
  });

  it("☠️ en försäljning läggs INTE tillbaka när ordern väntar — till skillnad från lagerdriften ensam", async () => {
    // Butiken ett under stämpeln efter köpet. Utan avdraget hade driften skrivit
    // flödets tal och sålt samma exemplar igen (se testet ovan om försäljning).
    const { d, lager, sparade } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 })],
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, S50 - 1)),
      lasSaldaOrderrader: async () => [order("wix-A-1")],
    });
    const s = await runAosomSync(d, { dryRun: false });

    // Samma tal som butiken redan har: skrivet och stämplat, aldrig S50.
    expect(lager).toEqual([{ id: "wix-A-1", antal: S50 - 1 }]);
    expect(sparade[0].aosomSyncedQty).toBe(S50 - 1);
    expect(s.lagerDriftRattade).toBe(0);
  });

  it("☠️ en försäljning MITT I körningen läggs inte tillbaka — raderna läses efter lagret", async () => {
    // Köpet landar efter att körningen startat men innan tuggans lager läses:
    // Wix har redan dragit av, och orderraden finns. Lästes raderna en gång vid
    // start hade avdraget saknats och driften skrivit S50 — samma exemplar till
    // salu igen.
    const rader: SaldOrderrad[] = [];
    const { d, lager } = deps({
      fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 })],
      lasLagerposter: async (ids) => {
        rader.push(order("wix-A-1"));
        return ids.map((id) => lagerpost(id, S50 - 1));
      },
      lasSaldaOrderrader: async () => [...rader],
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(lager).toEqual([{ id: "wix-A-1", antal: S50 - 1 }]);
    expect(s.lagerDriftRattade).toBe(0);
  });

  it("☠️ en nyss beställd order dras av tills flödet hunnit visa den, sedan inte", async () => {
    const korning = (orderedAt: string) =>
      deps({
        now: () => T0,
        fetchFeed: async () => feedMed(rad("A-1", { qty: 50 })),
        listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 - 2 })],
        lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, S50 - 2)),
        lasSaldaOrderrader: async () => [order("wix-A-1", 2, { status: "ordered", orderedAt })],
      });

    // Två timmar sedan: flödet visar kanske inte ordern än. Oförändrat.
    const nyss = korning(timmarFore(2));
    const s1 = await runAosomSync(nyss.d, { dryRun: false });
    expect(nyss.lager).toEqual([]);
    expect(s1.saldaAvdragna).toBe(2);

    // Tretton timmar sedan: flödet har exporterats minst en gång efter ordern.
    const sen = korning(timmarFore(13));
    const s2 = await runAosomSync(sen.d, { dryRun: false });
    expect(sen.lager).toEqual([{ id: "wix-A-1", antal: S50 }]);
    expect(s2.saldaAvdragna).toBe(0);
  });

  it("en skickad eller avbruten orderrad dras inte av", async () => {
    const { d, lager } = deps({
      now: () => T0,
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 })],
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, S50)),
      lasSaldaOrderrader: async () => [
        order("wix-A-1", 1, { status: "shipped", orderedAt: timmarFore(1) }),
        order("wix-A-1", 1, { status: "cancelled" }),
      ],
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(lager).toEqual([]);
    expect(s.saldaAvdragna).toBe(0);
  });

  it("en orderrad på en annan produkt rör inte den här", async () => {
    const { d, lager } = deps({
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 }), mappning("B-2", { aosomSyncedQty: S50 })],
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, S50)),
      lasSaldaOrderrader: async () => [order("wix-B-2", 2), order("wix-okand", 5), { ...order(""), wixCatalogItemId: undefined }],
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(lager).toEqual([{ id: "wix-B-2", antal: S50 - 2 }]);
    expect(s.saldaAvdragna).toBe(2);
    expect(s.saldaAvdragnaProdukter).toEqual(["wix-B-2"]);
  });

  it("torrkörningen räknar avdraget men skriver ingenting", async () => {
    const { d, lager, sparade } = deps({
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 })],
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, S50)),
      lasSaldaOrderrader: async () => [order("wix-A-1", 2)],
    });
    const s = await runAosomSync(d);
    expect([lager, sparade]).toEqual([[], []]);
    expect(s.lagerUppdaterade).toBe(1);
    expect(s.saldaAvdragna).toBe(2);
  });

  it("☠️ går orderraderna inte att läsa skrivs inget lager — och det syns", async () => {
    // Utan avdraget hade varje såld enhet lagts tillbaka. Samma svar som när
    // lagret inte går att läsa: tuggans lager står kvar, och varje produkt som
    // ville skrivas räknas som misslyckad.
    const { d, lager } = deps({
      listAosom: async () => [mappning("A-1", { aosomSyncedQty: S50 }), mappning("B-2")],
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, S50)),
      lasSaldaOrderrader: async () => {
        throw new Error("Postgres svarade inte");
      },
    });
    const s = await runAosomSync(d, { dryRun: false });
    expect(lager).toEqual([]);
    expect(s.misslyckade).toBe(1);
    expect(s.errors.map((e) => [e.wixProductId, e.error])).toEqual([
      ["wix-B-2", "de sålda orderraderna gick inte att läsa: Postgres svarade inte"],
    ]);
  });

  describe("en sammanslagen sida: varje orderrad dras från sin egen färg", () => {
    /** Svart (A-1, radens artikel) och grå (G-7). Båda i fas med flödet. */
    function stol(): ProductMappingRecord {
      const bas = mappning("A-1");
      const landadGra = landadKostnadSek(rad("G-7"), FX.eurToSek);
      return {
        ...bas,
        wixProductId: "wix-stol",
        variants: [
          { ...bas.variants[0], sku: "FP-stol-svart", wixVariantId: "wixvar-svart", choices: { Färg: "Svart" }, aosomSyncedQty: S50 },
          {
            supplierVariantId: "G-7", sku: "FP-stol-gra", wixVariantId: "wixvar-gra", choices: { Färg: "Grå" },
            costUsd: landadGra / FX.usdToSek, landedCostSek: landadGra, grossSek: BASPRIS, aosomSyncedQty: S13,
          },
        ],
      };
    }
    const stolDeps = (rader: SaldOrderrad[], butik = { svart: S50, gra: S13 }) =>
      deps({
        fetchFeed: async () => feedMed(rad("A-1"), rad("G-7", { qty: 13 })),
        listAosom: async () => [stol()],
        lasLagerposter: async () => [
          { id: "inv-svart", revision: "1", productId: "wix-stol", variantId: "wixvar-svart", quantity: butik.svart },
          { id: "inv-gra", revision: "1", productId: "wix-stol", variantId: "wixvar-gra", quantity: butik.gra },
        ],
        lasVariantPriser: async () =>
          new Map([["wix-stol", new Map([["wixvar-svart", BASPRIS], ["wixvar-gra", BASPRIS]])]]),
        lasSaldaOrderrader: async () => rader,
      });

    it("på variant-id:t", async () => {
      const { d, lager } = stolDeps([order("wix-stol", 2, { wixVariantId: "wixvar-gra" })]);
      await runAosomSync(d, { dryRun: false });
      expect(lager).toEqual([{ id: "gra", antal: S13 - 2 }]);
    });

    it("en order från före sammanslagningen (nollan) matchas på SKU:n", async () => {
      const { d, lager } = stolDeps([order("wix-stol", 1, { sku: "FP-stol-svart" })]);
      await runAosomSync(d, { dryRun: false });
      expect(lager).toEqual([{ id: "svart", antal: S50 - 1 }]);
    });

    it("☠️ en orderrad som inte går att knyta till en färg dras från ALLA färger", async () => {
      const { d, lager, sparade } = stolDeps([order("wix-stol", 1)]);
      const s = await runAosomSync(d, { dryRun: false });
      expect(lager).toEqual([{ id: "svart", antal: S50 - 1 }, { id: "gra", antal: S13 - 1 }]);
      expect(sparade[0].variants.map((v) => v.aosomSyncedQty)).toEqual([S50 - 1, S13 - 1]);
      expect(s.saldaAvdragna).toBe(1);
    });

    it("☠️ försäljningen av en färg läggs inte tillbaka av driften", async () => {
      // Grått såldes: butiken ett under stämpeln på den färgen. Driften hade
      // skrivit flödets tal för grått; avdraget håller den på butikens tal, och
      // svart rörs inte.
      const { d, lager, sparade } = stolDeps(
        [order("wix-stol", 1, { wixVariantId: "wixvar-gra" })],
        { svart: S50, gra: S13 - 1 },
      );
      const s = await runAosomSync(d, { dryRun: false });
      expect(lager).toEqual([{ id: "gra", antal: S13 - 1 }]);
      expect(sparade[0].variants.map((v) => v.aosomSyncedQty)).toEqual([S50, S13 - 1]);
      expect(s.lagerDriftRattade).toBe(0);
    });
  });
});

// ── STEG 3: EN INGÅNG SOM INTE ÄR BYGGD FÖR AOSOM (2026-10-21) ─────────────
// Synken tar emot leverantörens besked i ett gemensamt format
// (lib/sync/leverantorsrad.ts) och slår upp vad en saknad rad betyder på
// MAPPNINGENS leverantör. För Aosom är allt som förut — det visar resten av
// filen, som går oförändrad. Det här låser det nya: ett okänt besked rör
// ingenting, och en rad från fel leverantör är ett okänt besked.
//
// ☠️ Påhittade artikelnummer (TEST-0001). Inga riktiga nummer i ett publikt repo.

describe("aosomTillRad — Aosoms feedrad i det gemensamma formatet", () => {
  const LAST = "2026-10-21T06:00:00Z";

  it("i lager: saldot rakt av och husets landade kostnad", () => {
    expect(aosomTillRad(rad("A-1", { qty: 5 }), FX.eurToSek, LAST)).toEqual({
      leverantor: "aosom",
      artikel: "A-1",
      status: "i_lager",
      saldo: 5,
      landadKostnadSek: landadKostnadSek(rad("A-1"), FX.eurToSek),
      lastAt: LAST,
    });
  });

  it("slut när Aosom har 0", () => {
    expect(aosomTillRad(rad("A-1", { qty: 0 }), FX.eurToSek, LAST).status).toBe("slut");
  });

  it("☠️ ej levererbar när frakten till Sverige är sentinelen eller saknas — inte slut", () => {
    expect(aosomTillRad(rad("A-1", { seFreightEur: 999.9 }), FX.eurToSek, LAST).status).toBe("ej_levererbar");
    expect(aosomTillRad(rad("A-1", { seFreightEur: null }), FX.eurToSek, LAST).status).toBe("ej_levererbar");
  });
});

describe("☠️ steg 3: planeraProdukt slår upp profilen på mappningens leverantör", () => {
  const T = Date.parse("2026-10-21T06:00:00Z");
  const LAST = new Date(T).toISOString();
  const planDeps = { fx: FX, rules: REGLER, now: () => T };
  const facit = { priceSek: BASPRIS, variantCount: 1 };
  const LANDAD = landadKostnadSek(rad("bas"), FX.eurToSek);

  const aosomRad = (sku: string, over: Partial<AosomRow> = {}) => aosomTillRad(rad(sku, over), FX.eurToSek, LAST);
  const vevorRad = (over: Partial<Leverantorsrad> = {}): Leverantorsrad => ({
    leverantor: "vevor",
    artikel: "TEST-0001",
    status: "i_lager",
    saldo: 50,
    landadKostnadSek: LANDAD,
    lastAt: LAST,
    ...over,
  });
  const vevorMappning = (over: Partial<ProductMappingRecord> = {}) =>
    mappning("TEST-0001", { supplier: "vevor", supplierProductId: "vevor:TEST-0001", ...over });

  it("☠️ en saknad VEVOR-avläsning är okänd: inget saldo, inget pris, ingen stämpel", () => {
    const p = planeraProdukt(vevorMappning({ aosomSyncedQty: 7 }), "TEST-0001", undefined, facit, planDeps, {});
    expect(p.okand).toBe(true);
    expect(p.nyttSaldo).toBeNull();
    expect(p.nyttPris).toBeNull();
    expect(p.urFeeden).toBe(false);
  });

  it("☠️ KONTROLL: en saknad AOSOM-rad nollas som förut — det är Aosoms besked", () => {
    const p = planeraProdukt(mappning("A-1", { aosomSyncedQty: 7 }), "A-1", undefined, facit, planDeps, {});
    expect(p.okand).toBeUndefined();
    expect(p.urFeeden).toBe(true);
    expect(p.nyttSaldo).toBe(0);
  });

  it("☠️ ett uttryckligt okänt besked rör ingenting, inte heller på en Aosom-rad", () => {
    const p = planeraProdukt(
      mappning("A-1", { aosomSyncedQty: 7 }),
      "A-1",
      { ...aosomRad("A-1"), status: "okand" },
      facit,
      planDeps,
      {},
    );
    expect(p.okand).toBe(true);
    expect(p.nyttSaldo).toBeNull();
  });

  it("☠️ en rad från en annan leverantör än mappningens är okänd — åt båda hållen", () => {
    expect(planeraProdukt(vevorMappning(), "TEST-0001", aosomRad("TEST-0001"), facit, planDeps, {}).okand).toBe(true);
    expect(planeraProdukt(mappning("A-1"), "A-1", vevorRad({ artikel: "A-1" }), facit, planDeps, {}).okand).toBe(true);
  });

  it("en rad utan profil (AliExpress, okänd leverantör) rörs inte", () => {
    const ae = mappning("A-1", { supplier: "aliexpress" });
    const okand = mappning("A-1", { supplier: "temu" as never });
    for (const m of [ae, okand]) {
      expect(planeraProdukt(m, "A-1", aosomRad("A-1"), facit, planDeps, {}).okand).toBe(true);
    }
  });

  it("en VEVOR-rad i lager planeras med VEVOR:s buffert, som är 0 (Leonard 2026-10-28)", () => {
    const p = planeraProdukt(vevorMappning(), "TEST-0001", vevorRad({ saldo: 50 }), facit, planDeps, {});
    expect(p.okand).toBeUndefined();
    expect(p.nyttSaldo).toBe(50);
  });

  it("☠️ konkurrentregeln följer profilen: VEVOR får husets pris trots grupp och färskt konkurrentpris", () => {
    // Leonard 2026-10-21: konkurrentregeln gäller inte VEVOR-varor. Samma
    // landade kostnad, samma grupp, samma konkurrentpris — bara leverantören
    // skiljer.
    const over = { prisgrupp: "A" as const, konkurrent: { pris: 1200, hamtad: LAST } };

    const aosom = planeraProdukt(mappning("A-1", over), "A-1", aosomRad("A-1"), facit, planDeps, {});
    // BASPRIS är 999; 2 % under 1 200 är 1 176 → charm9 nedåt → 1 169.
    expect(aosom.konkurrent?.typ).toBe("mal");
    expect(aosom.nyttPris).toBe(1169);

    const vevor = planeraProdukt(vevorMappning(over), "TEST-0001", vevorRad(), facit, planDeps, {});
    expect(vevor.konkurrent).toEqual({ typ: "regel", pris: BASPRIS });
    expect(vevor.nyttPris).toBeNull();
  });
});

describe("☠️ steg 3: en färgsammanslagen sida med ett okänt besked rörs inte", () => {
  const LAST = "2026-10-21T06:00:00Z";

  /** Svart (A-1, radens artikel) och grå (G-7). */
  function stol(): ProductMappingRecord {
    const bas = mappning("A-1");
    return {
      ...bas,
      wixProductId: "wix-stol",
      variants: [
        { ...bas.variants[0], sku: "FP-stol-svart", wixVariantId: "wixvar-svart", choices: { Färg: "Svart" } },
        {
          ...bas.variants[0],
          supplierVariantId: "G-7",
          sku: "FP-stol-gra",
          wixVariantId: "wixvar-gra",
          choices: { Färg: "Grå" },
        },
      ],
    };
  }
  const radFor = (sku: string, over: Partial<Leverantorsrad> = {}): Leverantorsrad => ({
    ...aosomTillRad(rad(sku), FX.eurToSek, LAST),
    ...over,
  });
  const planera = (perSku: Map<string, Leverantorsrad>) => {
    const m = stol();
    const bild = aosomArtikelbild(m);
    if (bild.typ !== "flera") throw new Error("fixturen ska vara en sammanslagen sida");
    const variantPriser = new Map([["wixvar-svart", BASPRIS], ["wixvar-gra", BASPRIS]]);
    return planeraFlerartikel(m, bild, perSku, variantPriser, { fx: FX, rules: REGLER }, {});
  };

  it("KONTROLL: båda färgerna kända → sidan planeras per variant", () => {
    const p = planera(new Map([["A-1", radFor("A-1")], ["G-7", radFor("G-7")]]));
    expect(p.okand).toBeUndefined();
    expect(p.varianter).toHaveLength(2);
  });

  it("☠️ en färgs besked okänt → ingen del av sidan rörs", () => {
    // Sidans saldo är summan av färgernas, och en summa med en okänd term är okänd.
    const p = planera(new Map([["A-1", radFor("A-1")], ["G-7", radFor("G-7", { status: "okand" })]]));
    expect(p.okand).toBe(true);
    expect(p.nyttSaldo).toBeNull();
    expect(p.varianter).toBeUndefined();
  });

  it("☠️ en färgs rad från en annan leverantör → ingen del av sidan rörs", () => {
    const p = planera(new Map([["A-1", radFor("A-1")], ["G-7", radFor("G-7", { leverantor: "vevor" })]]));
    expect(p.okand).toBe(true);
  });
});

describe("☠️ steg 3: körningen rör inte en rad vars fält och id är oense", () => {
  // Urvalet tar raderna på prefixet `aosom:` (`listAosom`), men leverantören
  // avgörs av `supplier`-fältet när det finns. Säger fältet något annat vet vi
  // inte vems lager som gäller. Före steg 3 hade synken skrivit Aosoms saldo
  // och pris på en sida som mappningen säger är VEVOR.
  //
  // ☠️ Butiken står på 3 och stämpeln på 9. En okänd plan bär `onskatSaldo:
  // 0`, så en plan som sluppit förbi sorteringen hade fått rättelsen mot
  // butiken (`motButikensSaldo`) att skriva 0 — okänt hade blivit 0.
  const scenario = (supplier: ProductMappingRecord["supplier"]) =>
    deps({
      fetchFeed: async () => feedMed(rad("A-1", { wholesaleEur: 60 }), rad("B-2", { qty: 9, wholesaleEur: 60 })),
      listAosom: async () => [mappning("A-1"), mappning("B-2", { supplier, aosomSyncedQty: 9 })],
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, 3)),
    });

  it("☠️ fältet säger en annan leverantör: varken saldo, pris eller stämpel — och raden räknas med Wix-id", async () => {
    for (const supplier of ["vevor", "aliexpress", "temu"] as ProductMappingRecord["supplier"][]) {
      const { d, lager, priser, sparade } = scenario(supplier);
      const s = await runAosomSync(d, { dryRun: false });

      expect(s.okantBesked).toBe(1);
      expect(s.okantBeskedProdukter).toEqual(["wix-B-2"]);
      expect(s.granskade).toBe(2);
      expect(lager.map((x) => x.id)).toEqual(["wix-A-1"]);
      expect(priser.map((p) => p.id)).toEqual(["wix-A-1"]);
      expect(sparade.map((m) => m.wixProductId)).toEqual(["wix-A-1"]);
    }
  });

  it("☠️ KONTROLL: samma rad UTAN fält är en Aosom-rad på prefixet och synkas som förut", async () => {
    // Äldre Aosom-rader kan sakna fältet. Klassningen faller då tillbaka på
    // prefixet, och de får inte sluta synkas.
    for (const supplier of [undefined, "aosom"] as ProductMappingRecord["supplier"][]) {
      const { d, lager, priser, sparade } = scenario(supplier);
      const s = await runAosomSync(d, { dryRun: false });

      expect(s.okantBesked).toBe(0);
      expect(s.okantBeskedProdukter).toEqual([]);
      expect(lager.map((x) => x.id).sort()).toEqual(["wix-A-1", "wix-B-2"]);
      expect(priser.map((p) => p.id).sort()).toEqual(["wix-A-1", "wix-B-2"]);
      expect(sparade.map((m) => m.wixProductId).sort()).toEqual(["wix-A-1", "wix-B-2"]);
    }
  });

  it("torrkörningen räknar samma rad utan att skriva", async () => {
    const { d, lager, priser, sparade } = scenario("vevor");
    const s = await runAosomSync(d);
    expect(s.dryRun).toBe(true);
    expect(s.okantBesked).toBe(1);
    expect(lager).toHaveLength(0);
    expect(priser).toHaveLength(0);
    expect(sparade).toHaveLength(0);
  });

  it("☠️ en tvetydig sida vars fält säger VEVOR nollas INTE — den rörs inte alls", async () => {
    // En tvetydig Aosom-sida nollas (`planeraTvetydig`), för varianterna läses
    // som Aosom-artiklar. På en sida som mappningen säger är VEVOR finns ingen
    // grund för den läsningen.
    const tvetydig = (supplier: ProductMappingRecord["supplier"]): ProductMappingRecord => {
      const bas = mappning("A-1", { supplier });
      return {
        ...bas,
        wixProductId: "wix-stol",
        variants: [
          { ...bas.variants[0], wixVariantId: "wixvar-svart" },
          { ...bas.variants[0], supplierVariantId: "G-7", wixVariantId: undefined },
        ],
      };
    };
    const poster = async () => [
      { id: "inv-svart", revision: "1", productId: "wix-stol", variantId: "wixvar-svart", quantity: 5 },
      { id: "inv-gra", revision: "1", productId: "wix-stol", variantId: "wixvar-gra", quantity: 5 },
    ];

    const vevor = deps({ listAosom: async () => [tvetydig("vevor")], lasLagerposter: poster });
    const sv = await runAosomSync(vevor.d, { dryRun: false });
    expect(sv.okantBesked).toBe(1);
    expect(sv.tvetydiga).toBe(0);
    expect(vevor.lager).toEqual([]);

    // KONTROLL: samma sida som Aosom-rad nollas som förut.
    const aosom = deps({ listAosom: async () => [tvetydig("aosom")], lasLagerposter: poster });
    const sa = await runAosomSync(aosom.d, { dryRun: false });
    expect(sa.okantBesked).toBe(0);
    expect(sa.tvetydiga).toBe(1);
    expect(aosom.lager).toEqual([{ id: "svart", antal: 0 }, { id: "gra", antal: 0 }]);
  });

  it("Aosom ger aldrig ett okänt besked: en rad som saknas i feeden nollas och räknas som förut", async () => {
    const { d, lager } = deps({ fetchFeed: async () => feedMed(rad("A-1")) });
    const s = await runAosomSync(d, { dryRun: false });
    expect(s.okantBesked).toBe(0);
    expect(s.urFeeden).toBe(1);
    expect(lager).toContainEqual({ id: "wix-B-2", antal: 0 });
  });
});

// ---------------------------------------------------------------------------
// En priskörning om dagen (2026-11-11)
// ---------------------------------------------------------------------------
//
// ☠️ Vad som byggde testerna. Aosom flyttade nästan alla priser två gånger på en
// vecka (3–9 november). Priskörningen läste hela butikens prislista före loopen
// (en körning på EN produkt tog 115 sekunder) och skrev sedan ett pris i taget,
// så den hann 50–100 produkter av 5 051. En torrkörning 2026-11-11 visade 5 020
// priser som låg fel, och en skarp körning samma dag dog på Vercels tidsgräns
// mitt i en tugga.
describe("☠️ en priskörning om dagen: per tugga, flera åt gången, ett helt varv (2026-11-11)", () => {
  const DYRARE = { wholesaleEur: 60 };
  const NYTT = computePriceWithRules(
    landadKostnadSek(rad("x", DYRARE), FX.eurToSek) / FX.usdToSek,
    REGLER,
    null,
  ).grossSek;
  const skus = (n: number) => Array.from({ length: n }, (_, i) => `P-${String(i + 1).padStart(3, "0")}`);

  /** Butikens svar på en fråga om utpekade produkter. `null` = produkten saknas i svaret. */
  function butiken(over: Record<string, number | null> = {}) {
    const fragor: string[][] = [];
    const las = async (ids: string[]) => {
      fragor.push([...ids]);
      const m = new Map<string, WixProduktPris>();
      for (const id of ids) {
        if (over[id] === null) continue;
        m.set(id, { priceSek: over[id] ?? BASPRIS, variantCount: 1 });
      }
      return m;
    };
    return { las, fragor };
  }

  /** `n` produkter vars regelpris är NYTT medan butiken står på BASPRIS. Saldot stämmer redan. */
  function katalog(n: number, over: Partial<AosomSyncDeps> = {}) {
    const alla = skus(n);
    const b = butiken();
    const x = deps({
      fetchFeed: async () => feedMed(...alla.map((sku) => rad(sku, DYRARE))),
      listAosom: async () => alla.map((sku) => mappning(sku, { aosomSyncedQty: S50 })),
      lasLagerposter: async (ids) => ids.map((id) => lagerpost(id, S50)),
      listWixPriser: async () => {
        throw new Error("hela butikens prislista ska aldrig läsas");
      },
      lasWixPriserFor: b.las,
      ...over,
    });
    return { ...x, fragor: b.fragor };
  }

  it("förutsättningen: det nya priset skiljer sig och är inget stort hopp", () => {
    expect(NYTT).not.toBe(BASPRIS);
    expect(Math.abs((NYTT - BASPRIS) / BASPRIS) * 100).toBeLessThan(STORT_PRISHOPP_PCT);
  });

  describe("priserna läses per tugga", () => {
    it("☠️ hela butikens prislista läses aldrig: bara tuggans produkter", async () => {
      const { d, priser, fragor } = katalog(3);
      const s = await runAosomSync(d, { dryRun: false });

      expect(fragor).toEqual([["wix-P-001", "wix-P-002", "wix-P-003"]]);
      expect(s.prislistaFel).toBeNull();
      expect(s.prisUppdaterade).toBe(3);
      expect(priser.map((x) => x.pris)).toEqual([NYTT, NYTT, NYTT]);
    });

    it("en fråga per tugga, inte en per produkt", async () => {
      const { d, fragor } = katalog(120);
      await runAosomSync(d, { dryRun: true });
      expect(fragor.map((f) => f.length)).toEqual([50, 50, 20]);
    });

    it("☠️ inget svar alls är ett LÄSFEL: inget pris skrivs och körningen ser inte frisk ut", async () => {
      const { d, priser } = katalog(3, { lasWixPriserFor: async () => new Map() });
      const s = await runAosomSync(d, { dryRun: false });

      expect(priser).toEqual([]);
      expect(s.prisUppdaterade).toBe(0);
      expect(s.utanWixPris).toBe(3);
      expect(s.prislistaFel).toMatch(/priser gick inte att läsa/);
    });

    it("☠️ kastar läsningen skrivs inget pris, men lagret synkas", async () => {
      const alla = skus(2);
      const { d, priser, lager } = katalog(2, {
        lasWixPriserFor: async () => {
          throw new Error("Wix svarade 503");
        },
        fetchFeed: async () => feedMed(...alla.map((sku) => rad(sku, { ...DYRARE, qty: 13 }))),
      });
      const s = await runAosomSync(d, { dryRun: false });

      expect(priser).toEqual([]);
      expect(s.prislistaFel).toMatch(/503/);
      expect(lager).toEqual([
        { id: "wix-P-001", antal: S13 },
        { id: "wix-P-002", antal: S13 },
      ]);
    });

    it("en produkt som saknas i svaret får inget pris, de andra skrivs", async () => {
      const b = butiken({ "wix-P-002": null });
      const { d, priser } = katalog(3, { lasWixPriserFor: b.las });
      const s = await runAosomSync(d, { dryRun: false });

      expect(priser.map((x) => x.id)).toEqual(["wix-P-001", "wix-P-003"]);
      expect(s.utanWixPris).toBe(1);
      expect(s.prislistaFel).toBeNull();
    });

    it("prisdelen avstängd (`skipPrices`): butiken frågas inte alls", async () => {
      const { d, fragor } = katalog(3);
      await runAosomSync(d, { dryRun: false, skipPrices: true });
      expect(fragor).toEqual([]);
    });

    it("utan den nya läsaren går synken som förut, på hela prislistan", async () => {
      const { d, priser } = deps({
        fetchFeed: async () => feedMed(rad("A-1", DYRARE), rad("B-2")),
      });
      const s = await runAosomSync(d, { dryRun: false });
      expect(priser.map((x) => x.id)).toEqual(["wix-A-1"]);
      expect(s.prislistaFel).toBeNull();
    });
  });

  describe("ett helt varv (`varv`)", () => {
    const ordningen = async (opts: Parameters<typeof runAosomSync>[1]) => {
      const { d, priser } = katalog(4);
      const s = await runAosomSync(d, { dryRun: false, prisSamtidiga: 1, ...opts });
      return { s, ordning: priser.map((x) => x.id.replace("wix-", "")) };
    };

    it("☠️ börjar efter markören, går till slutet och tar sedan början fram till markören", async () => {
      const { s, ordning } = await ordningen({ varv: true, after: "P-002" });

      expect(ordning).toEqual(["P-003", "P-004", "P-001", "P-002"]);
      expect(s.granskade).toBe(4);
      expect(s.kvar).toBe(0);
      expect(s.stoppedBy).toBe("klart");
      expect(s.cursor).toBeNull();
    });

    it("utan `varv` betyder markören som förut: bara det som ligger efter den", async () => {
      const { s, ordning } = await ordningen({ after: "P-002" });
      expect(ordning).toEqual(["P-003", "P-004"]);
      expect(s.granskade).toBe(2);
    });

    it("ett varv som inte hinner klart lämnar markören där det stannade", async () => {
      const { s, ordning } = await ordningen({ varv: true, after: "P-002", limit: 1 });

      expect(ordning).toEqual(["P-003"]);
      expect(s.stoppedBy).toBe("limit");
      expect(s.cursor).toBe("P-003");
      expect(s.kvar).toBe(3);
    });

    it("utan markör, eller med en markör efter sista raden, börjar varvet från början", async () => {
      expect((await ordningen({ varv: true })).ordning).toEqual(["P-001", "P-002", "P-003", "P-004"]);
      expect((await ordningen({ varv: true, after: "ZZZ" })).ordning).toEqual([
        "P-001", "P-002", "P-003", "P-004",
      ]);
    });
  });

  describe("prisskrivningarna går flera åt gången", () => {
    /** En prisskrivning som tar tid, och som räknar hur många som är i luften. */
    function langsam(fel: (id: string) => Error | null = () => null) {
      const matt = { iLuften: 0, max: 0, perProdukt: new Map<string, number>(), maxPerProdukt: 0, anrop: [] as string[] };
      const setPrice: AosomSyncDeps["setPrice"] = async (id) => {
        matt.anrop.push(id);
        matt.iLuften++;
        matt.max = Math.max(matt.max, matt.iLuften);
        const egna = (matt.perProdukt.get(id) ?? 0) + 1;
        matt.perProdukt.set(id, egna);
        matt.maxPerProdukt = Math.max(matt.maxPerProdukt, egna);
        await new Promise((r) => setTimeout(r, 3));
        matt.iLuften--;
        matt.perProdukt.set(id, egna - 1);
        const f = fel(id);
        if (f) throw f;
      };
      return { setPrice, matt };
    }

    it("☠️ högst `prisSamtidiga` produkter skrivs samtidigt, och alla skrivs", async () => {
      const { setPrice, matt } = langsam();
      const { d, sparade } = katalog(8, { setPrice });
      const s = await runAosomSync(d, { dryRun: false, prisSamtidiga: 3 });

      expect(matt.max).toBe(3);
      expect(s.prisUppdaterade).toBe(8);
      expect(sparade).toHaveLength(8);
      expect(sparade.every((m) => m.variants[0].grossSek === NYTT)).toBe(true);
    });

    it("☠️ default är EN i taget: tre samtidiga fick Wix att strypa (mätt 2026-11-11)", async () => {
      const { setPrice, matt } = langsam();
      const { d, sparade } = katalog(8, { setPrice });
      const s = await runAosomSync(d, { dryRun: false });
      expect(PRIS_SAMTIDIGA).toBe(1);
      expect(matt.max).toBe(1);
      // Takten ändrar inte utfallet: alla åtta skrivs och stämplas.
      expect(s.prisUppdaterade).toBe(8);
      expect(sparade).toHaveLength(8);
    });

    it("en torrkörning skriver ingenting, men räknar vad som skulle skrivas", async () => {
      const { setPrice, matt } = langsam();
      const { d } = katalog(8, { setPrice });
      const s = await runAosomSync(d, { dryRun: true });
      expect(matt.anrop).toEqual([]);
      expect(s.prisUppdaterade).toBe(8);
    });

    it("☠️ ett fel på en produkt bokförs på DEN produkten, och de andra stämplas", async () => {
      const { setPrice } = langsam((id) => (id === "wix-P-002" ? new Error("Wix sa 409") : null));
      const { d, sparade } = katalog(4, { setPrice });
      const s = await runAosomSync(d, { dryRun: false, prisSamtidiga: 3 });

      expect(s.prisUppdaterade).toBe(3);
      expect(s.misslyckade).toBe(1);
      expect(s.errors.map((e) => e.wixProductId)).toEqual(["wix-P-002"]);
      expect(sparade.map((m) => m.wixProductId)).toEqual(["wix-P-001", "wix-P-003", "wix-P-004"]);
    });

    it("☠️ en sammanslagen sidas varianter skrivs i följd, aldrig två samtidigt på samma produkt", async () => {
      const bas = mappning("A-1");
      const landadGra = landadKostnadSek(rad("G-7"), FX.eurToSek);
      const stol: ProductMappingRecord = {
        ...bas,
        wixProductId: "wix-stol",
        aosomSyncedQty: 2 * S50,
        variants: [
          { ...bas.variants[0], sku: "FP-stol-svart", wixVariantId: "wixvar-svart", choices: { Färg: "Svart" }, aosomSyncedQty: S50 },
          {
            supplierVariantId: "G-7", sku: "FP-stol-gra", wixVariantId: "wixvar-gra", choices: { Färg: "Grå" },
            costUsd: landadGra / FX.usdToSek, landedCostSek: landadGra, grossSek: BASPRIS, aosomSyncedQty: S50,
          },
        ],
      };
      const { setPrice, matt } = langsam();
      const b = butiken();
      const { d } = deps({
        fetchFeed: async () => feedMed(rad("A-1", DYRARE), rad("G-7", DYRARE), rad("B-2", DYRARE)),
        listAosom: async () => [stol, mappning("B-2", { aosomSyncedQty: S50 })],
        lasLagerposter: async () => [
          { id: "inv-svart", revision: "1", productId: "wix-stol", variantId: "wixvar-svart", quantity: S50 },
          { id: "inv-gra", revision: "1", productId: "wix-stol", variantId: "wixvar-gra", quantity: S50 },
          lagerpost("wix-B-2", S50),
        ],
        lasVariantPriser: async () =>
          new Map([["wix-stol", new Map([["wixvar-svart", BASPRIS], ["wixvar-gra", BASPRIS]])]]),
        lasWixPriserFor: b.las,
        setPrice,
      });
      const s = await runAosomSync(d, { dryRun: false, prisSamtidiga: 3 });

      expect(s.prisUppdaterade).toBe(3);
      expect(matt.maxPerProdukt).toBe(1);
      expect(matt.max).toBe(2);
      // Den sammanslagna sidan läser sitt facit per variant, inte ur prisfrågan.
      expect(b.fragor).toEqual([["wix-B-2"]]);
    });
  });

  describe("Wix stryper (429)", () => {
    const strypt = (id: string) => new Error(`updateV3VariantPrices PATCH ${id} (429): Too Many Requests`);

    it("arStrypning känner igen felens två former, och bara dem", () => {
      expect(arStrypning(new Error("updateV3VariantPrices PATCH abc (429): x"))).toBe(true);
      expect(arStrypning(new Error("getV3VariantPriser(abc) 429: x"))).toBe(true);
      expect(arStrypning(new Error("updateV3VariantPrices PATCH abc (409): revision"))).toBe(false);
      expect(arStrypning(new Error("priset 1429 kr avvisades (400)"))).toBe(false);
      expect(arStrypning("okänt")).toBe(false);
    });

    it(`☠️ ${STRYPNING_STOPP} strypta skrivningar i en tugga avbryter körningen, och markören står efter tuggan`, async () => {
      const strypta = new Set(skus(STRYPNING_STOPP).map((x) => `wix-${x}`));
      const { d, priser } = katalog(60, {
        setPrice: async (id, variant, pris, kostnad) => {
          if (strypta.has(id)) throw strypt(id);
          priser.push({ id, pris, kostnad, variant });
        },
      });
      const s = await runAosomSync(d, { dryRun: false });

      expect(s.stoppedBy).toBe("strypt");
      expect(s.granskade).toBe(50);
      expect(s.kvar).toBe(10);
      expect(s.cursor).toBe("P-050");
      expect(s.misslyckade).toBe(STRYPNING_STOPP);
      expect(s.prisUppdaterade).toBe(50 - STRYPNING_STOPP);
    });

    it("☠️ efter ett enda 429 går resten av körningen en produkt i taget", async () => {
      let iLuften = 0;
      const maxPerTugga = [0, 0];
      const { d } = katalog(60, {
        setPrice: async (id) => {
          const tugga = Number(id.slice(-3)) <= 50 ? 0 : 1;
          iLuften++;
          maxPerTugga[tugga] = Math.max(maxPerTugga[tugga], iLuften);
          await new Promise((r) => setTimeout(r, 2));
          iLuften--;
          if (id === "wix-P-007") throw strypt(id);
        },
      });
      const s = await runAosomSync(d, { dryRun: false, prisSamtidiga: 3 });

      expect(s.stoppedBy).toBe("klart");
      expect(s.misslyckade).toBe(1);
      expect(maxPerTugga).toEqual([3, 1]);
    });

    it("andra fel än 429 saktar inte ner och avbryter inte", async () => {
      const { d } = katalog(60, {
        setPrice: async (id) => {
          if (Number(id.slice(-3)) <= 10) throw new Error(`updateV3VariantPrices PATCH ${id} (409): revision`);
        },
      });
      const s = await runAosomSync(d, { dryRun: false });
      expect(s.stoppedBy).toBe("klart");
      expect(s.misslyckade).toBe(10);
      expect(s.granskade).toBe(60);
    });

    describe("medOmforsokVid429", () => {
      it("gör om ett 429 efter en paus och lämnar svaret", async () => {
        const pauser: number[] = [];
        let n = 0;
        const svar = await medOmforsokVid429(
          async () => {
            if (++n < 3) throw strypt("p");
            return "skrivet";
          },
          [1_000, 3_000],
          async (ms) => void pauser.push(ms),
        );
        expect(svar).toBe("skrivet");
        expect(pauser).toEqual([1_000, 3_000]);
      });

      it("☠️ andra fel görs ALDRIG om: en PATCH som kan ha gått fram skickas inte igen", async () => {
        let n = 0;
        await expect(
          medOmforsokVid429(
            async () => {
              n++;
              throw new Error("updateV3VariantPrices PATCH p (500): boom");
            },
            [1, 1],
            async () => {},
          ),
        ).rejects.toThrow(/500/);
        expect(n).toBe(1);
      });

      it("ger upp när pauserna är slut, med det sista felet", async () => {
        let n = 0;
        await expect(
          medOmforsokVid429(
            async () => {
              n++;
              throw strypt("p");
            },
            [1, 1],
            async () => {},
          ),
        ).rejects.toThrow(/429/);
        expect(n).toBe(3);
      });
    });
  });

  describe("tiden tar slut mitt i en tugga (`prisSlutMs`)", () => {
    it("☠️ priserna som inte hinns med skjuts upp: de räknas, och det som skrevs stämplas", async () => {
      let klocka = 0;
      const { d, priser, sparade } = katalog(5, {
        now: () => klocka,
        setPrice: async (id, variant, pris, kostnad) => {
          klocka += 100;
          priser.push({ id, pris, kostnad, variant });
        },
      });
      const s = await runAosomSync(d, { dryRun: false, prisSamtidiga: 1, prisSlutMs: 250 });

      // 0 → skriv, 100 → skriv, 200 → skriv, 300 ≥ 250 → resten skjuts upp.
      expect(priser.map((x) => x.id)).toEqual(["wix-P-001", "wix-P-002", "wix-P-003"]);
      expect(s.prisUppdaterade).toBe(3);
      expect(s.prisUppskjutna).toBe(2);
      expect(s.misslyckade).toBe(0);
      // En uppskjuten prisskrivning är inte "oförändrad": priset stämmer inte än.
      expect(s.oforandrade).toBe(0);
      expect(sparade.map((m) => m.wixProductId)).toEqual(["wix-P-001", "wix-P-002", "wix-P-003"]);
    });

    it("utan gräns skjuts ingenting upp", async () => {
      let klocka = 0;
      const { d } = katalog(5, { now: () => klocka, setPrice: async () => void (klocka += 100_000) });
      const s = await runAosomSync(d, { dryRun: false, prisSamtidiga: 1, timeBudgetMs: 10_000_000 });
      expect(s.prisUppdaterade).toBe(5);
      expect(s.prisUppskjutna).toBe(0);
    });

    it("en torrkörning skjuter aldrig upp: den ska räkna hela tuggan", async () => {
      // Klockan går en sekund per avläsning, så gränsen är passerad långt
      // innan första priset planeras.
      let klocka = 0;
      const { d } = katalog(5, { now: () => (klocka += 1_000) });
      const s = await runAosomSync(d, { dryRun: true, prisSlutMs: 1, timeBudgetMs: 10_000_000 });
      expect(s.prisUppdaterade).toBe(5);
      expect(s.prisUppskjutna).toBe(0);
    });
  });
});
