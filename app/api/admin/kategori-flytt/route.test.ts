// Rutten för flytten mellan kategorier. Reglerna testas i
// lib/polish/kategori-flytt.test.ts; här låses det rutten lägger till: vem som får
// anropa, att en ogiltig plan aldrig når Wix, att ett utelämnat läge aldrig
// betyder "skriv", att vägen tillbaka vänder planen, och att ett Wix-fel tvättas.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let auktoriserad = false;
vi.mock("@/lib/auth", () => ({ isAuthorized: () => auktoriserad }));

let anrop: { metod: string; sokvag: string; kropp?: unknown }[] = [];
let wixKastar: string | null = null;
const PID = "3aa888bf-4e4d-41c4-b4c9-6ecd44b64c19";

vi.mock("@/lib/polish/skrivplan-wix", () => ({
  skapaWixAnrop: () => async (metod: string, sokvag: string, kropp?: unknown) => {
    anrop.push({ metod, sokvag, kropp });
    if (wixKastar) throw new Error(wixKastar);
    if (sokvag === "/categories/v1/categories/query") {
      return {
        categories: [
          { id: "mob", name: "Möbler", visible: true },
          { id: "mat", name: "Matbord & stolar", visible: true, parentCategory: { id: "mob" } },
          { id: "bar", name: "Barstolar", visible: true, parentCategory: { id: "mob" } },
        ],
        pagingMetadata: {},
      };
    }
    return { products: [{ id: PID, visible: true, directCategoriesInfo: { categories: [{ id: "mob" }, { id: "mat" }] } }] };
  },
}));

import { POST } from "./route";

const PLAN = { namn: "kategori-s20", skapa: [], till: { "Möbler > Barstolar": [PID] }, bort: { "Möbler > Matbord & stolar": [PID] }, dolj: [], visa: [] };
const req = (kropp: unknown, rubriker: Record<string, string> = {}) =>
  ({ json: async () => kropp, headers: new Headers(rubriker) }) as unknown as Parameters<typeof POST>[0];

const HEMLIG = "hemlig-testnyckel";
const NYCKEL = { authorization: `Bearer ${HEMLIG}` };
const tidigare = process.env.CRON_SECRET;
beforeEach(() => { auktoriserad = false; anrop = []; wixKastar = null; process.env.CRON_SECRET = HEMLIG; });
afterEach(() => { if (tidigare === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = tidigare; });

describe("POST /api/admin/kategori-flytt", () => {
  it("kräver nyckeln", async () => {
    expect((await POST(req({ steg: "till", lage: "torr", plan: PLAN }))).status).toBe(401);
    expect((await POST(req({ steg: "till", lage: "torr", plan: PLAN }, { authorization: "Bearer fel" }))).status).toBe(401);
    expect(anrop).toHaveLength(0);
  });

  it("ett utelämnat eller okänt läge är 400, aldrig skriv", async () => {
    for (const kropp of [{ steg: "till", plan: PLAN }, { steg: "till", lage: "skarpt", plan: PLAN }, { lage: "torr", plan: PLAN }, { steg: "till", lage: "torr", plan: PLAN, tillbaka: "ja" }]) {
      expect((await POST(req(kropp, NYCKEL))).status).toBe(400);
    }
    expect(anrop).toHaveLength(0);
  });

  it("en ogiltig plan når aldrig Wix", async () => {
    const r = await POST(req({ steg: "till", lage: "torr", plan: { ...PLAN, till: { "Möbler > Barstolar": ["x"] } } }, NYCKEL));
    expect(r.status).toBe(400);
    expect((await r.json()).fel.join()).toMatch(/uuid/);
    expect(anrop).toHaveLength(0);
  });

  it("torrt läge svarar med antalet och skriver ingenting", async () => {
    const r = await POST(req({ steg: "till", lage: "torr", plan: PLAN }, NYCKEL));
    expect(await r.json()).toMatchObject({ ok: true, attSkriva: 1, steg: "till", lage: "torr", tillbaka: false });
    expect(anrop.some((a) => /add-items|remove-items/.test(a.sokvag))).toBe(false);
  });

  it("vägen tillbaka vänder planen", async () => {
    // Vänd är "till" den gamla länken, och den finns redan.
    const r = await POST(req({ steg: "till", lage: "torr", tillbaka: true, plan: PLAN }, NYCKEL));
    expect(await r.json()).toMatchObject({ ok: true, attSkriva: 0, redan: 1, tillbaka: true });
  });

  it("ett Wix-fel blir 500 och tvättas", async () => {
    wixKastar = "Wix 500: nyckel IST.abcdefghijklmnopqrstuvwxyz0123456789";
    const r = await POST(req({ steg: "till", lage: "torr", plan: PLAN }, NYCKEL));
    expect(r.status).toBe(500);
    expect((await r.json()).ok).toBe(false);
  });
});
