import { describe, expect, it } from "vitest";
import { hinderFor, kontrollera, korValordning, planeraAxel, type ValordningDeps } from "./valordning-kor";
import type { WixAnrop } from "../polish/skrivplan";

type Obj = Record<string, unknown>;

// Syntetiska SKU:er och kostnader. Svaret får aldrig bära dem (publik logg).
const SKU = (n: string) => `FP-XQTEST-${n}`;
const KOSTNAD = "317.40";

/** En produkt med storlekarna i fel ordning och en färg. Bilder på färgen. */
function produkt(over: Obj = {}): Obj {
  const val = (option: string, namn: string, choiceId: string) => ({
    optionChoiceIds: { optionId: `opt-${option}`, choiceId },
    optionChoiceNames: { optionName: option, choiceName: namn, renderType: option === "Färg" ? "SWATCH_CHOICES" : "TEXT_CHOICES" },
  });
  const variant = (id: string, storlek: string, sid: string, farg: string, fid: string, pris: string, bild: string) => ({
    id,
    visible: true,
    sku: SKU(id),
    barcode: null,
    price: { actualPrice: { amount: pris }, compareAtPrice: { amount: String(Number(pris) + 100) } },
    revenueDetails: { cost: { amount: KOSTNAD }, profit: { amount: "1" }, profitMargin: 1 },
    physicalProperties: {},
    choices: [val("Färg", farg, fid), val("Storlek", storlek, sid)],
    media: { id: bild },
  });
  return {
    id: "prod-1",
    revision: "7",
    name: "Hundbur i stål",
    slug: "hundbur-i-stal",
    visible: true,
    plainDescription: "<p>En bur.</p>",
    media: { main: { id: "bild-main" }, itemsInfo: { items: [{ id: "bild-main" }, { id: "bild-svart" }, { id: "bild-gra" }] } },
    options: [
      {
        id: "opt-Färg",
        name: "Färg",
        optionRenderType: "SWATCH_CHOICES",
        choicesSettings: { choices: [
          { choiceId: "f-gra", name: "Grå", choiceType: "ONE_COLOR", colorCode: "#888888", linkedMedia: [{ id: "bild-gra" }] },
          { choiceId: "f-svart", name: "Svart", choiceType: "ONE_COLOR", colorCode: "#000000", linkedMedia: [{ id: "bild-svart" }] },
        ] },
      },
      {
        id: "opt-Storlek",
        name: "Storlek",
        optionRenderType: "TEXT_CHOICES",
        choicesSettings: { choices: [
          { choiceId: "s-120", name: "120 cm", choiceType: "CHOICE_TEXT" },
          { choiceId: "s-60", name: "60 cm", choiceType: "CHOICE_TEXT" },
          { choiceId: "s-90", name: "90 cm", choiceType: "CHOICE_TEXT" },
        ] },
      },
    ],
    variantsInfo: { variants: [
      variant("v1", "120 cm", "s-120", "Grå", "f-gra", "1299", "bild-gra"),
      variant("v2", "60 cm", "s-60", "Grå", "f-gra", "699", "bild-gra"),
      variant("v3", "90 cm", "s-90", "Svart", "f-svart", "999", "bild-svart"),
    ] },
    ...over,
  };
}

type Beteende = {
  /** Wix behåller den gamla valordningen. */
  ignoreraOrdning?: boolean;
  /** Wix tappar ett vals kopplade bilder. */
  tappaBild?: boolean;
  /** Wix ändrar ett pris. */
  andraPris?: boolean;
  /** Wix rör lagret. */
  rorLager?: boolean;
  /** Första omläsningen efter skrivningen visar produkten före. */
  slapande?: number;
  /** Kostnadsfältet nekas (403). */
  nekaKostnad?: boolean;
};

