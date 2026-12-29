import { describe, expect, it } from "vitest";
import { FLYTT_MAX, korStorlekTillMatt, type FlyttDeps, type Koppling } from "./storlek-till-matt-kor";
import type { WixCustomization } from "./prune-customizations";
import type { WixAnrop } from "../polish/skrivplan";
import type { TabellRad } from "../aosom/fargbilder";
import { MinnesFargbildLager } from "../store/fargbilder";

type Obj = Record<string, unknown>;

// Syntetiska SKU:er, kostnader och artikelnummer. Svaret får aldrig bära dem (publik logg).
const SKU = (n: string) => `FP-XQTEST-${n}`;
const ARTIKEL = (n: string) => `XQART-${n}`;
const KOSTNAD = "317.40";

type Variant = { id: string; val: Record<string, string>; pris: string };

/**
 * En låtsas-Wix som gör det Wix gör med valen: varje option hör till en delad
 * lista per namn, valen får listans id, och ett val som bara skiljer i små och
 * stora bokstäver sparas med listans stavning.
 */
function butik(over: {
  axlar?: { namn: string; sort?: string; val: { namn: string; bilder?: string[] }[] }[];
  varianter?: Variant[];
  produkt?: Obj;
  koppling?: Partial<Koppling> | null;
  /** Extra val som redan står i listan Mått. */
  iMatt?: string[];
  tabell?: { choice: string; filId: string; plats?: TabellRad["plats"] }[];
} = {}) {
  const axlar = over.axlar ?? [{ namn: "Storlek", val: [{ namn: "120 × 60 cm", bilder: ["b1", "b2"] }, { namn: "160 × 60 cm", bilder: ["b3"] }] }];
  const varianter = over.varianter ?? [
    { id: "v1", val: { Storlek: "120 × 60 cm" }, pris: "999" },
    { id: "v2", val: { Storlek: "160 × 60 cm" }, pris: "1299" },
  ];

  const listor = new Map<string, { id: string; namn: string; sort: string; val: Map<string, string> }>();
  let nasta = 1;
  const lista = (namn: string, sort: string) => {
    const k = `${namn}|${sort}`;
    if (!listor.has(k)) listor.set(k, { id: `lista-${namn}`, namn, sort, val: new Map() });
    return listor.get(k)!;
  };
  /** Valets id i listan. Finns namnet redan i annan skiftning gäller listans stavning. */
  const valI = (l: ReturnType<typeof lista>, namn: string) => {
    const finns = [...l.val.keys()].find((x) => x.toLowerCase() === namn.toLowerCase());
    if (finns) return { id: l.val.get(finns)!, namn: finns };
    const id = `val-${nasta++}`;
    l.val.set(namn, id);
    return { id, namn };
  };
  const matt = lista("Mått", "TEXT_CHOICES");
  for (const v of over.iMatt ?? []) valI(matt, v);

  const bild = (id: string) => ({ id, image: { url: `https://static.wixstatic.com/media/${id}` }, altText: `Bild ${id}` });
  const optionAv = (a: { namn: string; sort?: string; val: { namn: string; bilder?: string[] }[] }) => {
    const l = lista(a.namn, a.sort ?? "TEXT_CHOICES");
    return {
      id: l.id,
      name: l.namn,
      key: l.namn.toLowerCase(),
      optionRenderType: l.sort,
      choicesSettings: {
        choices: a.val.map((v) => {
          const c = valI(l, v.namn);
          return {
            choiceId: c.id, name: c.namn, key: `${c.id}-nyckel`, choiceType: a.sort === "SWATCH_CHOICES" ? "ONE_COLOR" : "CHOICE_TEXT",
            inStock: true, visible: true,
            ...(v.bilder ? { linkedMedia: v.bilder.map(bild) } : {}),
          };
        }),
      },
    };
  };
  const options = axlar.map(optionAv);
  const valet = (optionsNu: Obj[], namn: string, varde: string) => {
    const o = optionsNu.find((x) => x.name === namn)!;
    const c = (o.choicesSettings as { choices: Obj[] }).choices.find((x) => String(x.name).toLowerCase() === varde.toLowerCase())!;
    return {
      optionChoiceIds: { optionId: o.id, choiceId: c.choiceId },
      optionChoiceNames: { optionName: o.name, choiceName: c.name, renderType: o.optionRenderType },
    };
  };
  const forstaBild = (optionsNu: Obj[], choices: Obj[]) => {
    for (const c of choices) {
      const n = c.optionChoiceNames as { optionName: string; choiceName: string };
      const o = optionsNu.find((x) => x.name === n.optionName);
      const v = (o?.choicesSettings as { choices: Obj[] } | undefined)?.choices.find((x) => x.name === n.choiceName);
      const m = (v?.linkedMedia as Obj[] | undefined)?.[0];
      if (m) return { id: m.id };
    }
    return { id: "b0" };
  };
  const produkt: Obj = {
    id: "prod-1", revision: "7", name: "Konsolbord i ek", slug: "konsolbord-i-ek", visible: true,
    plainDescription: "<p>Ett bord.</p>",
    media: { main: { id: "b0" }, itemsInfo: { items: ["b0", "b1", "b2", "b3"].map(bild) } },
    options,
    variantsInfo: {
      variants: varianter.map((v) => {
        const choices = Object.entries(v.val).map(([n, x]) => valet(options, n, x));
        return {
          id: v.id, visible: true, sku: SKU(v.id), barcode: null, physicalProperties: {},
          price: { actualPrice: { amount: v.pris } },
          revenueDetails: { cost: { amount: KOSTNAD }, profit: { amount: "1" }, profitMargin: 1 },
          choices, media: forstaBild(options, choices),
        };
      }),
    },
    ...over.produkt,
  };
  const produkter: Record<string, Obj> = { "prod-1": produkt };
  const lager: Record<string, Obj[]> = {
    "prod-1": varianter.map((v, i) => ({
      id: `inv-${v.id}`, variantId: v.id, productId: "prod-1", quantity: 5 + i, trackQuantity: true, availabilityStatus: "IN_STOCK", revision: "3",
    })),
  };
  const kopplingar: Record<string, Koppling | null> = {
    "prod-1": over.koppling === null ? null : ({
      supplier: "vevor",
      supplierProductId: `vevor:${ARTIKEL("v1")}`,
      variants: varianter.map((v) => ({
        supplierVariantId: ARTIKEL(v.id), sku: SKU(v.id), wixVariantId: v.id, choices: { ...v.val },
        costUsd: 30, landedCostSek: 317.4, grossSek: Number(v.pris), aosomSyncedQty: 5,
      })),
      ...over.koppling,
    } as Koppling),
  };
  const fargbilder = new MinnesFargbildLager();
  for (const [i, r] of (over.tabell ?? []).entries()) {
    const c = options.flatMap((o) => o.choicesSettings.choices).find((x) => x.name === r.choice)!;
    fargbilder.rader.push({ wixProductId: "prod-1", choiceId: c.choiceId, choiceName: r.choice, ordning: i, filId: r.filId, plats: r.plats ?? "galleri", givareId: null });
  }

  const anrop: { metod: string; sokvag: string; kropp?: unknown }[] = [];
  const b: {
    nyaVariantId?: boolean; tappaBild?: boolean; andraPris?: boolean; rorLager?: boolean; publicera?: boolean;
    slapande?: number; kopplingFaller?: number; patchFaller?: number; tappaKoppling?: boolean; behallNamnet?: boolean;
  } = {};
  const gamla: Record<string, Obj> = {};
  const idAv = (s: string) => decodeURIComponent(s.split("?")[0].split("/").pop()!);
  const wix: WixAnrop = async (metod, sokvag, kropp) => {
    anrop.push({ metod, sokvag, kropp });
    if (metod === "GET" && sokvag.startsWith("/stores/v3/products/")) {
      const id = idAv(sokvag);
      if ((b.slapande ?? 0) > 0 && gamla[id]) {
        b.slapande!--;
        return { product: structuredClone(gamla[id]) };
      }
      if (!produkter[id]) throw new Error("Wix 404: finns inte");
      return { product: structuredClone(produkter[id]) };
    }
    if (metod === "POST" && sokvag === "/stores/v3/inventory-items/query") {
      const q = (kropp as { query: { filter: { productId: string } } }).query;
      return { inventoryItems: structuredClone(lager[q.filter.productId] ?? []), pagingMetadata: { hasNext: false } };
    }
    if (metod === "PATCH" && sokvag.startsWith("/stores/v3/products-with-inventory/")) {
      if ((b.patchFaller ?? 0) > 0) {
        b.patchFaller!--;
        throw new Error("Wix 500: internt fel");
      }
      const id = idAv(sokvag);
      const p = produkter[id];
      gamla[id] = structuredClone(p);
      const k = (kropp as { product: Obj }).product;
      if (k.revision !== p.revision) throw new Error("Wix 409: revisionen stämmer inte");
      // Som Wix: en variantsInfo-PATCH utan `visible` publicerar sidan.
      p.visible = b.publicera ? true : (k.visible ?? true);
      const nyaOptioner = (k.options as Obj[]).map((o) => {
        const l = lista(b.behallNamnet && o.name === "Mått" ? "Storlek" : String(o.name), String(o.optionRenderType));
        if (o.id !== undefined && o.id !== l.id) throw new Error("testet: optionens id hör till en annan lista");
        return {
          id: l.id, name: l.namn, key: l.namn.toLowerCase(), optionRenderType: l.sort,
          choicesSettings: {
            choices: ((o.choicesSettings as { choices: Obj[] }).choices).map((c) => {
              const v = valI(l, String(c.name));
              if (c.choiceId !== undefined && c.choiceId !== v.id) throw new Error("testet: valets id hör till en annan lista");
              const lankade = ((c.linkedMedia ?? []) as Obj[]).map((m) => bild(String(m.id)));
              return {
                choiceId: v.id, name: v.namn, key: `${v.id}-nyckel`, choiceType: c.choiceType, inStock: true, visible: true,
                ...(lankade.length && !b.tappaBild ? { linkedMedia: lankade } : {}),
                ...(c.colorCode ? { colorCode: c.colorCode } : {}),
              };
            }),
          },
        };
      });
      p.options = nyaOptioner;
      const fore = (p.variantsInfo as { variants: Obj[] }).variants;
      p.variantsInfo = {
        variants: ((k.variantsInfo as Obj).variants as Obj[]).map((v, i) => {
          if (v.inventoryItem !== undefined) throw new Error("testet: inventoryItem får inte skickas");
          if ((v.choices as Obj[]).some((c) => c.optionChoiceIds)) throw new Error("testet: valen ska skickas med namn");
          const gammal = fore.find((x) => x.id === v.id);
          const choices = (v.choices as Obj[]).map((c) => {
            const n = c.optionChoiceNames as { optionName: string; choiceName: string };
            return valet(nyaOptioner, b.behallNamnet && n.optionName === "Mått" ? "Storlek" : n.optionName, n.choiceName);
          });
          const kostnad = (v.revenueDetails as Obj | undefined)?.cost;
          return {
            id: b.nyaVariantId || !gammal ? `ny-${i}` : v.id, visible: v.visible, sku: v.sku, barcode: v.barcode ?? null,
            physicalProperties: structuredClone(v.physicalProperties), price: b.andraPris && i === 1 ? { actualPrice: { amount: "1" } } : structuredClone(v.price),
            ...(kostnad ? { revenueDetails: { cost: structuredClone(kostnad), profit: { amount: "1" }, profitMargin: 1 } } : {}),
            choices, media: forstaBild(nyaOptioner, choices),
          };
        }),
      };
      if (b.rorLager) lager[id][0].revision = "4";
      p.revision = String(Number(p.revision) + 1);
      p.updatedDate = "2026-12-29T02:10:00Z";
      return { product: structuredClone(p) };
    }
    throw new Error(`oväntat anrop ${metod} ${sokvag}`);
  };

  const skrivna: { id: string; variants: Koppling["variants"] }[] = [];
  const deps = (now = UTANFOR): FlyttDeps => ({
    wix,
    lasKoppling: async (id) => structuredClone(kopplingar[id] ?? null),
    skrivVarianter: async (id, variants) => {
      if ((b.kopplingFaller ?? 0) > 0) {
        b.kopplingFaller!--;
        throw new Error("databasen svarade inte");
      }
      skrivna.push({ id, variants: structuredClone(variants) });
      if (b.tappaKoppling) return true;
      if (!kopplingar[id]) return false;
      kopplingar[id] = { ...kopplingar[id]!, variants: structuredClone(variants) };
      return true;
    },
    lasListor: async (): Promise<WixCustomization[]> => [...listor.values()].map((l) => ({
      id: l.id, name: l.namn, customizationType: "PRODUCT_OPTION", renderType: l.sort as WixCustomization["renderType"],
      choiceCount: l.val.size, choices: [...l.val].map(([name, choiceId]) => ({ name, choiceId })),
    })),
    fargbilder,
    now: () => now,
    vanta: async () => {},
  });
  return { deps, produkter, lager, kopplingar, listor, fargbilder, anrop, skrivna, b };
}

