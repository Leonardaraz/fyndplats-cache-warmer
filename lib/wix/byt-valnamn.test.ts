import { describe, expect, it } from "vitest";
import type { WixAnrop } from "../polish/skrivplan";
import type { ProductMappingRecord } from "../store";
import { bytValnamn, kontrolleraEfter, planera, valideraInput, type BytValnamnDeps, type BytValnamnInput } from "./byt-valnamn";

type Obj = Record<string, unknown>;

const ID = "0a263fdb-d8cf-48aa-bad8-8dbbc4c92597";
const vanta = async () => {};

// ── En låtsas-Wix som gör som V3 ─────────────────────────────────────────────
//  - en PATCH med `options` i fältmasken ersätter optionerna; revisionen ska stämma (annars 409)
//  - varianternas `optionChoiceNames` räknas om ur optionernas namn (valets id är det som binder)
//  - läsningen kan släpa efter skrivningen (`slapar` antal läsningar som ger den gamla produkten)

function bygg(over: Obj = {}): Obj {
  return {
    id: ID,
    revision: "7",
    visible: true,
    name: "Odlingskärl",
    media: { itemsInfo: { items: [{ id: "bild1" }, { id: "bild2" }] } },
    options: [
      {
        id: "o-storlek",
        name: "Storlek",
        choicesSettings: {
          choices: [
            { choiceId: "c-4", name: "4 kärl", choiceType: "TEXT_CHOICE", linkedMedia: [{ id: "bild1" }] },
            { choiceId: "c-1", name: "1 kärl", choiceType: "TEXT_CHOICE", linkedMedia: [{ id: "bild2" }] },
          ],
        },
      },
    ],
    variantsInfo: {
      variants: [
        {
          id: "v4",
          sku: "FP-odlingskarl-4",
          visible: true,
          choices: [{ optionChoiceIds: { optionId: "o-storlek", choiceId: "c-4" }, optionChoiceNames: { optionName: "Storlek", choiceName: "4 kärl" } }],
          price: { actualPrice: { amount: "919" } },
          media: { id: "bild1" },
        },
        {
          id: "v1",
          sku: "FP-odlingskarl-2",
          visible: true,
          choices: [{ optionChoiceIds: { optionId: "o-storlek", choiceId: "c-1" }, optionChoiceNames: { optionName: "Storlek", choiceName: "1 kärl" } }],
          price: { actualPrice: { amount: "599" } },
          media: { id: "bild2" },
        },
      ],
    },
    ...over,
  };
}

function lagerSvar(a = 20, b = 27) {
  return { inventoryItems: [{ id: "i4", variantId: "v4", quantity: a }, { id: "i1", variantId: "v1", quantity: b }] };
}

interface Varld {
  produkt: Obj;
  slapar: number;
  anrop: { metod: string; sokvag: string; kropp?: Obj }[];
  patchFel: Error | null;
  /** Skriv över det Wix lagrar efter PATCH:en (för att provoka en avvikelse). */
  efterPatch: ((p: Obj) => void) | null;
  lager: { a: number; b: number };
  lagerEfterPatch: { a: number; b: number } | null;
}