function fejkWix(produkter: Record<string, Obj>, b: Beteende = {}) {
  const lager: Record<string, Obj[]> = {};
  for (const [id, p] of Object.entries(produkter)) {
    lager[id] = ((p.variantsInfo as { variants: Obj[] }).variants).map((v, i) => ({
      id: `inv-${String(v.id)}`, variantId: v.id, productId: id, quantity: 10 + i, trackQuantity: true, availabilityStatus: "IN_STOCK", revision: "3",
    }));
  }
  const anrop: { metod: string; sokvag: string; kropp?: unknown }[] = [];
  let slapande = b.slapande ?? 0;
  const gamla: Record<string, Obj> = {};
  const idAv = (s: string) => decodeURIComponent(s.split("?")[0].split("/").pop()!);
  const wix: WixAnrop = async (metod, sokvag, kropp) => {
    anrop.push({ metod, sokvag, kropp });
    if (metod === "GET" && sokvag.startsWith("/stores/v3/products/")) {
      if (b.nekaKostnad && sokvag.includes("MERCHANT_DATA")) throw new Error("Wix 403: NO_PERMISSION_TO_READ_MERCHANT_DATA");
      const id = idAv(sokvag);
      if (slapande > 0 && gamla[id]) {
        slapande--;
        return { product: structuredClone(gamla[id]) };
      }
      const p = produkter[id];
      if (!p) throw new Error("Wix 404: finns inte");
      return { product: structuredClone(p) };
    }
    if (metod === "POST" && sokvag === "/stores/v3/inventory-items/query") {
      const q = (kropp as { query: { filter?: { productId: string } } }).query;
      return { inventoryItems: structuredClone(lager[q.filter!.productId] ?? []), pagingMetadata: { hasNext: false } };
    }
    if (metod === "PATCH" && sokvag.startsWith("/stores/v3/products-with-inventory/")) {
      const id = idAv(sokvag);
      const p = produkter[id];
      gamla[id] = structuredClone(p);
      const k = (kropp as { product: Obj }).product;
      if (k.revision !== p.revision) throw new Error("Wix 409: revisionen stämmer inte");
      const nya = structuredClone(k.options) as Obj[];
      if (!b.ignoreraOrdning) p.options = nya;
      if (b.tappaBild) {
        const val = ((p.options as Obj[])[0].choicesSettings as { choices: Obj[] }).choices;
        delete val[0].linkedMedia;
      }
      const skickade = ((k.variantsInfo as Obj).variants as Obj[]);
      const fore = (p.variantsInfo as { variants: Obj[] }).variants;
      p.variantsInfo = {
        variants: skickade.map((v) => {
          if (v.inventoryItem !== undefined) throw new Error("testet: inventoryItem får inte skickas");
          if ((v.choices as Obj[]).some((c) => c.optionChoiceIds)) throw new Error("testet: valen ska skickas med namn");
          const gammal = fore.find((x) => x.id === v.id)!;
          // Som Wix: det som skickas sparas, också ett tomt physicalProperties där fältet saknades.
          const ut = { ...structuredClone(gammal), price: structuredClone(v.price), sku: v.sku, visible: v.visible, physicalProperties: structuredClone(v.physicalProperties) };
          if (b.andraPris && v.id === "v2") ut.price = { ...(ut.price as Obj), actualPrice: { amount: "1" } };
          return ut;
        }),
      };
      if (b.rorLager) (lager[id][0] as Obj).revision = "4";
      p.revision = String(Number(p.revision) + 1);
      p.updatedDate = "2026-12-09T20:00:00Z";
      // Wix räknar upp händelseräknaren vid varje skrivning (mätt 2026-12-09).
      p.entityEventSequence = String(Number(p.entityEventSequence ?? "44") + 1);
      return { product: structuredClone(p) };
    }
    throw new Error(`oväntat anrop ${metod} ${sokvag}`);
  };
  return { wix, anrop, lager };
}

/** Halv tolv en lördag: utanför båda synkfönstren. */
const UTANFOR = new Date("2026-11-07T11:35:00Z");

function deps(w: ReturnType<typeof fejkWix>, now = UTANFOR): ValordningDeps {
  return { wix: w.wix, now: () => now, vanta: async () => {} };
}

const valordning = (p: Obj, axel: string) =>
  (((p.options as Obj[]).find((o) => o.name === axel)!.choicesSettings) as { choices: Obj[] }).choices;
const patchar = (w: ReturnType<typeof fejkWix>) => w.anrop.filter((a) => a.metod === "PATCH");

