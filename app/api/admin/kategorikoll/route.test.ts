// Kategorikollens svar: varor utan namnets kategori, och varor som bara ligger i en avdelning.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/polish/skrivplan-wix", () => ({ skapaWixAnrop: () => async () => ({}) }));
vi.mock("@/lib/wix/kategoritrad", async (orig) => ({
  ...(await orig<typeof import("@/lib/wix/kategoritrad")>()),
  lasKategoritradet: async () => [
    { id: "v", namn: "Verktyg & Maskiner", foralder: null, synlig: true },
    { id: "e", namn: "Elverktyg", foralder: "v", synlig: true },
    { id: "d", namn: "Upplöst", foralder: "v", synlig: false },
  ],
}));
vi.mock("@/lib/kategorikoll/produkter", () => ({
  lasSynligaProdukter: async () => [
    { id: "ratt", namn: "Slipmaskin 230 mm", kat: ["v", "e"], iLager: true },
    { id: "bara-avdelning", namn: "Kraftig motor 12 V", kat: ["v"], iLager: true },
    { id: "bara-dold", namn: "Kraftig motor 24 V", kat: ["v", "d"], iLager: false },
    { id: "utan-allt", namn: "Kraftig motor 48 V", kat: [], iLager: true },
  ],
}));

import { GET } from "./route";

const fraga = (nyckel = "hemlig") =>
  new Request("https://motorn.example/api/admin/kategorikoll", { headers: { authorization: `Bearer ${nyckel}` } }) as never;

describe("kategorikollen", () => {
  beforeEach(() => vi.stubEnv("CRON_SECRET", "hemlig"));
  afterEach(() => vi.unstubAllEnvs());

  it("☠️ räknar varor utan synlig underkategori, också de som inte ligger någonstans", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const svar = await (await GET(fraga())).json();
    expect(svar).toMatchObject({ ok: true, produkter: 4, iLager: 3 });
    expect(svar.utanUnderkategori).toEqual({ antal: 3, ids: ["bara-avdelning", "bara-dold", "utan-allt"] });
  });

  it("namnen står aldrig i svaret: loggen är publik", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    expect(await (await GET(fraga())).text()).not.toMatch(/motor|slipmaskin/i);
  });

  it("fel nyckel ger 401", async () => {
    expect((await GET(fraga("fel"))).status).toBe(401);
  });
});
