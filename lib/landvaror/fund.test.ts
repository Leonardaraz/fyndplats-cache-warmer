import { describe, expect, it } from "vitest";
import type { Landsprisrad } from "../aosom/landspris";
import { ANTAL, korFund, medFundpriser, valjFund, type FundDeps, type Fundrad, type Fundvara } from "./fund";

const DAG = "2027-05-10";
/** 04:04 UTC den dagen, tre timmar före start i Danmark. */
const NU = Date.parse("2027-05-10T04:04:00Z");
const OPPNAD = "2027-03-15";

const vara = (n: number, over: Partial<Fundvara> = {}): Fundvara => ({ id: `${String(n).padStart(8, "0")}-aaaa`, kategori: `kat-${n}`, aktiv: true, snit: 4.6, antal: 120, ...over });
const pris = (over: Partial<Landsprisrad["varianter"][number]> = {}): Landsprisrad => ({
  varianter: [{ variant: null, pris: 999, lager: 8, golv: 700, hist: [["2027-03-15", 999]], ...over }],
  pris: 999,
  saljbar: true,
  skal: [],
});
const valj = (varor: Fundvara[], priser: [string, Landsprisrad][], over: Partial<Parameters<typeof valjFund>[0]> = {}) =>
  valjFund({ land: "DK", nuMs: NU, aabnet: OPPNAD, varor, priser: new Map(priser), tidigare: [], ...over });
const en = (p: Landsprisrad, over: Partial<Parameters<typeof valjFund>[0]> = {}, v = vara(1)) => valj([v], [[v.id, p]], over);

describe("dagens fynd väljs", () => {
  it("startar på det vanliga priset klockan sju och sjunker till högst femton procent under", () => {
    const [f] = en(pris());
    expect(f).toMatchObject({ _id: `${DAG}-00000001`, vare: vara(1).id, dag: DAG, plads: 1, fra: "2027-05-10T05:00:00.000Z", til: "2027-05-10T17:00:00.000Z" });
    const { stige } = f.varianter[0];
    expect(stige).toHaveLength(12);
    expect(stige[0]).toBe(999);
    expect(stige[11]).toBe(859);
    expect(stige.every((x, i) => i === 0 || x <= stige[i - 1])).toBe(true);
  });

  it("☠️ går aldrig under det varan kostar oss", () => {
    expect(en(pris({ golv: 910 }))[0].varianter[0].stige[11]).toBe(910);
    // Så lite att sänka att det inte är ett fynd.
    expect(en(pris({ golv: 960 }))).toEqual([]);
    expect(en(pris({ golv: null }))).toEqual([]);
  });

  it("☠️ tar bara varor vars pris varit det lägsta i trettio dagar", () => {
    expect(en(pris({ hist: [["2027-03-15", 999], ["2027-04-20", 899], ["2027-04-28", 999]] }))).toEqual([]);
    // Det lägre priset slutade före perioden.
    expect(en(pris({ hist: [["2027-03-15", 899], ["2027-04-02", 999]] }))).toHaveLength(1);
    // En sänkning i perioden: det nya priset är det lägsta, och är det som stryks över.
    expect(en(pris({ hist: [["2027-03-15", 1099], ["2027-05-01", 999]] }))).toHaveLength(1);
    // Vi vet inte vad varan kostade när perioden började.
    expect(en(pris({ hist: [["2027-04-20", 999]] }))).toEqual([]);
    expect(en(pris({ hist: [] }))).toEqual([]);
  });

  it("☠️ inga fynd före trettio dagar efter öppningen", () => {
    expect(en(pris(), { aabnet: null })).toEqual([]);
    expect(en(pris(), { aabnet: "2027-04-20" })).toEqual([]);
    expect(en(pris(), { aabnet: "2027-04-09" })).toHaveLength(1);
  });

  it("aldrig samma vara två gånger inom perioden", () => {
    const t = (dag: string): Fundrad[] => [{ _id: "x", vare: vara(1).id, dag, plads: 1, fra: "", til: "", varianter: [] }];
    expect(en(pris(), { tidigare: t("2027-04-12") })).toEqual([]);
    expect(en(pris(), { tidigare: t("2027-04-08") })).toHaveLength(1);
  });

  it("aldrig dyra, slutsålda, stoppade eller dolda varor", () => {
    expect(en(pris({ pris: 1599, golv: 900, hist: [["2027-03-15", 1599]] }))).toEqual([]);
    expect(en(pris({ lager: 1 }))).toEqual([]);
    expect(en({ ...pris(), saljbar: false })).toEqual([]);
    expect(en({ ...pris(), skal: ["frakttung"] })).toEqual([]);
    expect(en(pris(), {}, vara(1, { aktiv: false }))).toEqual([]);
  });

  it("varje variant har sin egen stege, och en variant som inte duger stoppar varan", () => {
    const två = (b: Partial<Landsprisrad["varianter"][number]>): Landsprisrad => ({
      ...pris(),
      varianter: [
        { variant: "a", pris: 999, lager: 8, golv: 700, hist: [["2027-03-15", 999]] },
        { variant: "b", pris: 1299, lager: 3, golv: 900, hist: [["2027-03-15", 1299]], ...b },
      ],
    });
    expect(en(två({}))[0].varianter.map((x) => [x.variant, x.stige[0], x.stige[11]])).toEqual([["a", 999, 859], ["b", 1299, 1109]]);
    expect(en(två({ hist: [["2027-03-15", 1299], ["2027-04-20", 1199], ["2027-04-22", 1299]] }))).toEqual([]);
    // En färg som inte säljs just nu är inte med, men stoppar inte de andra.
    expect(en(två({ pris: null, lager: 0, golv: null }))[0].varianter.map((x) => x.variant)).toEqual(["a"]);
  });

  it("tio om dagen, ett per kategori så länge det räcker, och varor med bra betyg först", () => {
    const varor = Array.from({ length: 40 }, (_, i) => vara(i + 1, { kategori: `kat-${i % 20}`, ...(i < 25 ? {} : { snit: 3.2 }) }));
    const val = valj(varor, varor.map((v) => [v.id, pris()] as const as [string, Landsprisrad]));
    expect(val).toHaveLength(ANTAL);
    expect(new Set(val.map((f) => varor.find((v) => v.id === f.vare)!.kategori)).size).toBe(ANTAL);
    expect(val.every((f) => varor.find((v) => v.id === f.vare)!.snit === 4.6)).toBe(true);
    expect(val.map((f) => f.plads)).toEqual(Array.from({ length: ANTAL }, (_, i) => i + 1));
    // Samma dag ger samma val, en annan dag ett annat.
    const igen = (nuMs: number) => valj(varor, varor.map((v) => [v.id, pris()] as [string, Landsprisrad]), { nuMs }).map((f) => f.vare);
    expect(igen(NU)).toEqual(val.map((f) => f.vare));
    expect(igen(NU + 86_400_000)).not.toEqual(val.map((f) => f.vare));
  });

  it("hellre två ur samma kategori än en tom plats", () => {
    const varor = Array.from({ length: 12 }, (_, i) => vara(i + 1, { kategori: "stole" }));
    expect(valj(varor, varor.map((v) => [v.id, pris()] as [string, Landsprisrad]))).toHaveLength(2);
  });
});