describe("valordning — planen per option", () => {
  it("storlekar i fel ordning sorteras, färgen rörs aldrig", () => {
    const p = produkt();
    const [farg, storlek] = (p.options as Obj[]).map(planeraAxel);
    expect(farg.beslut).toBe("farg");
    expect(storlek).toEqual({ axel: "Storlek", fore: ["120 cm", "60 cm", "90 cm"], efter: ["60 cm", "90 cm", "120 cm"], beslut: "sorteras" });
  });

  it("ett val som inte är ett mått lämnar optionen orörd", () => {
    const o = { name: "Storlek", choicesSettings: { choices: [{ name: "61 cm" }, { name: "15 och 30 cm" }] } };
    expect(planeraAxel(o).beslut).toBe("orord");
  });

  it("en färgaxel med textval rörs inte heller", () => {
    const o = { name: "Färg", optionRenderType: "TEXT_CHOICES", choicesSettings: { choices: [{ name: "120 cm" }, { name: "60 cm" }] } };
    expect(planeraAxel(o).beslut).toBe("farg");
  });

  it("hinder: två val med samma namn, och en variantbild som redan avviker", () => {
    const p = produkt();
    valordning(p, "Storlek")[1].name = "120 cm";
    expect(hinderFor(p).join(" ")).toMatch(/samma namn/);
    const q = produkt();
    ((q.variantsInfo as { variants: Obj[] }).variants[2]).media = { id: "bild-main" };
    expect(hinderFor(q).join(" ")).toMatch(/variantbild/);
    expect(hinderFor(produkt())).toEqual([]);
  });
});