function fakeWix(v: Varld): WixAnrop {
  let visadGammal = 0;
  let gammal: Obj | null = null;
  return async (metod, sokvag, kropp) => {
    v.anrop.push({ metod, sokvag, kropp: kropp as Obj | undefined });
    if (metod === "GET") {
      if (v.slapar > 0 && gammal && visadGammal < v.slapar) {
        visadGammal++;
        return { product: gammal };
      }
      return { product: v.produkt };
    }
    if (metod === "POST" && sokvag.endsWith("/inventory-items/query")) return lagerSvar(v.lager.a, v.lager.b);
    if (metod === "PATCH") {
      if (v.patchFel) throw v.patchFel;
      const b = kropp as { product: Obj; fieldMask: { paths: string[] } };
      if (b.product.revision !== v.produkt.revision) throw new Error("Wix 409: revisionen stämmer inte");
      gammal = structuredClone(v.produkt);
      const ny = structuredClone(v.produkt);
      if (b.fieldMask.paths.includes("options")) {
        ny.options = b.product.options;
        // Wix räknar om namnen på varianterna ur optionerna.
        const namn = new Map<string, string>();
        for (const o of ny.options as Obj[]) for (const c of (o.choicesSettings as Obj).choices as Obj[]) namn.set(String(c.choiceId), String(c.name));
        for (const va of (ny.variantsInfo as Obj).variants as Obj[]) {
          for (const c of va.choices as Obj[]) {
            (c.optionChoiceNames as Obj).choiceName = namn.get(String((c.optionChoiceIds as Obj).choiceId));
          }
        }
      }
      if (b.fieldMask.paths.includes("visible")) ny.visible = b.product.visible;
      ny.revision = String(Number(v.produkt.revision) + 1);
      v.produkt = ny;
      v.efterPatch?.(v.produkt);
      if (v.lagerEfterPatch) v.lager = v.lagerEfterPatch;
      return { product: ny };
    }
    throw new Error(`oväntat anrop ${metod} ${sokvag}`);
  };
}

function mappning(over: Partial<ProductMappingRecord> = {}): ProductMappingRecord {
  return {
    supplierProductId: "aosom:TEST",
    wixProductId: ID,
    variants: [
      { supplierVariantId: "a", sku: "FP-odlingskarl-4", wixVariantId: "v4", choices: { Storlek: "4 kärl" } },
      { supplierVariantId: "b", sku: "FP-odlingskarl-2", wixVariantId: "v1", choices: { Storlek: "1 kärl" } },
    ],
    ...over,
  } as unknown as ProductMappingRecord;
}

function uppsattning(over: Partial<Varld> = {}) {
  const v: Varld = { produkt: bygg(), slapar: 0, anrop: [], patchFel: null, efterPatch: null, lager: { a: 20, b: 27 }, lagerEfterPatch: null, ...over };
  const lagrade: ProductMappingRecord[] = [];
  let m: ProductMappingRecord | null = mappning();
  const deps: BytValnamnDeps & { sparade: ProductMappingRecord[]; satt(x: ProductMappingRecord | null): void } = {
    wix: fakeWix(v),
    getMapping: async () => m,
    saveMapping: async (x) => {
      lagrade.push(x);
      m = x;
    },
    vanta,
    sparade: lagrade,
    satt(x) {
      m = x;
    },
  };
  return { v, deps };
}

const input = (over: Partial<BytValnamnInput> = {}): BytValnamnInput => ({ produktId: ID, option: "Storlek", fran: "1 kärl", till: "2 kärl", torr: false, ...over });

describe("valideraInput", () => {
  it("godtar en rimlig begäran", () => {
    expect(valideraInput(input())).toBeNull();
  });
  it("☠️ vägrar id som inte är uuid, tomma fält, blanksteg, styrtecken och för långa namn", () => {
    expect(valideraInput(input({ produktId: "abc" }))).toMatch(/uuid/);
    expect(valideraInput(input({ fran: "" }))).toMatch(/tomt/);
    expect(valideraInput(input({ till: " 2 kärl" }))).toMatch(/blanksteg/);
    expect(valideraInput(input({ till: "2\tkärl" }))).toMatch(/styrtecken/);
    expect(valideraInput(input({ till: "x".repeat(51) }))).toMatch(/längre än 50/);
    expect(valideraInput(input({ till: "1 kärl" }))).toMatch(/samma namn/);
  });
  it("☠️ vägrar ett nytt namn med artikelnummerform", () => {
    expect(valideraInput(input({ till: "800-360V90BK" }))).toMatch(/artikelnummerform/);
  });
});