/** 02:10 UTC: utanför båda synkfönstren. */
const UTANFOR = new Date("2026-12-29T02:10:00Z");
const patchar = (x: ReturnType<typeof butik>) => x.anrop.filter((a) => a.metod === "PATCH");
const optionen = (p: Obj, namn: string) => (p.options as Obj[]).find((o) => o.name === namn) as Obj | undefined;
const valIOption = (o: Obj | undefined) => ((o?.choicesSettings as { choices: Obj[] } | undefined)?.choices ?? []);
const varianterna = (p: Obj) => (p.variantsInfo as { variants: Obj[] }).variants;
const platser = (p: Obj) => varianterna(p).map((v) => Object.fromEntries((v.choices as Obj[]).map((c) => {
  const n = c.optionChoiceNames as { optionName: string; choiceName: string };
  return [n.optionName, n.choiceName];
})));

describe("storlek till mått — planen", () => {
  it("torrkörning är default i körningen: planen säger vad som flyttas och skriver ingenting", async () => {
    const x = butik();
    const svar = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: false });
    expect(svar.ok).toBe(true);
    expect(svar.utfall).toEqual([expect.objectContaining({
      productId: "prod-1", namn: "Konsolbord i ek", synlig: true, status: "skulle_flyttas",
      fran: "Storlek", till: "Mått", val: ["120 × 60 cm", "160 × 60 cm"],
    })]);
    expect(patchar(x)).toEqual([]);
    expect(x.skrivna).toEqual([]);
  });

  it("en sida utan Storlek har inget att flytta", async () => {
    const x = butik({ axlar: [{ namn: "Längd", val: [{ namn: "2 m" }, { namn: "3 m" }] }], varianter: [
      { id: "v1", val: { Längd: "2 m" }, pris: "99" }, { id: "v2", val: { Längd: "3 m" }, pris: "149" },
    ] });
    const svar = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    expect(svar.ok).toBe(true);
    expect(svar.utfall[0].status).toBe("inget_att_flytta");
    expect(patchar(x)).toEqual([]);
  });

  it.each<[string, Parameters<typeof butik>[0], RegExp]>([
    ["ett värde som inte är ett rent mått", {
      axlar: [{ namn: "Storlek", val: [{ namn: "120 × 60 cm" }, { namn: "King, 2095 × 1930 mm" }] }],
      varianter: [{ id: "v1", val: { Storlek: "120 × 60 cm" }, pris: "9" }, { id: "v2", val: { Storlek: "King, 2095 × 1930 mm" }, pris: "9" }],
    }, /inget rent mått/],
    ["ett ensamt mått", {
      axlar: [{ namn: "Storlek", val: [{ namn: "90 cm" }, { namn: "110 cm" }] }],
      varianter: [{ id: "v1", val: { Storlek: "90 cm" }, pris: "9" }, { id: "v2", val: { Storlek: "110 cm" }, pris: "9" }],
    }, /inget rent mått/],
    ["en AliExpress-vara", { koppling: { supplier: "aliexpress", supplierProductId: "100500" } }, /AliExpress/],
    ["en okänd leverantör", { koppling: { supplier: "nagonannan" as never } }, /okänd leverantör/],
    ["en sida utan koppling", { koppling: null }, /saknar koppling/],
    ["en koppling med färre varianter", { koppling: { variants: [] } }, /varianter/],
    ["färgrutor i stället för text", { axlar: [{ namn: "Storlek", sort: "SWATCH_CHOICES", val: [{ namn: "120 × 60 cm" }, { namn: "160 × 60 cm" }] }] }, /visas inte som text/],
    ["en stavning som listan har i annan skiftning", { iMatt: ["120 × 60 CM"] }, /stavas/],
  ])("☠️ hinder, och ingenting skrivs: %s", async (_namn, over, skal) => {
    const x = butik(over);
    const svar = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    expect(svar.ok).toBe(true);
    expect(svar.utfall[0].status).toBe("hinder");
    expect(svar.utfall[0].hinder!.join(" ")).toMatch(skal);
    expect(patchar(x)).toEqual([]);
    expect(x.skrivna).toEqual([]);
  });

  it("☠️ hinder: kopplingen bär ett annat värde än sidan, eller har redan Mått", async () => {
    const x = butik();
    x.kopplingar["prod-1"]!.variants[1].choices = { Storlek: "180 × 60 cm" };
    expect((await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true })).utfall[0].hinder!.join(" ")).toMatch(/kopplingen/);
    const y = butik();
    y.kopplingar["prod-1"]!.variants[1].choices = { Mått: "160 × 60 cm" };
    expect((await korStorlekTillMatt(["prod-1"], y.deps(), { apply: true })).utfall[0].hinder!.join(" ")).toMatch(/kopplingen/);
    expect([...patchar(x), ...patchar(y)]).toEqual([]);
  });

  it("☠️ hinder: sidan har redan ett val som heter Mått", async () => {
    const x = butik({
      axlar: [{ namn: "Storlek", val: [{ namn: "120 × 60 cm" }, { namn: "160 × 60 cm" }] }, { namn: "Mått", val: [{ namn: "3 cm" }] }],
      varianter: [
        { id: "v1", val: { Storlek: "120 × 60 cm", Mått: "3 cm" }, pris: "9" },
        { id: "v2", val: { Storlek: "160 × 60 cm", Mått: "3 cm" }, pris: "9" },
      ],
    });
    const u = (await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true })).utfall[0];
    expect(u.status).toBe("hinder");
    expect(u.hinder!.join(" ")).toMatch(/redan ett val som heter Mått/);
  });

  it("☠️ hinder: listan Mått rymmer inte sidans nya val", async () => {
    const full = Array.from({ length: 999 }, (_, i) => `${i + 1} × 7 cm`);
    const x = butik({ iMatt: full });
    const u = (await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true })).utfall[0];
    expect(u.status).toBe("hinder");
    expect(u.hinder!.join(" ")).toMatch(/999 av 1000/);
    // Finns valen redan i listan tar de ingen plats.
    const y = butik({ iMatt: [...full.slice(0, 997), "120 × 60 cm", "160 × 60 cm"] });
    expect((await korStorlekTillMatt(["prod-1"], y.deps(), { apply: true })).utfall[0].status).toBe("flyttad");
  });

  it("☠️ hinder: variantbilden avviker redan (skrivningen hade rättat den också)", async () => {
    const x = butik();
    varianterna(x.produkter["prod-1"])[1].media = { id: "b0" };
    const u = (await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true })).utfall[0];
    expect(u.status).toBe("hinder");
    expect(u.hinder!.join(" ")).toMatch(/variantbilden avviker/);
    expect(patchar(x)).toEqual([]);
  });

  it("tar högst ett antal sidor per körning", () => {
    expect(FLYTT_MAX).toBeLessThanOrEqual(25);
  });
});