describe("valordning — körningen", () => {
  it("torrkörning är default och skriver ingenting", async () => {
    const w = fejkWix({ "prod-1": produkt() });
    const svar = await korValordning(["prod-1"], deps(w), { apply: false });
    expect(svar.ok).toBe(true);
    expect(svar.utfall[0].status).toBe("skulle_sorteras");
    expect(patchar(w)).toHaveLength(0);
  });

  it("☠️ sorterar storlekarna och ändrar ingenting annat — id, bilder, priser, kostnad och lager står still", async () => {
    const produkter = { "prod-1": produkt() };
    const fore = structuredClone(produkter["prod-1"]);
    const w = fejkWix(produkter);
    const lagerFore = structuredClone(w.lager["prod-1"]);
    const svar = await korValordning(["prod-1"], deps(w), { apply: true });
    expect(svar.ok).toBe(true);
    expect(svar.utfall[0].status).toBe("sorterad");
    const p = produkter["prod-1"];
    expect(valordning(p, "Storlek").map((c) => c.name)).toEqual(["60 cm", "90 cm", "120 cm"]);
    expect(valordning(p, "Storlek").map((c) => c.choiceId)).toEqual(["s-60", "s-90", "s-120"]);
    // Färgen orörd, med sina bilder.
    expect(valordning(p, "Färg")).toEqual(valordning(fore, "Färg"));
    // Varianterna: samma pris, SKU, kostnad och bild.
    const v = (x: Obj) => (x.variantsInfo as { variants: Obj[] }).variants.map((y) => [y.id, y.sku, y.price, y.revenueDetails, y.media]);
    expect(v(p)).toEqual(v(fore));
    expect(w.lager["prod-1"]).toEqual(lagerFore);
    // Skrivningen: variantbildens recept, med kostnad och synlighet.
    const kropp = patchar(w)[0].kropp as { product: Obj };
    expect(kropp.product.visible).toBe(true);
    expect(((kropp.product.variantsInfo as Obj).variants as Obj[])[0].revenueDetails).toEqual({ cost: { amount: KOSTNAD } });
  });

  it("☠️ ett utkast förblir ett utkast", async () => {
    const produkter = { "prod-1": produkt({ visible: false }) };
    const w = fejkWix(produkter);
    const svar = await korValordning(["prod-1"], deps(w), { apply: true });
    expect(svar.utfall[0].status).toBe("sorterad");
    expect((patchar(w)[0].kropp as { product: Obj }).product.visible).toBe(false);
    expect(produkter["prod-1"].visible).toBe(false);
  });

  it("☠️ ett utkast vars varianter saknar physicalProperties sorteras ändå (ed5bc697)", async () => {
    const p = produkt({ visible: false });
    for (const v of (p.variantsInfo as { variants: Obj[] }).variants) delete v.physicalProperties;
    const produkter = { "prod-1": p };
    const w = fejkWix(produkter);
    const svar = await korValordning(["prod-1"], deps(w), { apply: true });
    expect(svar.ok).toBe(true);
    expect(svar.utfall[0].status).toBe("sorterad");
    expect(produkter["prod-1"].visible).toBe(false);
    expect(((produkter["prod-1"].variantsInfo as { variants: Obj[] }).variants[0]).physicalProperties).toEqual({});
  });

  it("en sida som redan står rätt skrivs inte", async () => {
    const p = produkt();
    const val = valordning(p, "Storlek");
    (p.options as Obj[])[1] = { ...(p.options as Obj[])[1], choicesSettings: { choices: [val[1], val[2], val[0]] } };
    const w = fejkWix({ "prod-1": p });
    const svar = await korValordning(["prod-1"], deps(w), { apply: true });
    expect(svar.utfall[0].status).toBe("redan_ratt");
    expect(patchar(w)).toHaveLength(0);
  });

  it("☠️ inget skrivs i Aosoms synkfönster eller VEVOR-synkens minuter", async () => {
    for (const nu of [new Date("2026-11-07T12:20:00Z"), new Date("2026-11-07T10:50:00Z")]) {
      const w = fejkWix({ "prod-1": produkt(), "prod-2": produkt({ id: "prod-2" }) });
      const svar = await korValordning(["prod-1", "prod-2"], deps(w, nu), { apply: true });
      expect(svar.ok).toBe(false);
      expect(svar.stoppad).toMatch(/synkfönstret/);
      expect(svar.ejNadda).toEqual(["prod-2"]);
      expect(patchar(w)).toHaveLength(0);
    }
  });

  it("☠️ nekas varukostnaden skrivs ingenting", async () => {
    const w = fejkWix({ "prod-1": produkt() }, { nekaKostnad: true });
    const svar = await korValordning(["prod-1"], deps(w), { apply: true });
    expect(svar.ok).toBe(false);
    expect(svar.utfall[0].status).toBe("fel");
    expect(patchar(w)).toHaveLength(0);
  });

  it("☠️ behåller Wix den gamla ordningen stannar körningen, och nästa produkt rörs inte", async () => {
    const w = fejkWix({ "prod-1": produkt(), "prod-2": produkt({ id: "prod-2" }) }, { ignoreraOrdning: true });
    const svar = await korValordning(["prod-1", "prod-2"], deps(w), { apply: true });
    expect(svar.ok).toBe(false);
    expect(svar.utfall[0].status).toBe("avvikelse");
    expect(svar.utfall[0].avvikelser!.join(" ")).toMatch(/fel ordning/);
    expect(svar.ejNadda).toEqual(["prod-2"]);
    expect(patchar(w)).toHaveLength(1);
  });

  it("☠️ ett tappat vals bild, ett ändrat pris och ett rört lager fälls var för sig", async () => {
    for (const [b, monster] of [
      [{ tappaBild: true }, /valen i Färg ändrades/],
      [{ andraPris: true }, /variant v2: price ändrades/],
      [{ rorLager: true }, /lagret/],
    ] as const) {
      const w = fejkWix({ "prod-1": produkt() }, b);
      const svar = await korValordning(["prod-1"], deps(w), { apply: true });
      expect(svar.ok).toBe(false);
      expect(svar.utfall[0].status).toBe("avvikelse");
      expect(svar.utfall[0].avvikelser!.join(" ")).toMatch(monster);
    }
  });

  it("en läsning som släpar efter skrivningen läses om", async () => {
    const w = fejkWix({ "prod-1": produkt() }, { slapande: 2 });
    const svar = await korValordning(["prod-1"], deps(w), { apply: true });
    expect(svar.ok).toBe(true);
    expect(svar.utfall[0].status).toBe("sorterad");
  });

  it("☠️ svaret bär aldrig en SKU eller en kostnad — inte heller vid en avvikelse", async () => {
    for (const b of [{}, { andraPris: true }]) {
      const w = fejkWix({ "prod-1": produkt() }, b);
      const text = JSON.stringify(await korValordning(["prod-1"], deps(w), { apply: true }));
      expect(text).not.toMatch(/XQTEST/);
      expect(text).not.toContain(KOSTNAD);
      expect(text).not.toMatch(/"1299"|"699"/);
    }
  });

  it("flera produkter: var och en planeras för sig", async () => {
    const enkel = produkt({ id: "prod-2", options: [], variantsInfo: { variants: [] } });
    const w = fejkWix({ "prod-1": produkt(), "prod-2": enkel });
    const svar = await korValordning(["prod-1", "prod-2", "prod-1"], deps(w), { apply: true });
    expect(svar.ok).toBe(true);
    expect(svar.utfall.map((u) => [u.productId, u.status])).toEqual([["prod-1", "sorterad"], ["prod-2", "inget_att_sortera"]]);
  });
});

