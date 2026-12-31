// Flytten av många varor mellan kategorier (runda S20, 2026-12-30). Testerna låser
// de sju egenskaperna i lib/polish/kategori-flytt.ts mot en låtsas-Wix som minns
// varje länk.

import { describe, expect, it } from "vitest";
import { type FlyttPlan, type FlyttSteg, korFlytt, valideraFlyttPlan, vand } from "./kategori-flytt";
import type { WixAnrop } from "./skrivplan";

const id = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
const BARSTOL = id(1);
const SAGBOCK = id(2);
const DORR = id(3);
const PALL = id(4); // ligger bara i avdelningen, som 49 varor gjorde i runda S20

interface Nod {
  id: string;
  name: string;
  parent?: string;
  visible: boolean;
  revision?: string;
}
const TRAD = (): Nod[] => [
  { id: "alla", name: "All Products", visible: true },
  { id: "mob", name: "Möbler", visible: true },
  { id: "mat", name: "Matbord & stolar", parent: "mob", visible: true },
  { id: "verk", name: "Verktyg & Maskiner", visible: true },
  { id: "hemf", name: "Verktyg & Hemmafix", parent: "verk", visible: true, revision: "7" },
  { id: "tillb", name: "Verktygstillbehör", parent: "verk", visible: true },
  { id: "bygg", name: "Bygg & Renovering", visible: true },
  { id: "dorr", name: "Dörrar & dörrbeslag", parent: "bygg", visible: true },
];
const LANKAR = (): Record<string, string[]> => ({
  [BARSTOL]: ["alla", "mob", "mat"],
  [SAGBOCK]: ["alla", "verk", "hemf"],
  [DORR]: ["alla", "verk", "hemf"],
  [PALL]: ["alla", "mob"],
});

const PLAN = (): FlyttPlan => ({
  namn: "kategori-s20",
  skapa: [{ sokvag: "Möbler > Barstolar", beskrivning: "Barstolar till köksön." }],
  till: {
    "Möbler > Barstolar": [BARSTOL, PALL],
    "Verktyg & Maskiner > Verktygstillbehör": [SAGBOCK],
    "Bygg & Renovering": [DORR],
    "Bygg & Renovering > Dörrar & dörrbeslag": [DORR],
  },
  bort: { "Verktyg & Maskiner": [DORR], "Verktyg & Maskiner > Verktyg & Hemmafix": [SAGBOCK, DORR] },
  dolj: ["Verktyg & Maskiner > Verktyg & Hemmafix"],
  visa: [],
});

interface Val {
  neka?: Set<string>;
  tomProjektion?: boolean;
  dolda?: Set<string>;
  borta?: Set<string>;
}