describe("storlek till mått — skrivningen", () => {
  it("☠️ bara valets namn ändras: id, SKU, pris, kostnad, bilder, lager och synlighet står still", async () => {
    const x = butik({ tabell: [{ choice: "120 × 60 cm", filId: "b1" }, { choice: "160 × 60 cm", filId: "b9", plats: "overflow" }] });
    const fore = structuredClone(x.produkter["prod-1"]);
    const lagerFore = structuredClone(x.lager);
    await x.fargbilder.bekraftaWix("prod-1");
    const svar = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    expect(svar.ok).toBe(true);
    expect(svar.utfall[0]).toMatchObject({ status: "flyttad", fran: "Storlek", till: "Mått" });

    const p = x.produkter["prod-1"];
    expect((p.options as Obj[]).map((o) => [o.id, o.name])).toEqual([["lista-Mått", "Mått"]]);
    expect(valIOption(optionen(p, "Mått")).map((c) => [c.name, ((c.linkedMedia ?? []) as Obj[]).map((m) => m.id)])).toEqual([
      ["120 × 60 cm", ["b1", "b2"]], ["160 × 60 cm", ["b3"]],
    ]);
    const utanVal = (v: Obj) => ({ ...v, choices: undefined });
    expect(varianterna(p).map(utanVal)).toEqual(varianterna(fore).map(utanVal));
    expect(platser(p)).toEqual([{ Mått: "120 × 60 cm" }, { Mått: "160 × 60 cm" }]);
    expect([p.visible, p.name, p.slug, p.media]).toEqual([fore.visible, fore.name, fore.slug, fore.media]);
    expect(x.lager).toEqual(lagerFore);

    // Kopplingen: bara nyckeln bytte namn.
    const k = x.kopplingar["prod-1"]!;
    expect(k.variants.map((v) => [v.supplierVariantId, v.sku, v.wixVariantId, v.choices, v.landedCostSek, v.aosomSyncedQty])).toEqual([
      [ARTIKEL("v1"), SKU("v1"), "v1", { Mått: "120 × 60 cm" }, 317.4, 5],
      [ARTIKEL("v2"), SKU("v2"), "v2", { Mått: "160 × 60 cm" }, 317.4, 5],
    ]);
    // Bildtabellen följer valens nya id, och bekräftelsen är kvar.
    const nyaId = valIOption(optionen(p, "Mått")).map((c) => c.choiceId);
    expect((await x.fargbilder.lasForProdukt("prod-1")).map((r) => [r.choiceId, r.choiceName, r.filId, r.plats]).sort()).toEqual([
      [nyaId[0], "120 × 60 cm", "b1", "galleri"], [nyaId[1], "160 × 60 cm", "b9", "overflow"],
    ].sort());
    expect((await x.fargbilder.lasSkrivnaVal()).every((v) => v.bekraftad)).toBe(true);
    expect(svar.utfall[0].bildrader).toBe(2);
  });

  it("☠️ skrivkroppen: valen med namn, synligheten med, inget lager, och det nya valet utan gamla id", async () => {
    const x = butik({ produkt: { visible: false } });
    await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    const kropp = (patchar(x)[0].kropp as { product: Obj }).product;
    expect(kropp.visible).toBe(false);
    expect(x.produkter["prod-1"].visible).toBe(false);
    const o = (kropp.options as Obj[])[0];
    expect(o).toEqual({
      name: "Mått", optionRenderType: "TEXT_CHOICES",
      choicesSettings: { choices: [
        { choiceType: "CHOICE_TEXT", name: "120 × 60 cm", linkedMedia: [{ id: "b1" }, { id: "b2" }] },
        { choiceType: "CHOICE_TEXT", name: "160 × 60 cm", linkedMedia: [{ id: "b3" }] },
      ] },
    });
    const v = (kropp.variantsInfo as { variants: Obj[] }).variants;
    expect(v.map((y) => [y.id, y.sku, y.choices])).toEqual([
      ["v1", SKU("v1"), [{ optionChoiceNames: { optionName: "Mått", choiceName: "120 × 60 cm", renderType: "TEXT_CHOICES" } }]],
      ["v2", SKU("v2"), [{ optionChoiceNames: { optionName: "Mått", choiceName: "160 × 60 cm", renderType: "TEXT_CHOICES" } }]],
    ]);
    expect(v.map((y) => (y.revenueDetails as { cost: Obj }).cost)).toEqual([{ amount: KOSTNAD }, { amount: KOSTNAD }]);
  });

  it("☠️ en sida med färg och storlek: färgen följer med ordagrant, och bara storleken byter namn", async () => {
    const x = butik({
      axlar: [
        { namn: "Färg", sort: "SWATCH_CHOICES", val: [{ namn: "Svart", bilder: ["b1", "b2"] }, { namn: "Vit", bilder: ["b3"] }] },
        { namn: "Storlek", val: [{ namn: "120 × 60 cm" }, { namn: "160 × 60 cm" }] },
      ],
      varianter: [
        { id: "v1", val: { Färg: "Svart", Storlek: "120 × 60 cm" }, pris: "999" },
        { id: "v2", val: { Färg: "Svart", Storlek: "160 × 60 cm" }, pris: "1299" },
        { id: "v3", val: { Färg: "Vit", Storlek: "120 × 60 cm" }, pris: "999" },
      ],
      koppling: { supplier: "aosom", supplierProductId: `aosom:${ARTIKEL("v1")}` },
    });
    const fargFore = structuredClone(optionen(x.produkter["prod-1"], "Färg"));
    const svar = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    expect(svar.utfall[0]).toMatchObject({ status: "flyttad", andraAxlar: ["Färg"] });
    const p = x.produkter["prod-1"];
    expect((p.options as Obj[]).map((o) => o.name)).toEqual(["Färg", "Mått"]);
    expect(optionen(p, "Färg")).toEqual(fargFore);
    expect(platser(p)).toEqual([
      { Färg: "Svart", Mått: "120 × 60 cm" }, { Färg: "Svart", Mått: "160 × 60 cm" }, { Färg: "Vit", Mått: "120 × 60 cm" },
    ]);
    // Ordningen på nycklarna i kopplingen är densamma.
    expect(x.kopplingar["prod-1"]!.variants.map((v) => Object.entries(v.choices))).toEqual([
      [["Färg", "Svart"], ["Mått", "120 × 60 cm"]], [["Färg", "Svart"], ["Mått", "160 × 60 cm"]], [["Färg", "Vit"], ["Mått", "120 × 60 cm"]],
    ]);
  });

  it("läser om produkten tills skrivningen syns", async () => {
    const x = butik();
    x.b.slapande = 2;
    expect((await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true })).utfall[0].status).toBe("flyttad");
  });

  it.each<[string, keyof ReturnType<typeof butik>["b"], RegExp]>([
    ["varianterna får nya id", "nyaVariantId", /variant-id/],
    ["valens bilder tappas", "tappaBild", /kopplade bilder|bilden/],
    ["ett pris ändras", "andraPris", /price/],
    ["lagret rörs", "rorLager", /lagret/],
    ["ett utkast publiceras", "publicera", /visible/],
    ["Wix behåller det gamla namnet", "behallNamnet", /optionen/],
  ])("☠️ STOPP när %s: kopplingen skrivs inte, och resten av sidorna lämnas", async (_namn, fel, skal) => {
    const x = butik({ produkt: { visible: fel === "publicera" ? false : true } });
    x.produkter["prod-2"] = { ...structuredClone(x.produkter["prod-1"]), id: "prod-2" };
    x.kopplingar["prod-2"] = structuredClone(x.kopplingar["prod-1"]);
    (x.b as Record<string, unknown>)[fel] = true;
    const svar = await korStorlekTillMatt(["prod-1", "prod-2"], x.deps(), { apply: true });
    expect(svar.ok).toBe(false);
    expect(svar.utfall[0].status).toBe("avvikelse");
    expect(svar.utfall[0].avvikelser!.join(" ")).toMatch(skal);
    expect(svar.ejNadda).toEqual(["prod-2"]);
    expect(x.skrivna).toEqual([]);
    expect(patchar(x)).toHaveLength(1);
  });

  it("☠️ aldrig i ett synkfönster: ingenting skrivs och körningen stannar", async () => {
    for (const nu of ["2026-12-29T03:15:00Z", "2026-12-29T02:50:00Z"]) {
      const x = butik();
      const svar = await korStorlekTillMatt(["prod-1"], x.deps(new Date(nu)), { apply: true });
      expect(svar.ok).toBe(false);
      expect(svar.stoppad).toMatch(/synkfönstret/);
      expect(patchar(x)).toEqual([]);
    }
  });

  it("☠️ föll kopplingen efter Wix-skrivningen: omkörningen gör bara resten", async () => {
    const x = butik({ tabell: [{ choice: "120 × 60 cm", filId: "b1" }] });
    x.b.kopplingFaller = 1;
    const forst = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    expect(forst.ok).toBe(false);
    expect(forst.utfall[0].fel).toMatch(/kör om/);
    expect(platser(x.produkter["prod-1"])[0]).toEqual({ Mått: "120 × 60 cm" });
    expect(x.kopplingar["prod-1"]!.variants[0].choices).toEqual({ Storlek: "120 × 60 cm" });

    expect((await korStorlekTillMatt(["prod-1"], x.deps(), { apply: false })).utfall[0].status).toBe("halvgjord");
    const om = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    expect(om.ok).toBe(true);
    expect(om.utfall[0].status).toBe("flyttad");
    expect(patchar(x)).toHaveLength(1);
    expect(x.kopplingar["prod-1"]!.variants.map((v) => v.choices)).toEqual([{ Mått: "120 × 60 cm" }, { Mått: "160 × 60 cm" }]);
    const nyttId = valIOption(optionen(x.produkter["prod-1"], "Mått"))[0].choiceId;
    expect((await x.fargbilder.lasForProdukt("prod-1")).map((r) => r.choiceId)).toEqual([nyttId]);
  });

  it("☠️ föll bara bildtabellen: omkörningen lagar den, och skriver varken sidan eller kopplingen igen", async () => {
    const x = butik({ tabell: [{ choice: "160 × 60 cm", filId: "b3" }] });
    const d = x.deps();
    let faller = 1;
    const orig = d.fargbilder.bytValId.bind(x.fargbilder);
    d.fargbilder = { lasForProdukt: (id) => x.fargbilder.lasForProdukt(id), bytValId: async (id, k) => {
      if (faller-- > 0) throw new Error("tabellen svarade inte");
      return orig(id, k);
    } };
    expect((await korStorlekTillMatt(["prod-1"], d, { apply: true })).utfall[0].fel).toMatch(/kör om/);
    expect((await korStorlekTillMatt(["prod-1"], d, { apply: false })).utfall[0].status).toBe("halvgjord");
    const om = await korStorlekTillMatt(["prod-1"], d, { apply: true });
    expect(om.utfall[0]).toMatchObject({ status: "flyttad", bildrader: 1 });
    expect(patchar(x)).toHaveLength(1);
    expect(x.skrivna).toHaveLength(1);
    expect((await x.fargbilder.lasForProdukt("prod-1"))[0].choiceId).toBe(valIOption(optionen(x.produkter["prod-1"], "Mått"))[1].choiceId);
    expect((await korStorlekTillMatt(["prod-1"], d, { apply: true })).utfall[0].status).toBe("redan_flyttad");
  });

  it("☠️ ett svar utan fel är inget kvitto: kopplingen läses tillbaka", async () => {
    const x = butik();
    x.b.tappaKoppling = true;
    const svar = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    expect(svar.ok).toBe(false);
    expect(svar.utfall[0].fel).toMatch(/kopplingen läste inte tillbaka/);
  });

  it("☠️ föll skrivningen i Wix står sidan som förut", async () => {
    const x = butik();
    x.b.patchFaller = 1;
    const svar = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    expect(svar.ok).toBe(false);
    expect(svar.utfall[0].status).toBe("fel");
    expect(platser(x.produkter["prod-1"])[0]).toEqual({ Storlek: "120 × 60 cm" });
    expect(x.skrivna).toEqual([]);
  });

  it("en flyttad sida är klar: en omkörning skriver ingenting", async () => {
    const x = butik();
    await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    const svar = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    expect(svar.utfall[0].status).toBe("redan_flyttad");
    expect(patchar(x)).toHaveLength(1);
    expect(x.skrivna).toHaveLength(1);
  });

  it("platserna i listan räknas under körningen, också för sidor i samma körning", async () => {
    const x = butik({ iMatt: Array.from({ length: 997 }, (_, i) => `${i + 1} × 7 cm`) });
    x.produkter["prod-2"] = JSON.parse(JSON.stringify(x.produkter["prod-1"]).replaceAll("120 × 60 cm", "121 × 60 cm").replaceAll("160 × 60 cm", "161 × 60 cm").replaceAll('"prod-1"', '"prod-2"')) as Obj;
    x.kopplingar["prod-2"] = JSON.parse(JSON.stringify(x.kopplingar["prod-1"]).replaceAll("120 × 60 cm", "121 × 60 cm").replaceAll("160 × 60 cm", "161 × 60 cm")) as Koppling;
    const svar = await korStorlekTillMatt(["prod-1", "prod-2"], x.deps(), { apply: true });
    expect(svar.utfall.map((u) => u.status)).toEqual(["flyttad", "hinder"]);
    expect(svar.utfall[1].hinder!.join(" ")).toMatch(/999 av 1000/);
  });

  it("☠️ tillbaka: Mått blir Storlek igen, med samma kontroll", async () => {
    const x = butik({ tabell: [{ choice: "120 × 60 cm", filId: "b1" }] });
    const fore = structuredClone(x.produkter["prod-1"]);
    const kFore = structuredClone(x.kopplingar["prod-1"]);
    await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true });
    const svar = await korStorlekTillMatt(["prod-1"], x.deps(), { apply: true, tillbaka: true });
    expect(svar.ok).toBe(true);
    expect(svar.utfall[0]).toMatchObject({ status: "flyttad", fran: "Mått", till: "Storlek" });
    const p = x.produkter["prod-1"];
    expect(p.options).toEqual(fore.options);
    expect(p.variantsInfo).toEqual(fore.variantsInfo);
    expect(x.kopplingar["prod-1"]).toEqual(kFore);
    expect((await x.fargbilder.lasForProdukt("prod-1"))[0].choiceId).toBe(valIOption(optionen(fore, "Storlek"))[0].choiceId);
  });

  it("☠️ svaret bär aldrig en SKU, en kostnad eller ett artikelnummer", async () => {
    for (const apply of [false, true]) {
      const x = butik();
      const t = JSON.stringify(await korStorlekTillMatt(["prod-1"], x.deps(), { apply }));
      expect(t).not.toMatch(/XQTEST|XQART|317|cost/i);
    }
    const y = butik();
    y.b.andraPris = true;
    expect(JSON.stringify(await korStorlekTillMatt(["prod-1"], y.deps(), { apply: true }))).not.toMatch(/XQTEST|XQART|317/);
  });
});