describe("valordning — kontrollen", () => {
  it("bara den planerade ordningen är tillåten", () => {
    const fore = produkt();
    const axlar = (fore.options as Obj[]).map(planeraAxel);
    const efter = structuredClone(fore);
    const val = valordning(efter, "Storlek");
    (efter.options as Obj[])[1] = { ...(efter.options as Obj[])[1], choicesSettings: { choices: [val[1], val[2], val[0]] } };
    efter.revision = "8";
    expect(kontrollera({ produkt: fore, lager: [] }, { produkt: efter, lager: [] }, axlar)).toEqual([]);
    // En annan ordning än den planerade fälls.
    (efter.options as Obj[])[1] = { ...(efter.options as Obj[])[1], choicesSettings: { choices: [val[2], val[1], val[0]] } };
    expect(kontrollera({ produkt: fore, lager: [] }, { produkt: efter, lager: [] }, axlar).join(" ")).toMatch(/fel ordning/);
  });

  it("revisionen, tidsstämpeln och händelseräknaren får gå fram", () => {
    const fore: Obj = { ...produkt(), entityEventSequence: "44", updatedDate: "2026-12-09T20:00:00Z" };
    const axlar = (fore.options as Obj[]).map(planeraAxel);
    const efter = { ...structuredClone(fore), revision: "8", entityEventSequence: "45", updatedDate: "2026-12-09T21:30:37Z" };
    expect(kontrollera({ produkt: fore, lager: [] }, { produkt: efter, lager: [] }, axlar).join(" ")).not.toMatch(/produktens/);
  });

  it("☠️ ett saknat physicalProperties som blir tomt är ingen skillnad — men ett ändrat innehåll är det (utkastet ed5bc697)", () => {
    const fore = produkt();
    for (const v of (fore.variantsInfo as { variants: Obj[] }).variants) delete v.physicalProperties;
    // Ingen planerad ordning: här prövas bara variantens fält.
    const axlar: ReturnType<typeof planeraAxel>[] = [];
    const efter = structuredClone(fore);
    for (const v of (efter.variantsInfo as { variants: Obj[] }).variants) v.physicalProperties = {};
    expect(kontrollera({ produkt: fore, lager: [] }, { produkt: efter, lager: [] }, axlar)).toEqual([]);
    ((efter.variantsInfo as { variants: Obj[] }).variants[0]).physicalProperties = { weight: 2 };
    expect(kontrollera({ produkt: fore, lager: [] }, { produkt: efter, lager: [] }, axlar)).toEqual(["variant v1: physicalProperties ändrades"]);
    // Och ett innehåll som försvinner fälls också.
    const med = produkt();
    ((med.variantsInfo as { variants: Obj[] }).variants[0]).physicalProperties = { weight: 2 };
    const utan = structuredClone(med);
    delete ((utan.variantsInfo as { variants: Obj[] }).variants[0]).physicalProperties;
    expect(kontrollera({ produkt: med, lager: [] }, { produkt: utan, lager: [] }, axlar)).toEqual(["variant v1: physicalProperties ändrades"]);
  });

  it("ett ändrat namn, en ändrad beskrivning eller en ny bild på produkten fälls", () => {
    const fore = produkt();
    const axlar = (fore.options as Obj[]).map(planeraAxel);
    for (const [falt, varde] of [["name", "Annat"], ["plainDescription", "<p>x</p>"], ["media", { items: [] }]] as const) {
      const efter = { ...structuredClone(fore), [falt]: varde };
      expect(kontrollera({ produkt: fore, lager: [] }, { produkt: efter, lager: [] }, axlar)).toContain(`produktens ${falt} ändrades`);
    }
  });
});
