import { describe, expect, it, vi } from "vitest";
import type { Svenskvara } from "./bilder";
import { attBygga, korLandvaror, type LandvarorDeps, type Sparrad } from "./kor";

const T0 = Date.parse("2027-01-02T03:31:00Z");
const ID = (n: number) => `${String(n).repeat(8)}-2222-4333-8444-555555555555`;
const text = (n: number) => `#${String(n).repeat(8)}\nN Reol i stål nummer ${n}\nI Reol i stål til garage og kælder. Den er 80 cm bred og 180 cm høj.\n- Fem hylder: Plads til det hele.`;

describe("attBygga", () => {
  const texter = [{ id: "n_1", andrad: "2027-01-01T00:00:00Z" }, { id: "n_2", andrad: "2027-01-01T00:00:00Z" }, { id: "n_3", andrad: "2027-01-01T00:00:00Z" }];
  it("tar nya och ändrade texter först, sedan de som byggdes för längst sedan", () => {
    const byggda = [{ id: "a", textId: "n_2", byggd: "2026-12-31T00:00:00Z" }, { id: "b", textId: "n_3", byggd: "2027-01-01T06:00:00Z" }];
    expect(attBygga(texter, byggda, null, T0)).toEqual({ nya: ["n_1", "n_2"], gamla: [], borta: [] });
    expect(attBygga(texter, byggda, null, T0 + 48 * 3_600_000)).toEqual({ nya: ["n_1", "n_2"], gamla: ["n_3"], borta: [] });
  });
  it("bygger om allt när ordlistan har ändrats", () => {
    const byggda = texter.map((t, i) => ({ id: String(i), textId: t.id, byggd: "2027-01-01T06:00:00Z" }));
    expect(attBygga(texter, byggda, "2027-01-01T07:00:00Z", T0).nya).toHaveLength(3);
  });
  it("säger vilka rader som har mist sin text", () => {
    expect(attBygga([], [{ id: "a", textId: "n_9", byggd: "2027-01-01T06:00:00Z" }, { id: "b" }], null, T0).borta).toEqual(["a"]);
  });
});

function deps(over: Partial<LandvarorDeps> = {}): LandvarorDeps & { sparade: Sparrad[] } {
  const sparade: Sparrad[] = [];
  return {
    sparade,
    texter: async () => [1, 2].map((n) => ({ id: `n_${String(n).repeat(8)}`, andrad: "2027-01-01T00:00:00Z" })),
    las: async (ids) => ids.map((id) => ({ _id: id, markup: text(Number(id[2])), kategori: "garagereoler", ordning: 1 })),
    ordlista: async () => ({ ord: "", kort: "", andrad: null }),
    byggda: async () => [],
    helaId: async (korta) => new Map(korta.map((k) => [k, ID(Number(k[0]))])),
    produkt: async (vag): Promise<Svenskvara | null> => ({ id: vag, slug: `vara-${vag[0]}` }),
    spara: async (rader) => {
      sparade.push(...rader);
      return { sparade: rader.length, fel: [] };
    },
    stang: vi.fn(async () => undefined),
    nu: () => T0,
    ...over,
  };
}

describe("korLandvaror", () => {
  it("skriver ingenting i en torrkörning", async () => {
    const d = deps();
    const svar = await korLandvaror({ dryRun: true, budgetMs: 1000 }, d);
    expect(d.sparade).toHaveLength(0);
    expect(svar).toMatchObject({ texter: 2, byggda: 2, sparade: 0, fel: 0 });
  });

  it("sparar raden med textens id och tiden", async () => {
    const d = deps();
    await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(d.sparade.map((r) => r._id).sort()).toEqual([ID(1), ID(2)]);
    expect(d.sparade[0]).toMatchObject({ textId: expect.stringMatching(/^n_/), byggd: new Date(T0).toISOString() });
  });

  it("stänger raden när den svenska varan är borta, och räknar det inte som fel", async () => {
    const d = deps({ produkt: async () => null, byggda: async () => [{ id: ID(1), textId: "n_11111111", byggd: "2026-12-01T00:00:00Z" }] });
    const svar = await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(d.stang).toHaveBeenCalledWith([ID(1)]);
    expect(svar).toMatchObject({ saknas: 2, stangda: 1, fel: 0 });
  });

  it("låter en rad som dolts för hand vara dold", async () => {
    const d = deps({ byggda: async () => [{ id: ID(1), textId: "n_11111111", byggd: "2026-12-01T00:00:00Z", dold: true }] });
    await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(d.sparade.find((r) => r._id === ID(1))).toMatchObject({ dold: true, aktiv: false });
    expect(d.sparade.find((r) => r._id === ID(2))).toMatchObject({ aktiv: true });
  });

  it("märker varor med el, så att prisjobbet kan stoppa dem", async () => {
    const d = deps({ las: async (ids) => ids.map((id) => ({ _id: id, markup: text(Number(id[2])), kategori: "x", ordning: 1, el: id.startsWith("n_1") })) });
    await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(d.sparade.map((r) => [r._id[0], r.el])).toEqual(expect.arrayContaining([["1", true], ["2", undefined]]));
  });

  it("en vara som fäller stoppar inte de andra", async () => {
    const d = deps({ produkt: async (vag) => { if (vag === ID(1)) throw new Error("nätet"); return { id: vag, slug: "x" }; } });
    const svar = await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(svar).toMatchObject({ sparade: 1, fel: 1 });
  });

  it("slutar när tiden är ute och säger hur många som är kvar", async () => {
    let t = T0;
    const d = deps({ nu: () => (t += 600), las: async (ids) => ids.map((id) => ({ _id: id, markup: text(Number(id[2])), kategori: "x", ordning: 1 })), texter: async () => Array.from({ length: 300 }, (_, i) => ({ id: `n_1${String(i).padStart(7, "0")}`, andrad: null })) });
    const svar = await korLandvaror({ dryRun: true, budgetMs: 1000 }, d);
    expect(svar.kvar).toBeGreaterThan(0);
    expect(svar.byggda + svar.kvar).toBe(300);
  });
});
