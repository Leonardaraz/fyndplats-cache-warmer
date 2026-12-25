import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const kor = vi.fn(async (land: string, val: { dryRun: boolean }) => ({
  land, dryRun: val.dryRun, varor: 1, saljbara: 1, slut: 0, stoppade: 0, perSkal: {}, andrade: 0, fel: 0,
}));
vi.mock("@/lib/aosom/landspris", () => ({ korLandspris: (l: string, v: { dryRun: boolean }) => kor(l, v) }));

import { GET } from "./route";

const forut = { cron: process.env.CRON_SECRET, token: process.env.EXTENSION_API_TOKEN };
beforeEach(() => {
  process.env.CRON_SECRET = "hemlig";
  delete process.env.EXTENSION_API_TOKEN;
  kor.mockClear();
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  if (forut.cron === undefined) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = forut.cron;
  if (forut.token) process.env.EXTENSION_API_TOKEN = forut.token;
  vi.restoreAllMocks();
});

const req = (fraga: string, auth?: string) =>
  new NextRequest(`https://exempel.test/api/cron/land-pris${fraga}`, { headers: auth ? { authorization: auth } : {} });

describe("GET /api/cron/land-pris", () => {
  it("utan hemligheten: 401, och ingenting körs", async () => {
    expect((await GET(req("?dryRun=false"))).status).toBe(401);
    expect((await GET(req("?dryRun=false", "Bearer fel"))).status).toBe(401);
    expect(kor).not.toHaveBeenCalled();
  });
  it("torrkörning är standard, skarpt bara med dryRun=false", async () => {
    await GET(req("", "Bearer hemlig"));
    await GET(req("?dryRun=false", "Bearer hemlig"));
    expect(kor.mock.calls.map((c) => c[1].dryRun)).toEqual([true, false]);
  });
  it("ett okänt land: 400", async () => {
    expect((await GET(req("?land=NO", "Bearer hemlig"))).status).toBe(400);
  });
  it("cronen kör skarpt, utanför synkfönstren", () => {
    const { crons } = JSON.parse(readFileSync(join(__dirname, "../../../../vercel.json"), "utf8")) as { crons: { path: string; schedule: string }[] };
    expect(crons.filter((c) => c.path.startsWith("/api/cron/land-pris"))).toEqual([
      { path: "/api/cron/land-pris?dryRun=false", schedule: "35 */3 * * *" },
    ]);
  });
});
