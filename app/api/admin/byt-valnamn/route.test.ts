// Admin-rutten för valnamnsbytet: auktorisering, parametrar, spärren mot Aosoms synkfönster och statuskoderna.
// Bytet självt (lib/wix/byt-valnamn.ts) har egna tester; här är det låtsat.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const varld = vi.hoisted(() => ({
  auth: true,
  anrop: [] as unknown[][],
  audit: [] as unknown[][],
  svar: null as unknown,
  kast: null as Error | null,
}));

vi.mock("@/lib/auth", () => ({ isAuthorized: () => varld.auth }));
vi.mock("@/lib/audit", () => ({
  audit: async (...a: unknown[]) => {
    varld.audit.push(a);
  },
}));
vi.mock("@/lib/polish/skrivplan-wix", () => ({ skapaWixAnrop: () => async () => ({}) }));
vi.mock("@/lib/store/factory", () => ({ getStore: () => ({ getMappingByWixProductId: async () => null, saveMapping: async () => {} }) }));
vi.mock("@/lib/wix/byt-valnamn", async (orig) => {
  const riktig = await orig<typeof import("@/lib/wix/byt-valnamn")>();
  return {
    ...riktig,
    bytValnamn: async (...a: unknown[]) => {
      varld.anrop.push(a);
      if (varld.kast) throw varld.kast;
      return varld.svar;
    },
  };
});

import { GET, POST } from "./route";

const ID = "0a263fdb-d8cf-48aa-bad8-8dbbc4c92597";

function begar(query: string, headers: Record<string, string> = {}, metod = "GET"): NextRequest {
  return new NextRequest(`https://motor.example/api/admin/byt-valnamn${query}`, { method: metod, headers });
}

const bas = `?produkt=${ID}&option=Storlek&fran=${encodeURIComponent("1 kärl")}&till=${encodeURIComponent("2 kärl")}`;
const indata = (i = 0) => varld.anrop[i][0] as Record<string, unknown>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // 02:00 UTC: 72 minuter till nästa synkfönster (03:12), alltså gott om rum.
  vi.setSystemTime(new Date("2026-11-29T02:00:00Z"));
  varld.auth = true;
  varld.anrop = [];
  varld.audit = [];
  varld.kast = null;
  varld.svar = { ok: true, steg: ["plan"], plan: { tillstand: "byt", varianter: 1, mappningsvarianter: 1 } };
  vi.stubEnv("CRON_SECRET", "hemlig");
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("auktorisering", () => {
  it("☠️ utan inloggning eller hemlighet är det 401 och ingenting körs", async () => {
    varld.auth = false;
    expect((await GET(begar(`${bas}&dryRun=false`))).status).toBe(401);
    expect(varld.anrop).toHaveLength(0);
  });
  it("Bearer-hemligheten räcker, en fel eller en tom gör det inte", async () => {
    varld.auth = false;
    expect((await GET(begar(bas, { authorization: "Bearer hemlig" }))).status).toBe(200);
    expect((await GET(begar(bas, { authorization: "Bearer fel" }))).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(begar(bas, { authorization: "Bearer " }))).status).toBe(401);
  });
});

describe("parametrar", () => {
  it("torrt är default, och bara `dryRun=false` ger skarpt", async () => {
    await GET(begar(bas));
    expect(indata(0).torr).toBe(true);
    for (const v of ["0", "nej", "", "true"]) {
      await GET(begar(`${bas}&dryRun=${v}`));
    }
    expect(varld.anrop.every((a) => (a[0] as Record<string, unknown>).torr === true)).toBe(true);
    await GET(begar(`${bas}&dryRun=false`));
    expect(indata(varld.anrop.length - 1).torr).toBe(false);
  });
  it("skickar valnamnen oförändrade, med å, ä och ö", async () => {
    await GET(begar(bas));
    expect(indata(0)).toMatchObject({ produktId: ID, option: "Storlek", fran: "1 kärl", till: "2 kärl" });
  });
  it("400 för ogiltig indata, utan att köra", async () => {
    for (const q of ["?produkt=abc&option=Storlek&fran=a&till=b", `?produkt=${ID}&option=&fran=a&till=b`, `?produkt=${ID}&option=Storlek&fran=a&till=a`]) {
      const r = await GET(begar(q));
      expect(r.status).toBe(400);
    }
    expect(varld.anrop).toHaveLength(0);
  });
  it("POST fungerar som GET", async () => {
    expect((await POST(begar(bas, {}, "POST"))).status).toBe(200);
  });
});

describe("☠️ synkfönstret", () => {
  it("skarpt inne i fönstret är 409, och torrt går alltid", async () => {
    vi.setSystemTime(new Date("2026-11-29T03:15:00Z"));
    const r = await GET(begar(`${bas}&dryRun=false`));
    expect(r.status).toBe(409);
    expect(((await r.json()) as { error: string }).error).toMatch(/^synkfonster/);
    expect(varld.anrop).toHaveLength(0);
    expect((await GET(begar(bas))).status).toBe(200);
  });
  it("skarpt strax före fönstret (inom marginalen) är också 409", async () => {
    vi.setSystemTime(new Date("2026-11-29T03:11:00Z"));
    expect((await GET(begar(`${bas}&dryRun=false`))).status).toBe(409);
  });
  it("skarpt med gott om rum körs och loggas i revisionsspåret", async () => {
    const r = await GET(begar(`${bas}&dryRun=false`));
    expect(r.status).toBe(200);
    expect(varld.audit).toHaveLength(1);
    expect(String(varld.audit[0][2])).toMatch(/1 kärl → 2 kärl: bytt/);
  });
});

describe("statuskoder", () => {
  it("ett hinder före skrivningen är 422", async () => {
    varld.svar = { ok: false, hinder: "valet_saknas", skal: "x", steg: [] };
    expect((await GET(begar(`${bas}&dryRun=false`))).status).toBe(422);
    expect(varld.audit).toHaveLength(0);
  });
  it("ett fel efter skrivningen är 500 och loggas", async () => {
    varld.svar = { ok: false, hinder: "avvikelse", skal: "x", steg: [], avvikelser: ["lagret ändrades under körningen"] };
    expect((await GET(begar(`${bas}&dryRun=false`))).status).toBe(500);
    expect(String(varld.audit[0][2])).toMatch(/STOPPAD \(avvikelse\)/);
  });
  it("☠️ ett undantag lämnar inget Wix-fel i svaret", async () => {
    varld.kast = new Error("Wix 500: intern text med 800-360V90BK");
    const r = await GET(begar(`${bas}&dryRun=false`));
    expect(r.status).toBe(500);
    expect(JSON.stringify(await r.json())).not.toMatch(/800-360V90BK/);
  });
});