function simulera(val: Val = {}) {
  const trad = TRAD();
  const har = new Map(Object.entries(LANKAR()).map(([k, v]) => [k, new Set(v)]));
  const anrop: { metod: string; sokvag: string; kropp: unknown }[] = [];
  const wix: WixAnrop = async (metod, sokvag, kropp) => {
    anrop.push({ metod, sokvag, kropp });
    const k = (kropp ?? {}) as Record<string, any>;
    if (sokvag === "/categories/v1/categories/query") {
      return { categories: trad.map((n) => ({ id: n.id, name: n.name, visible: n.visible, revision: n.revision ?? "1", ...(n.parent ? { parentCategory: { id: n.parent } } : {}) })), pagingMetadata: {} };
    }
    if (sokvag === "/categories/v1/categories") {
      const n = { id: `ny-${trad.length}`, name: k.category.name, parent: k.category.parentCategory.id, visible: k.category.visible };
      trad.push(n);
      return { category: { id: n.id } };
    }
    if (sokvag === "/categories/v1/categories/visibility") {
      const n = trad.find((x) => x.id === k.categoryId)!;
      if ((n.revision ?? "1") !== k.revision) throw new Error("Wix 409: revision");
      n.visible = k.visible;
      return {};
    }
    if (sokvag === "/stores/v3/products/query") {
      const f = k.query.filter;
      const ids: string[] = f.id?.$in ?? [...har.keys()];
      return {
        products: ids.filter((i) => har.has(i) && !val.borta?.has(i)).map((i) => ({
          id: i,
          visible: !val.dolda?.has(i),
          ...(val.tomProjektion ? {} : { directCategoriesInfo: { categories: [...har.get(i)!].map((c) => ({ id: c })) } }),
        })),
        pagingMetadata: {},
      };
    }
    const lista = sokvag.match(/^\/categories\/v1\/categories\/([^/]+)\/list-items$/);
    if (lista) return { items: [...har].filter(([, s]) => s.has(lista[1])).map(([i]) => ({ catalogItemId: i })), pagingMetadata: {} };
    const bulk = sokvag.match(/^\/categories\/v1\/bulk\/categories\/([^/]+)\/(add|remove)-items$/);
    if (bulk) {
      return {
        results: k.items.map((it: { catalogItemId: string }, i: number) => {
          const nekad = val.neka?.has(`${it.catalogItemId}|${bulk[1]}`) ?? false;
          if (!nekad) har.get(it.catalogItemId)![bulk[2] === "add" ? "add" : "delete"](bulk[1]);
          return { itemMetadata: { item: { catalogItemId: it.catalogItemId }, originalIndex: i, success: !nekad, ...(nekad ? { error: { code: "FORBIDDEN" } } : {}) } };
        }),
        bulkActionMetadata: { undetailedFailures: 0 },
      };
    }
    throw new Error(`oväntat anrop: ${metod} ${sokvag}`);
  };
  const skrev = () => anrop.filter((a) => /add-items|remove-items|visibility|\/categories$/.test(a.sokvag));
  const namnen = (p: string) => [...har.get(p)!].map((c) => trad.find((n) => n.id === c)!.name).sort();
  return { wix, skrev, namnen, trad };
}

/** 01:00 UTC: utanför båda leverantörernas synkfönster. */
const NU = () => new Date("2026-12-31T02:05:00Z");
const kor = (s: ReturnType<typeof simulera>, steg: FlyttSteg, lage: "torr" | "skriv" | "verifiera", bekrafta: number | null = null, plan = PLAN(), tillbaka = false) =>
  korFlytt(plan, s.wix, { steg, lage, bekrafta, nu: NU, tillbaka });
/** Torrkör, skriver med torrkörningens antal och läser tillbaka. */
async function helt(s: ReturnType<typeof simulera>, steg: FlyttSteg, plan = PLAN(), tillbaka = false) {
  const torr = await kor(s, steg, "torr", null, plan, tillbaka);
  expect(torr.ok, torr.avbrutet).toBe(true);
  const skriv = await kor(s, steg, "skriv", torr.attSkriva, plan, tillbaka);
  expect(skriv.ok, skriv.avbrutet ?? JSON.stringify(skriv.rader)).toBe(true);
  const las = await kor(s, steg, "verifiera", null, plan, tillbaka);
  expect(las.ok, JSON.stringify(las.rader)).toBe(true);
  return torr.attSkriva;
}

describe("valideraFlyttPlan", () => {
  it("släpper en riktig plan och fäller fel form", () => {
    expect("plan" in valideraFlyttPlan(PLAN())).toBe(true);
    const fel = (p: unknown) => { const v = valideraFlyttPlan(p); return "fel" in v ? v.fel.join(" | ") : ""; };
    expect(fel({ ...PLAN(), namn: "Fel Namn" })).toMatch(/namn/);
    expect(fel({ ...PLAN(), till: { "Möbler > Barstolar": ["inget-uuid"] } })).toMatch(/uuid/);
    expect(fel({ ...PLAN(), till: { "Möbler > Barstolar": [BARSTOL, BARSTOL] } })).toMatch(/två gånger/);
    expect(fel({ ...PLAN(), bort: { "Möbler > Barstolar": [BARSTOL] } })).toMatch(/både till och bort/);
    expect(fel({ ...PLAN(), dolj: ["Möbler > Barstolar"] })).toMatch(/döljs men får varor/);
    expect(fel({ ...PLAN(), skapa: [{ sokvag: "Barstolar", beskrivning: "x" }] })).toMatch(/avdelning/);
  });
});

