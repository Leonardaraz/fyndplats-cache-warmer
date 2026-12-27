import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rader: new Map<string, Record<string, unknown>>() }));
vi.mock("@/lib/db/wix-data-klient", () => ({
  hamta: vi.fn(async (kollektion: string, id: string) => db.rader.get(`${kollektion}/${id}`) ?? null),
  spara: vi.fn(async (kollektion: string, id: string, data: Record<string, unknown>) => {
    db.rader.set(`${kollektion}/${id}`, { ...data, _id: id });
  }),
}));

import { buildHeadroomReport, type WixCustomization } from "./prune-customizations";
import {
  HEADROOM_LARM_RAD,
  MinnesHeadroomLarmLager,
  WixHeadroomLarmLager,
  headroomLarm,
  larmaOmHeadroom,
  lasPoster,
  planeraHeadroomLarm,
  type HeadroomLarmpost,
  type Larmutfall,
} from "./headroom-larm";

const c = (name: string, choiceCount: number, renderType = "TEXT_CHOICES"): WixCustomization => ({
  id: name + renderType,
  name,
  renderType,
  customizationType: "PRODUCT_OPTION",
  choiceCount,
});
const rapport = (...listor: WixCustomization[]) => buildHeadroomReport(listor);
const post = (name: string, antal: number, renderType = "TEXT_CHOICES"): HeadroomLarmpost => ({
  name,
  renderType: renderType as HeadroomLarmpost["renderType"],
  antal,
});

afterEach(() => vi.restoreAllMocks());

describe("planeraHeadroomLarm", () => {
  it("☠️ en lista som når larmnivån larmas, och läget sparas bara om mejlet går", () => {
    const p = planeraHeadroomLarm(rapport(c("Storlek", 913), c("Färg", 522)), []);
    expect(p.rader.map((r) => [r.bucket.name, r.skal, r.forra])).toEqual([["Storlek", "forsta", null]]);
    expect(p.omSkickat).toEqual([post("Storlek", 913)]);
    expect(p.omInteSkickat).toEqual([]);
  });

  it("☠️ samma antal nästa vecka larmar inte, och nio fler inte heller", () => {
    expect(planeraHeadroomLarm(rapport(c("Storlek", 913)), [post("Storlek", 913)]).rader).toEqual([]);
    const p = planeraHeadroomLarm(rapport(c("Storlek", 922)), [post("Storlek", 913)]);
    expect(p.rader).toEqual([]);
    expect(p.omSkickat).toEqual([post("Storlek", 913)]);
    expect(p.omInteSkickat).toEqual([post("Storlek", 913)]);
  });

  it("tio fler än vid förra larmet larmar, med förra antalet", () => {
    const p = planeraHeadroomLarm(rapport(c("Storlek", 923)), [post("Storlek", 913)]);
    expect(p.rader.map((r) => [r.skal, r.forra])).toEqual([["vaxt", 913]]);
    expect(p.omSkickat).toEqual([post("Storlek", 923)]);
    expect(p.omInteSkickat).toEqual([post("Storlek", 913)]);
  });

  it("☠️ en full lista larmar varje gång", () => {
    const p = planeraHeadroomLarm(rapport(c("Storlek", 1000)), [post("Storlek", 1000)]);
    expect(p.rader.map((r) => r.skal)).toEqual(["full"]);
  });

  it("en lista under larmnivån glöms och larmar igen när den når dit", () => {
    const ner = planeraHeadroomLarm(rapport(c("Storlek", 880)), [post("Storlek", 913)]);
    expect(ner.rader).toEqual([]);
    expect(ner.omSkickat).toEqual([]);
    expect(ner.omInteSkickat).toEqual([]);
    const upp = planeraHeadroomLarm(rapport(c("Storlek", 901)), ner.omInteSkickat);
    expect(upp.rader.map((r) => r.skal)).toEqual(["forsta"]);
  });

  it("bara listan med något nytt får nytt antal i läget", () => {
    const p = planeraHeadroomLarm(rapport(c("Storlek", 940), c("Längd", 905)), [post("Storlek", 913), post("Längd", 900)]);
    expect(p.rader.map((r) => r.bucket.name)).toEqual(["Storlek"]);
    expect(p.omSkickat).toEqual([post("Storlek", 940), post("Längd", 900)]);
  });

  it("text och färgrutor med samma namn är två listor", () => {
    const p = planeraHeadroomLarm(rapport(c("Färg", 950, "SWATCH_CHOICES"), c("Färg", 950)), [post("Färg", 950)]);
    expect(p.rader.map((r) => r.bucket.renderType)).toEqual(["SWATCH_CHOICES"]);
  });
});

describe("headroomLarm (mejlet)", () => {
  it("☠️ bara listnamn och antal, och inget mejl utan något nytt", () => {
    const r = rapport(
      { ...c("Storlek", 913), choices: [{ choiceId: "x", name: "hemligt mått 123 x 45 cm" }] },
      c("Färg", 522),
    );
    const larm = headroomLarm(r, planeraHeadroomLarm(r, []).rader)!;
    expect(larm.amne).toBe("Wix vallista nära taket: Storlek 913 av 1000");
    expect(larm.text).toContain("Storlek (text): 913 av 1000 val, 87 kvar");
    expect(larm.text).not.toContain("Färg");
    expect(larm.text).not.toContain("hemligt");
    expect(larm.text).toContain("minst 10 val till");
    expect(larm.text).toContain("docs/claude/49-valtaket.md");
    expect(headroomLarm(r, [])).toBeNull();
  });

  it("säger hur många fler sedan förra larmet", () => {
    const r = rapport(c("Storlek", 925));
    const larm = headroomLarm(r, planeraHeadroomLarm(r, [post("Storlek", 913)]).rader)!;
    expect(larm.text).toContain("Storlek (text): 925 av 1000 val, 75 kvar (12 fler än vid förra larmet)");
  });

  it("säger när en lista är full, också i ämnet", () => {
    const r = rapport(c("Storlek", 1000));
    const larm = headroomLarm(r, planeraHeadroomLarm(r, []).rader)!;
    expect(larm.amne).toBe("Wix vallista full: Storlek 1000 av 1000");
    expect(larm.text).toContain("0 kvar – full, nya produkter som behöver ett nytt värde här hoppas över");
  });
});