describe("planera", () => {
  it("hittar valet och bygger nya optioner med exakt ett namn utbytt", () => {
    const p = planera(bygg(), input(), mappning());
    if ("hinder" in p) throw new Error(p.hinder);
    expect(p.plan).toMatchObject({ tillstand: "byt", optionId: "o-storlek", choiceId: "c-1", varianter: 1, mappningsvarianter: 1, harMappning: true });
    const val = ((p.nyaOptions[0].choicesSettings as Obj).choices as Obj[]).map((c) => [c.choiceId, c.name, c.linkedMedia]);
    expect(val).toEqual([["c-4", "4 kärl", [{ id: "bild1" }]], ["c-1", "2 kärl", [{ id: "bild2" }]]]);
  });
  it("rör aldrig indatan", () => {
    const produkt = bygg();
    const fore = JSON.stringify(produkt);
    planera(produkt, input(), mappning());
    expect(JSON.stringify(produkt)).toBe(fore);
  });
  it("optionen hittas utan hänsyn till versaler", () => {
    expect("plan" in planera(bygg(), input({ option: "storlek" }), null)).toBe(true);
  });
  it("hinder: optionen saknas, valet saknas, valet finns redan", () => {
    expect(planera(bygg(), input({ option: "Färg" }), null)).toMatchObject({ hinder: "option_saknas" });
    expect(planera(bygg(), input({ fran: "3 kärl" }), null)).toMatchObject({ hinder: "valet_saknas" });
    expect(planera(bygg(), input({ till: "4 KÄRL" }), null)).toMatchObject({ hinder: "valet_finns_redan" });
  });
  it("redan bytt: Wix har det nya namnet, och mappningen får fortfarande det gamla", () => {
    const redan = bygg();
    (((redan.options as Obj[])[0].choicesSettings as Obj).choices as Obj[])[1].name = "2 kärl";
    const p = planera(redan, input(), mappning());
    if ("hinder" in p) throw new Error(p.hinder);
    expect(p.plan).toMatchObject({ tillstand: "redan_bytt", choiceId: "c-1", mappningsvarianter: 1 });
  });
});

describe("kontrolleraEfter", () => {
  const plan = { tillstand: "byt", optionId: "o-storlek", choiceId: "c-1", varianter: 1, mappningsvarianter: 1, harMappning: true } as const;
  const klart = () => {
    const efter = bygg();
    const val = ((efter.options as Obj[])[0].choicesSettings as Obj).choices as Obj[];
    val[1].name = "2 kärl";
    (((efter.variantsInfo as Obj).variants as Obj[])[1].choices as Obj[])[0] = { optionChoiceIds: { optionId: "o-storlek", choiceId: "c-1" }, optionChoiceNames: { optionName: "Storlek", choiceName: "2 kärl" } };
    return efter;
  };
  const lager = new Map([["v4", 20], ["v1", 27]]);

  it("rent när bara namnet ändrats", () => {
    expect(kontrolleraEfter(bygg(), klart(), plan, input(), lager, lager)).toEqual([]);
  });
  it("☠️ fångar ett ändrat pris, en ny SKU, en dold variant, ett annat val-id och en förlorad bildkoppling", () => {
    const pris = klart();
    (((pris.variantsInfo as Obj).variants as Obj[])[0].price as Obj).actualPrice = { amount: "1" };
    expect(kontrolleraEfter(bygg(), pris, plan, input(), lager, lager)).toContain("en variant ändrades (SKU, pris, synlighet, val eller bild)");

    const sku = klart();
    ((sku.variantsInfo as Obj).variants as Obj[])[0].sku = "NY";
    expect(kontrolleraEfter(bygg(), sku, plan, input(), lager, lager)).not.toEqual([]);

    const dold = klart();
    ((dold.variantsInfo as Obj).variants as Obj[])[1].visible = false;
    expect(kontrolleraEfter(bygg(), dold, plan, input(), lager, lager)).not.toEqual([]);

    const nyttId = klart();
    ((((nyttId.options as Obj[])[0].choicesSettings as Obj).choices as Obj[])[1]).choiceId = "c-ny";
    expect(kontrolleraEfter(bygg(), nyttId, plan, input(), lager, lager)).not.toEqual([]);

    const bild = klart();
    ((((bild.options as Obj[])[0].choicesSettings as Obj).choices as Obj[])[1]).linkedMedia = [];
    expect(kontrolleraEfter(bygg(), bild, plan, input(), lager, lager).join()).toMatch(/ändrades utöver namnet/);
  });
  it("☠️ fångar ett annat valnamn som ändrats, synligheten, galleriet och lagret", () => {
    const annat = klart();
    ((((annat.options as Obj[])[0].choicesSettings as Obj).choices as Obj[])[0]).name = "Fyra kärl";
    expect(kontrolleraEfter(bygg(), annat, plan, input(), lager, lager)).not.toEqual([]);

    const syn = klart();
    syn.visible = false;
    expect(kontrolleraEfter(bygg(), syn, plan, input(), lager, lager)).toContain("produktens synlighet ändrades");

    const galleri = klart();
    ((galleri.media as Obj).itemsInfo as Obj).items = [{ id: "bild1" }];
    expect(kontrolleraEfter(bygg(), galleri, plan, input(), lager, lager)).toContain("galleriet ändrades");

    expect(kontrolleraEfter(bygg(), klart(), plan, input(), lager, new Map([["v4", 19], ["v1", 27]]))).toContain("lagret ändrades under körningen");
  });
  it("fångar att namnet inte syns på varianten", () => {
    const efter = klart();
    (((efter.variantsInfo as Obj).variants as Obj[])[1].choices as Obj[])[0] = { optionChoiceIds: { optionId: "o-storlek", choiceId: "c-1" }, optionChoiceNames: { optionName: "Storlek", choiceName: "1 kärl" } };
    expect(kontrolleraEfter(bygg(), efter, plan, input(), lager, lager)).toContain("en variant visar inte det nya valnamnet");
  });
});