describe("hela flytten", () => {
  it("skapar, lägger till, tar bort och döljer, och varan ligger där planen säger", async () => {
    const s = simulera();
    expect(await helt(s, "skapa")).toBe(1);
    expect(await helt(s, "till")).toBe(5);
    expect(await helt(s, "bort")).toBe(3);
    expect(await helt(s, "dolj")).toBe(1);
    expect(s.namnen(BARSTOL)).toEqual(["All Products", "Barstolar", "Matbord & stolar", "Möbler"]);
    expect(s.namnen(SAGBOCK)).toEqual(["All Products", "Verktyg & Maskiner", "Verktygstillbehör"]);
    expect(s.namnen(DORR)).toEqual(["All Products", "Bygg & Renovering", "Dörrar & dörrbeslag"]);
    expect(s.trad.find((n) => n.name === "Verktyg & Hemmafix")!.visible).toBe(false);
  });

  it("en omkörning skriver ingenting", async () => {
    const s = simulera();
    for (const steg of ["skapa", "till", "bort", "dolj"] as const) await helt(s, steg);
    for (const steg of ["skapa", "till", "bort", "dolj"] as const) expect((await kor(s, steg, "torr")).attSkriva, steg).toBe(0);
  });

  it("vägen tillbaka ger exakt samma länkar som före", async () => {
    const s = simulera();
    const alla = [BARSTOL, SAGBOCK, DORR, PALL];
    const fore = alla.map(s.namnen);
    for (const steg of ["skapa", "till", "bort", "dolj"] as const) await helt(s, steg);
    for (const steg of ["visa", "till", "bort", "dolj"] as const) await helt(s, steg, vand(PLAN()), true);
    expect(alla.map(s.namnen)).toEqual(fore);
    expect(s.trad.find((n) => n.name === "Verktyg & Hemmafix")!.visible).toBe(true);
    expect(s.trad.find((n) => n.name === "Barstolar")!.visible).toBe(false);
  });
});