describe("larmaOmHeadroom", () => {
  const skickare = (svar: Larmutfall = "skickat") => {
    const amnen: string[] = [];
    const skicka = vi.fn(async (amne: string) => {
      amnen.push(amne);
      return svar;
    });
    return { amnen, skicka };
  };

  it("☠️ en vecka utan något nytt ger inget mejl och ingen skrivning", async () => {
    const lager = new MinnesHeadroomLarmLager();
    const s = skickare();
    expect((await larmaOmHeadroom(rapport(c("Storlek", 913)), { lager, skicka: s.skicka })).larm).toBe("skickat");
    expect(lager.poster).toEqual([post("Storlek", 913)]);
    const spara = vi.spyOn(lager, "spara");
    const andra = await larmaOmHeadroom(rapport(c("Storlek", 915)), { lager, skicka: s.skicka });
    expect(andra).toEqual({ larm: "inget", rader: [] });
    expect(s.amnen).toHaveLength(1);
    expect(spara).not.toHaveBeenCalled();
    // Tio fler än vid förra larmet: ett nytt mejl, och läget följer med.
    expect((await larmaOmHeadroom(rapport(c("Storlek", 923)), { lager, skicka: s.skicka })).larm).toBe("skickat");
    expect(lager.poster).toEqual([post("Storlek", 923)]);
  });

  it("☠️ ett mejl som inte gick flyttar inte läget, så nästa körning försöker igen", async () => {
    const lager = new MinnesHeadroomLarmLager();
    for (const svar of ["fel", "ingen_adress"] as const) {
      const r = await larmaOmHeadroom(rapport(c("Storlek", 913)), { lager, skicka: skickare(svar).skicka });
      expect(r.larm).toBe(svar);
      expect(lager.poster).toEqual([]);
    }
    expect((await larmaOmHeadroom(rapport(c("Storlek", 913)), { lager, skicka: skickare().skicka })).larm).toBe("skickat");
    expect(lager.poster).toEqual([post("Storlek", 913)]);
  });

  it("ett mejl som kastar räknas som fel", async () => {
    const lager = new MinnesHeadroomLarmLager();
    const r = await larmaOmHeadroom(rapport(c("Storlek", 913)), {
      lager,
      skicka: async () => {
        throw new Error("nere");
      },
    });
    expect(r.larm).toBe("fel");
    expect(lager.poster).toEqual([]);
  });

  it("☠️ går läget inte att läsa larmas listan som första gången, och ingen gissning skrivs över raden", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const trasigt = {
      las: vi.fn(async (): Promise<HeadroomLarmpost[]> => {
        throw new Error("WDE0028");
      }),
      spara: vi.fn(async () => {}),
    };
    const skickat = await larmaOmHeadroom(rapport(c("Storlek", 913)), { lager: trasigt, skicka: skickare().skicka });
    expect(skickat.larm).toBe("skickat");
    expect(trasigt.spara).toHaveBeenCalledWith([post("Storlek", 913)]);
    trasigt.spara.mockClear();
    const fel = await larmaOmHeadroom(rapport(c("Storlek", 913)), { lager: trasigt, skicka: skickare("fel").skicka });
    expect(fel.larm).toBe("fel");
    expect(trasigt.spara).not.toHaveBeenCalled();
  });

  it("ett läge som inte går att spara fäller inte rapporten", async () => {
    const fel = vi.spyOn(console, "error").mockImplementation(() => {});
    const lager = {
      las: async (): Promise<HeadroomLarmpost[]> => [],
      spara: async () => {
        throw new Error("nere");
      },
    };
    await expect(larmaOmHeadroom(rapport(c("Storlek", 913)), { lager, skicka: skickare().skicka })).resolves.toMatchObject({
      larm: "skickat",
    });
    expect(fel).toHaveBeenCalledOnce();
  });

  it("en lista som sjunker under larmnivån tas bort ur läget", async () => {
    const lager = new MinnesHeadroomLarmLager();
    lager.poster = [post("Storlek", 913)];
    expect((await larmaOmHeadroom(rapport(c("Storlek", 880)), { lager, skicka: skickare().skicka })).larm).toBe("inget");
    expect(lager.poster).toEqual([]);
  });
});

describe("läget i Wix", () => {
  beforeEach(() => db.rader.clear());

  it("är raden \"vallistor\" i FyndplatsSyncMarkor", async () => {
    const lager = new WixHeadroomLarmLager();
    expect(await lager.las()).toEqual([]);
    await lager.spara([post("Storlek", 913)]);
    const rad = db.rader.get(`FyndplatsSyncMarkor/${HEADROOM_LARM_RAD}`);
    expect(rad?.larmade).toEqual([post("Storlek", 913)]);
    expect(typeof rad?.at).toBe("string");
    expect(await lager.las()).toEqual([post("Storlek", 913)]);
  });

  it("hoppar över poster som inte går att lita på", () => {
    expect(lasPoster(null)).toEqual([]);
    expect(lasPoster({})).toEqual([]);
    expect(
      lasPoster([post("Storlek", 913), { name: "Färg" }, { name: "Mått", renderType: "TEXT_CHOICES", antal: "12" }, null]),
    ).toEqual([post("Storlek", 913)]);
  });
});