describe("bytValnamn", () => {
  it("torr: ger planen och skriver ingenting", async () => {
    const { v, deps } = uppsattning();
    const s = await bytValnamn(input({ torr: true }), deps);
    expect(s.ok).toBe(true);
    expect(s.plan?.tillstand).toBe("byt");
    expect(v.anrop.some((a) => a.metod === "PATCH")).toBe(false);
    expect(deps.sparade).toHaveLength(0);
  });

  it("skarp: byter namnet, verifierar allt annat och sparar mappningen", async () => {
    const { v, deps } = uppsattning();
    const s = await bytValnamn(input(), deps);
    expect(s.ok).toBe(true);
    const patch = v.anrop.filter((a) => a.metod === "PATCH");
    expect(patch).toHaveLength(1);
    const kropp = patch[0].kropp as { product: Obj; fieldMask: { paths: string[] } };
    expect(kropp.fieldMask.paths).toEqual(["options", "visible"]);
    expect(kropp.product.revision).toBe("7");
    expect(kropp.product.visible).toBe(true);
    expect(kropp.product).not.toHaveProperty("variantsInfo");
    expect(JSON.stringify(v.produkt.options)).toContain("2 kärl");
    expect(deps.sparade).toHaveLength(1);
    expect(deps.sparade[0].variants.map((x) => x.choices)).toEqual([{ Storlek: "4 kärl" }, { Storlek: "2 kärl" }]);
    expect(s.steg.join("\n")).toMatch(/återläst: 1 varianter/);
  });

  it("☠️ visible skickas tillbaka oförändrad även för ett dolt utkast", async () => {
    const { v, deps } = uppsattning({ produkt: bygg({ visible: false }) });
    await bytValnamn(input(), deps);
    const kropp = v.anrop.find((a) => a.metod === "PATCH")!.kropp as { product: Obj };
    expect(kropp.product.visible).toBe(false);
    expect(v.produkt.visible).toBe(false);
  });

  it("väntar in en läsning som släpar efter skrivningen", async () => {
    const { deps } = uppsattning({ slapar: 2 });
    const s = await bytValnamn(input(), deps);
    expect(s.ok).toBe(true);
  });

  it("hinder före skrivningen skriver ingenting", async () => {
    for (const [over, hinder] of [
      [{ fran: "3 kärl" }, "valet_saknas"],
      [{ option: "Färg" }, "option_saknas"],
      [{ till: "4 kärl" }, "valet_finns_redan"],
      [{ till: "1 kärl" }, "ogiltig_indata"],
    ] as const) {
      const { v, deps } = uppsattning();
      const s = await bytValnamn(input(over), deps);
      expect(s).toMatchObject({ ok: false, hinder });
      expect(v.anrop.some((a) => a.metod === "PATCH")).toBe(false);
      expect(deps.sparade).toHaveLength(0);
    }
  });

  it("produkten saknas (404)", async () => {
    const { deps } = uppsattning();
    deps.wix = async (metod, sokvag) => {
      if (metod === "GET") throw new Error("Wix 404: finns inte");
      if (sokvag.endsWith("/query")) return { inventoryItems: [] };
      return {};
    };
    expect(await bytValnamn(input(), deps)).toMatchObject({ ok: false, hinder: "produkten_saknas" });
  });

  it("☠️ en skrivning som faller lämnar mappningen orörd", async () => {
    const { deps } = uppsattning({ patchFel: new Error("Wix 500: fel") });
    const s = await bytValnamn(input(), deps);
    expect(s).toMatchObject({ ok: false, hinder: "skrivning_foll" });
    expect(deps.sparade).toHaveLength(0);
  });

  it("☠️ en avvikelse (Wix ändrade ett pris) stoppar före mappningen och rapporterar den", async () => {
    const { deps } = uppsattning({
      efterPatch: (p) => {
        (((p.variantsInfo as Obj).variants as Obj[])[0].price as Obj).actualPrice = { amount: "1" };
      },
    });
    const s = await bytValnamn(input(), deps);
    expect(s).toMatchObject({ ok: false, hinder: "avvikelse" });
    expect(s.avvikelser?.length).toBeGreaterThan(0);
    expect(deps.sparade).toHaveLength(0);
  });

  it("☠️ lagret som ändras under körningen (synken) är en avvikelse", async () => {
    const { deps } = uppsattning({ lagerEfterPatch: { a: 19, b: 27 } });
    expect(await bytValnamn(input(), deps)).toMatchObject({ ok: false, hinder: "avvikelse" });
  });

  it("☠️ om mappningen inte sparas står det i skälet att Wix är bytt, och en omkörning lagar bara mappningen", async () => {
    const { v, deps } = uppsattning();
    const sparaOk = deps.saveMapping;
    deps.saveMapping = async () => {
      throw new Error("databasen nere");
    };
    const forsta = await bytValnamn(input(), deps);
    expect(forsta).toMatchObject({ ok: false, hinder: "mappning_foll" });
    expect(forsta.skal).toMatch(/Wix är bytt/);

    deps.saveMapping = sparaOk;
    const patchFore = v.anrop.filter((a) => a.metod === "PATCH").length;
    const andra = await bytValnamn(input(), deps);
    expect(andra.ok).toBe(true);
    expect(andra.plan?.tillstand).toBe("redan_bytt");
    expect(v.anrop.filter((a) => a.metod === "PATCH")).toHaveLength(patchFore);
    expect(deps.sparade[0].variants.map((x) => x.choices)).toEqual([{ Storlek: "4 kärl" }, { Storlek: "2 kärl" }]);
  });

  it("en sida utan mappningsrad byts i Wix och säger det", async () => {
    const { deps } = uppsattning();
    deps.satt(null);
    const s = await bytValnamn(input(), deps);
    expect(s.ok).toBe(true);
    expect(s.steg.join("\n")).toMatch(/ingen rad/);
    expect(deps.sparade).toHaveLength(0);
  });

  it("☠️ svaret bär inga priser eller SKU", async () => {
    const { deps } = uppsattning();
    const s = await bytValnamn(input(), deps);
    const text = JSON.stringify(s);
    expect(text).not.toMatch(/919|599|FP-odlingskarl/);
  });
});