describe("spärrarna", () => {
  it("skarpt läge kräver torrkörningens antal", async () => {
    const s = simulera();
    await helt(s, "skapa");
    const u = await kor(s, "till", "skriv", 3);
    expect(u.ok).toBe(false);
    expect(u.avbrutet).toMatch(/bekrafta ska vara 5/);
    expect(s.skrev()).toHaveLength(1); // bara kategorin som skapades
  });

  it("okänd kategori: inget skrivs för någon", async () => {
    const s = simulera(); // Barstolar är inte skapad
    const u = await kor(s, "till", "skriv", 4);
    expect(u.avbrutet).toMatch(/okänd eller tvetydig kategori: Möbler > Barstolar/);
    expect(s.skrev()).toHaveLength(0);
  });

  it("en adress som redan finns någon annanstans stoppar skapandet", async () => {
    const s = simulera();
    s.trad.push({ id: "x", name: "barstolar", parent: "bygg", visible: false });
    const u = await kor(s, "skapa", "skriv", 1);
    expect(u.avbrutet).toMatch(/adressen barstolar finns redan/);
    expect(s.skrev()).toHaveLength(0);
  });

  // ☠️ Tas länkarna bort före de nya har kommit på plats står varan utan kategori.
  it("bort vägrar innan till är klart", async () => {
    const s = simulera();
    await helt(s, "skapa");
    const u = await kor(s, "bort", "torr");
    expect(u.ok).toBe(false);
    expect(u.avbrutet).toMatch(/kör steget till först/);
  });

  it("vägen tillbaka får lämna en vara i bara avdelningen, men aldrig helt utan", async () => {
    const s = simulera();
    const plan = (bort: Record<string, string[]>): FlyttPlan => ({ namn: "x", skapa: [], till: {}, bort, dolj: [], visa: [] });
    const kor2 = (p: FlyttPlan, tillbaka: boolean) => korFlytt(p, s.wix, { steg: "bort", lage: "torr", bekrafta: null, nu: NU, tillbaka });
    const ena = plan({ "Möbler > Matbord & stolar": [BARSTOL] });
    expect((await kor2(ena, false)).ok).toBe(false);
    expect((await kor2(ena, true)).ok).toBe(true);
    expect((await kor2(plan({ "Möbler > Matbord & stolar": [BARSTOL], Möbler: [BARSTOL] }), true)).ok).toBe(false);
  });

  it("bort vägrar när varan skulle stå utan synlig underkategori", async () => {
    const s = simulera();
    const plan: FlyttPlan = { ...PLAN(), till: {}, skapa: [], bort: { "Möbler > Matbord & stolar": [BARSTOL] }, dolj: [] };
    const u = await kor(s, "bort", "skriv", 1, plan);
    expect(u.avbrutet).toMatch(/utan synlig underkategori/);
    expect(s.skrev()).toHaveLength(0);
  });

  it("dolj vägrar medan kategorin har en synlig vara", async () => {
    const s = simulera();
    const u = await kor(s, "dolj", "skriv", 1);
    expect(u.avbrutet).toMatch(/Verktyg & Hemmafix har 2 synliga varor/);
    expect(s.skrev()).toHaveLength(0);
  });

  it("en vara som försvunnit hoppas över, men många stoppar allt", async () => {
    const s = simulera({ borta: new Set([SAGBOCK]) });
    await helt(s, "skapa");
    const u = await kor(s, "till", "torr");
    expect(u).toMatchObject({ ok: true, attSkriva: 4, hoppade: 1 });
    const s2 = simulera({ borta: new Set([SAGBOCK]) });
    await helt(s2, "skapa");
    const v = await korFlytt(PLAN(), s2.wix, { steg: "till", lage: "torr", bekrafta: null, nu: NU, maxHoppade: 0 });
    expect(v.avbrutet).toMatch(/1 av 4 varor är borta/);
  });

  it("saknar svaret kategorierna skrivs ingenting", async () => {
    const s = simulera({ tomProjektion: true });
    await helt(s, "skapa");
    const u = await kor(s, "till", "skriv", 4);
    expect(u.avbrutet).toMatch(/skickade inga kategorier/);
  });

  it("vägrar skriva i leverantörernas synkfönster, men läser", async () => {
    const s = simulera();
    for (const t of ["2026-12-31T03:15:00Z", "2026-12-31T02:50:00Z", "2026-12-31T02:43:30Z"]) {
      const o = { steg: "skapa" as const, bekrafta: 1, nu: () => new Date(t) };
      expect((await korFlytt(PLAN(), s.wix, { ...o, lage: "skriv" })).avbrutet, t).toMatch(/synkfönster/);
      expect((await korFlytt(PLAN(), s.wix, { ...o, lage: "torr" })).ok, t).toBe(true);
    }
  });

  it("en nekad länk syns som ett fel på sin rad, och återläsningen fäller den", async () => {
    const s = simulera({ neka: new Set([`${DORR}|dorr`]) });
    await helt(s, "skapa");
    const u = await kor(s, "till", "skriv", 5);
    expect(u.ok).toBe(false);
    expect(u.rader).toEqual([{ kort: DORR.slice(0, 8), kat: "Bygg & Renovering > Dörrar & dörrbeslag", ok: false, fel: '{"code":"FORBIDDEN"}' }]);
    expect((await kor(s, "till", "verifiera")).ok).toBe(false);
  });

  it("tar tiden slut fortsätter nästa körning där den slutade", async () => {
    const s = simulera();
    await helt(s, "skapa");
    let t = NU().getTime();
    const nu = () => new Date((t += 40_000));
    const u = await korFlytt(PLAN(), s.wix, { steg: "till", lage: "skriv", bekrafta: 5, nu, budgetMs: 100_000 });
    expect(u.ok).toBe(false);
    expect(u.kvar).toBeGreaterThan(0);
    expect(u.avbrutet).toMatch(/kör samma steg igen/);
    expect((await kor(s, "till", "torr")).attSkriva).toBe(u.kvar);
  });
});