describe("jobbet", () => {
  function deps(over: Partial<FundDeps> = {}): FundDeps & { sparade: Fundrad[]; lasta: string[] } {
    const sparade: Fundrad[] = [];
    const lasta: string[] = [];
    const v = vara(1);
    return {
      sparade,
      lasta,
      aabnet: async () => OPPNAD,
      rader: async () => [],
      varor: async () => (lasta.push("varor"), [v]),
      priser: async () => (lasta.push("priser"), new Map([[v.id, pris()]])),
      spara: async (r) => (sparade.push(...r), { fel: 0 }),
      nu: () => NU,
      ...over,
    };
  }

  it("sparar dagens rader en gång", async () => {
    const d = deps();
    expect(await korFund("DK", { dryRun: false }, d)).toMatchObject({ dag: DAG, fund: 1, fel: 0 });
    expect(d.sparade.map((r) => r._id)).toEqual([`${DAG}-00000001`]);
    const igen = deps({ rader: async () => d.sparade });
    expect(await korFund("DK", { dryRun: false }, igen)).toMatchObject({ fund: 0, skal: "redan_valda" });
    expect(igen.lasta).toEqual([]);
  });

  it("läser ingenting före trettio dagar efter öppningen", async () => {
    for (const aabnet of [null, "2027-05-01"]) {
      const d = deps({ aabnet: async () => aabnet });
      expect(await korFund("DK", { dryRun: false }, d)).toMatchObject({ fund: 0, skal: "inte_oppet" });
      expect(d.lasta).toEqual([]);
    }
  });

  it("en torrkörning sparar ingenting", async () => {
    const d = deps();
    expect(await korFund("DK", { dryRun: true }, d)).toMatchObject({ fund: 1 });
    expect(d.sparade).toEqual([]);
  });
});

describe("prisminnet efter ett fynd", () => {
  const rad = (over: Partial<Fundrad> = {}): Fundrad => ({ _id: "x", vare: "p", dag: "2027-05-10", plads: 1, fra: "", til: "", varianter: [{ variant: null, stige: [999, 979, 959, 859] }], ...over });
  const fore = { varianter: [{ pris: 999, lager: 3, hist: [["2027-03-15", 999]] }] };
  const hist = (f: Record<string, unknown> | undefined) => (f?.varianter as { hist: unknown }[])[0].hist;

  it("☠️ kommer ihåg dagens lägsta pris, så att nästa överstrukna pris blir rätt", () => {
    expect(hist(medFundpriser(fore, [rad()], "2027-05-11"))).toEqual([["2027-03-15", 999], ["2027-05-10", 859], ["2027-05-11", 999]]);
  });

  it("ett sålt fynd sjönk inte längre än till steget det såldes på", () => {
    expect(hist(medFundpriser(fore, [rad({ solgtTrin: 1 })], "2027-05-11"))).toEqual([["2027-03-15", 999], ["2027-05-10", 979], ["2027-05-11", 999]]);
    expect(hist(medFundpriser(fore, [rad({ solgtTrin: 0 })], "2027-05-11"))).toEqual([["2027-03-15", 999]]);
  });

  it("läggs till en gång, och först när dagen är slut", () => {
    const en = medFundpriser(fore, [rad()], "2027-05-11");
    // Samma rad tillbaka: annars hade den sparats om i varje körning i två månader.
    expect(medFundpriser(en, [rad()], "2027-05-12")).toBe(en);
    expect(medFundpriser(fore, [rad()], "2027-05-10")).toBe(fore);
    expect(medFundpriser(undefined, [rad()], "2027-05-12")).toBeUndefined();
    expect(medFundpriser(fore, undefined, "2027-05-12")).toBe(fore);
  });

  it("ett nytt pris samma vecka ligger kvar i rätt ordning", () => {
    const f = { varianter: [{ pris: 899, lager: 3, hist: [["2027-03-15", 999], ["2027-05-12", 899]] }] };
    expect(hist(medFundpriser(f, [rad()], "2027-05-13"))).toEqual([["2027-03-15", 999], ["2027-05-10", 859], ["2027-05-11", 999], ["2027-05-12", 899]]);
  });
});
