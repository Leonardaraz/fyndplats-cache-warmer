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
    produkter: async (vagar) => new Map<string, Svenskvara | null>(vagar.map((vag) => [vag, { id: vag, slug: `vara-${vag[0]}` }])),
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
    const d = deps({ produkter: async (vagar) => new Map(vagar.map((vag) => [vag, null])), byggda: async () => [{ id: ID(1), textId: "n_11111111", byggd: "2026-12-01T00:00:00Z" }] });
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

  it("lägger tillverkarens betyg på raden, och behåller det förra när läsningen faller", async () => {
    const d = deps({ karakterer: async (ids) => new Map(ids.filter((id) => id === ID(1)).map((id) => [id, { snit: 4.2, antal: 31 }])) });
    await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(d.sparade.find((r) => r._id === ID(1))!.karakter).toEqual({ snit: 4.2, antal: 31 });
    expect(d.sparade.find((r) => r._id === ID(2))).not.toHaveProperty("karakter");
    const f = deps({
      byggda: async () => [{ id: ID(1), textId: "n_11111111", byggd: "2026-12-01T00:00:00Z", karakter: { snit: 4.1, antal: 30 } }],
      karakterer: async () => Promise.reject(new Error("Wix svarade 500")),
    });
    const svar = await korLandvaror({ dryRun: false, budgetMs: 1000 }, f);
    expect(f.sparade.find((r) => r._id === ID(1))!.karakter).toEqual({ snit: 4.1, antal: 30 });
    expect(svar).toMatchObject({ sparade: 2, fel: 1 });
  });

  it("lägger frågan om stickproppen på varor som ansluts till vägguttaget, och bara på dem", async () => {
    const natfraga: [string, string] = ["Passer stikket?", "Ja, med en adapter."];
    const las: LandvarorDeps["las"] = async (ids) => ids.map((id) => ({ _id: id, markup: text(Number(id[2])), kategori: "x", ordning: 1, el: true }));
    const med = async (plainDescription: string, over: Partial<LandvarorDeps> = {}) => {
      const d = deps({ las, natfraga, produkter: async (vagar) => new Map(vagar.map((vag) => [vag, { id: vag, slug: `vara-${vag[0]}`, plainDescription }])), ...over });
      await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
      return d.sparade[0].text.fragor;
    };
    for (const t of ["<li>Spänning: 230 V</li>", "Drivs med 220–240 V, 50 Hz", "Ansluts till 230V", "Går på 12 V i bilen och 230 V hemma"]) expect(await med(t), t).toEqual([natfraga]);
    // Batteri, bilens 12 V och en växelriktare som själv lämnar 230 V har ingen stickpropp.
    for (const t of ["Drivs med 12 V", "Omvandlar 12 V likström till 230 V växelström", "Väger 230 kg", "Ingång 12 V DC, utgång 230 V AC", "12 V DC in och 230 V AC ut", "Omvandlar 12 V DC till ren 230 V AC"]) expect(await med(t), t).toEqual([]);
    expect(await med("Spänning: 230 V", { las: async (ids) => (await las(ids)).map((r) => ({ ...r, el: false })) })).toEqual([]);
    expect(await med("Spänning: 230 V", { natfraga: undefined })).toEqual([]);
    // En vara som en elektriker ska koppla in har ingen stickpropp att fråga om.
    const fast: LandvarorDeps["las"] = async (ids) => (await las(ids)).map((r) => ({ ...r, markup: `${r.markup}\nk Skal tilsluttes af en autoriseret elinstallatør.` }));
    expect(await med("Spänning: 230 V", { las: fast })).toEqual([]);
    // En taklampa sitter i taket och kopplas till lamputtaget, så den har ingen stickpropp heller.
    const tak: LandvarorDeps["las"] = async (ids) => (await las(ids)).map((r) => ({ ...r, markup: `${r.markup}\nk Sluk for strømmen, før du sætter lampen op.` }));
    expect(await med("Spänning: 220–240 V", { las: tak })).toEqual([]);
  });

  it("märker varor med el, så att prisjobbet kan stoppa dem", async () => {
    const d = deps({ las: async (ids) => ids.map((id) => ({ _id: id, markup: text(Number(id[2])), kategori: "x", ordning: 1, el: id.startsWith("n_1") })) });
    await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(d.sparade.map((r) => [r._id[0], r.el])).toEqual(expect.arrayContaining([["1", true], ["2", undefined]]));
  });

  it("märker varor som ska ha energimärke, så att prisjobbet kan stoppa dem", async () => {
    const d = deps({ las: async (ids) => ids.map((id) => ({ _id: id, markup: text(Number(id[2])), kategori: "x", ordning: 1, energi: id.startsWith("n_1") })) });
    await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(d.sparade.map((r) => [r._id[0], r.energi])).toEqual(expect.arrayContaining([["1", true], ["2", undefined]]));
  });

  it("märker varor som väntar på ett besked, så att prisjobbet kan stoppa dem", async () => {
    const d = deps({ las: async (ids) => ids.map((id) => ({ _id: id, markup: text(Number(id[2])), kategori: "x", ordning: 1, vantar: id.startsWith("n_1") })) });
    await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(d.sparade.map((r) => [r._id[0], r.vantar])).toEqual(expect.arrayContaining([["1", true], ["2", undefined]]));
  });

  it("en vara som inte gick att läsa stoppar inte de andra, och stängs inte", async () => {
    const byggda = async () => [{ id: ID(1), textId: "n_11111111", byggd: "2026-12-01T00:00:00Z" }];
    const d = deps({ byggda, produkter: async (vagar) => new Map(vagar.filter((vag) => vag !== ID(1)).map((vag) => [vag, { id: vag, slug: "x" }])) });
    const svar = await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(svar).toMatchObject({ sparade: 1, fel: 1, saknas: 0, stangda: 0 });
    expect(d.stang).not.toHaveBeenCalled();
  });

  it("☠️ faller hela läsningen stängs ingenting, och nästa grupp försöks ändå", async () => {
    let grupp = 0;
    const d = deps({
      texter: async () => Array.from({ length: 150 }, (_, i) => ({ id: `n_1${String(i).padStart(7, "0")}`, andrad: "2027-01-01T00:00:00Z" })),
      helaId: async (korta) => new Map(korta.map((k) => [k, `${k}-hela`])),
      byggda: async () => [{ id: "10000000-hela", textId: "n_10000000", byggd: "2026-12-01T00:00:00Z" }],
      produkter: async (vagar) => {
        if (!grupp++) throw new Error("nätet");
        return new Map(vagar.map((vag) => [vag, { id: vag, slug: vag }]));
      },
    });
    const svar = await korLandvaror({ dryRun: false, budgetMs: 1000 }, d);
    expect(svar).toMatchObject({ byggda: 50, sparade: 50, fel: 100, saknas: 0, stangda: 0 });
    expect(d.stang).not.toHaveBeenCalled();
  });

  it("slutar när tiden är ute och säger hur många som är kvar", async () => {
    let t = T0;
    const d = deps({ nu: () => (t += 600), las: async (ids) => ids.map((id) => ({ _id: id, markup: text(Number(id[2])), kategori: "x", ordning: 1 })), texter: async () => Array.from({ length: 300 }, (_, i) => ({ id: `n_1${String(i).padStart(7, "0")}`, andrad: null })) });
    const svar = await korLandvaror({ dryRun: true, budgetMs: 1000 }, d);
    expect(svar.kvar).toBeGreaterThan(0);
    expect(svar.byggda + svar.kvar).toBe(300);
  });
});
