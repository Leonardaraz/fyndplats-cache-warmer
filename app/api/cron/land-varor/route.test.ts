import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const kor = vi.fn(async (_val: { dryRun: boolean; budgetMs: number }) => ({
  texter: 1, byggda: 0, sparade: 0, saknas: 0, stangda: 0, fel: 0, kvar: 0, exempel: [] as string[],
}));
const rakna = vi.fn(async (_har: { undantag: string }, _deps: unknown) => ["a", "b"]);
vi.mock("@/lib/landvaror/kor", () => ({ korLandvaror: (v: { dryRun: boolean; budgetMs: number }) => kor(v) }));
vi.mock("@/lib/landvaror/utan-text", () => ({ varorUtanText: (h: { undantag: string }, d: unknown) => rakna(h, d) }));
vi.mock("@/lib/db/wix-data-klient", async (akta) => ({
  ...(await akta<typeof import("@/lib/db/wix-data-klient")>()),
  allaRader: vi.fn(async () => []),
  fraga: vi.fn(async () => [{ markup: "11111111 22222222" }]),
}));

import { GET } from "./route";

const forut = { cron: process.env.CRON_SECRET, token: process.env.EXTENSION_API_TOKEN };
beforeEach(() => {
  process.env.CRON_SECRET = "hemlig";
  delete process.env.EXTENSION_API_TOKEN;
  kor.mockClear();
  rakna.mockClear();
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-10T09:31:00Z") });
  for (const f of ["log", "warn", "error"] as const) vi.spyOn(console, f).mockImplementation(() => {});
});
afterEach(() => {
  if (forut.cron === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = forut.cron;
  if (forut.token) process.env.EXTENSION_API_TOKEN = forut.token;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const req = (fraga: string, auth: string | null = "Bearer hemlig") =>
  new NextRequest(`https://exempel.test/api/cron/land-varor${fraga}`, { headers: auth ? { authorization: auth } : {} });

describe("GET /api/cron/land-varor", () => {
  it("utan hemligheten: 401, och ingenting körs", async () => {
    expect((await GET(req("?dryRun=false", null))).status).toBe(401);
    expect((await GET(req("?dryRun=false", "Bearer fel"))).status).toBe(401);
    expect(kor).not.toHaveBeenCalled();
  });

  it("torrkörning är standard, och ett okänt land ger 400", async () => {
    await GET(req(""));
    await GET(req("?dryRun=false"));
    expect(kor.mock.calls.map((c) => c[0].dryRun)).toEqual([true, false]);
    expect((await GET(req("?land=NO"))).status).toBe(400);
  });

  it("räknar varorna utan text en gång om dygnet, eller när någon ber om det", async () => {
    expect((await (await GET(req(""))).json()).utanText).toBeUndefined();
    expect(rakna).not.toHaveBeenCalled();
    expect((await (await GET(req("?utanText=1"))).json()).utanText).toBe(2);
    vi.setSystemTime(new Date("2027-01-10T04:31:00Z"));
    expect((await (await GET(req("?dryRun=false"))).json()).utanText).toBe(2);
    expect(rakna.mock.calls[0][0].undantag).toBe("11111111 22222222");
    expect(console.warn).toHaveBeenLastCalledWith("[land-varor] DK: 2 varor i den svenska butiken saknar text på landets språk");
  });

  it("en räkning som faller fäller inte jobbet", async () => {
    rakna.mockRejectedValueOnce(new Error("Wix svarade 503"));
    const svar = await GET(req("?utanText=1"));
    expect(svar.status).toBe(200);
    expect((await svar.json()).utanText).toBeUndefined();
    expect(console.error).toHaveBeenCalled();
  });

  it("cronen kör skarpt varje timme, mellan synkfönstren", () => {
    const { crons } = JSON.parse(readFileSync(join(__dirname, "../../../../vercel.json"), "utf8")) as { crons: { path: string; schedule: string }[] };
    expect(crons.filter((c) => c.path.startsWith("/api/cron/land-varor"))).toEqual([{ path: "/api/cron/land-varor?dryRun=false", schedule: "31 * * * *" }]);
  });
});
