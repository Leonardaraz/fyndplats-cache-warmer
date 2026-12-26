// Båda rutterna mot en falsk Wix och ett falskt lager på nätverksnivå: kopian
// tas av cronen, en sida ändras, och återställningen lägger tillbaka den.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { GET as TA } from "@/app/api/cron/sakerhetskopia/route";
import { iSynkfonster } from "@/lib/wix/synkfonster";
import { POST } from "./route";

type Obj = Record<string, unknown>;

const LAGER = "https://lager1.private.blob.vercel-storage.com/";
const pid = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;

/** Butiken och lagret, som fetch ser dem. */
function varlden(antal: number) {
  const butik = new Map<string, Obj>();
  for (let n = 1; n <= antal; n++) {
    butik.set(pid(n), { id: pid(n), revision: "1", name: `Vara ${n}`, slug: `vara-${n}`, visible: true, plainDescription: `<p>${n}</p>`, seoData: {}, media: {} });
  }
  const filer = new Map<string, Uint8Array>();
  const patchar: string[] = [];
  const f = (async (adress: string | URL, init: RequestInit = {}) => {
    const url = new URL(String(adress));
    const kropp = typeof init.body === "string" ? (JSON.parse(init.body) as Obj) : {};
    if (url.href.startsWith(LAGER)) return new Response(Buffer.from(filer.get(url.pathname.slice(1)) ?? []));
    if (url.href.startsWith("https://vercel.com/api/blob")) {
      if (init.method === "PUT") {
        filer.set(url.searchParams.get("pathname") ?? "", new Uint8Array(init.body as Buffer));
        return Response.json({});
      }
      return Response.json({ blobs: [...filer].map(([pathname, b]) => ({ pathname, size: b.length })) });
    }
    if (url.pathname === "/stores/v3/products/query") {
      const alla = [...butik.values()];
      const fran = Number(((kropp.query as Obj).cursorPaging as Obj).cursor ?? 0);
      const mer = fran + 100 < alla.length;
      return Response.json({ products: alla.slice(fran, fran + 100), pagingMetadata: { hasNext: mer, cursors: mer ? { next: String(fran + 100) } : {} } });
    }
    const p = butik.get(/^\/stores\/v3\/products\/([0-9a-f-]{36})$/.exec(url.pathname)?.[1] ?? "");
    if (p) {
      if (init.method === "PATCH") {
        patchar.push(((kropp.fieldMask as Obj).paths as string[]).join(","));
        Object.assign(p, kropp.product, { revision: String(Number(p.revision) + 1) });
      }
      return Response.json({ product: p });
    }
    // Auditraden och resten av motorn: ingenting av det prövas här.
    return Response.json({}, { status: 404 });
  }) as typeof fetch;
  return { butik, filer, patchar, f };
}

const cron = (fraga = "", nyckel = "hemlig") =>
  TA(new NextRequest(`https://motorn.test/api/cron/sakerhetskopia${fraga}`, { headers: { authorization: `Bearer ${nyckel}` } }));
const admin = (kropp: unknown, nyckel = "hemlig") =>
  POST(
    new NextRequest("https://motorn.test/api/admin/sakerhetskopia", {
      method: "POST",
      headers: { authorization: `Bearer ${nyckel}` },
      body: JSON.stringify(kropp),
    }),
  );

let v: ReturnType<typeof varlden>;

beforeEach(() => {
  v = varlden(5_250);
  vi.stubGlobal("fetch", v.f);
  vi.stubEnv("CRON_SECRET", "hemlig");
  vi.stubEnv("WIX_API_TOKEN", "prov");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_lager1_prov");
  vi.stubEnv("OPS_ALERT_EMAIL", "");
  vi.useFakeTimers({ now: new Date("2026-12-27T01:00:12Z"), toFake: ["Date"] });
  for (const m of ["log", "warn", "error"] as const) vi.spyOn(console, m).mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("nattens kopia", () => {
  it("tar kopian, och tar ingen till samma natt", async () => {
    expect(await (await cron()).json()).toMatchObject({ ok: true, tagen: true, antal: 5_250, minskat: false });
    expect([...v.filer.keys()]).toEqual(["varor/2026-12-27T01-00-12Z_5250.ndjson.gz"]);
    expect(await (await cron()).json()).toMatchObject({ ok: true, tagen: false });
    expect(v.patchar).toEqual([]);
  });

  it("☠️ sparar ingenting när butiken är nästan tom, och svarar med ett fel", async () => {
    vi.stubGlobal("fetch", (v = varlden(300)).f);
    const svar = await cron();
    expect(svar.status).toBe(502);
    expect(v.filer.size).toBe(0);
  });

  it("säger ifrån utan lager och utan rätt nyckel", async () => {
    expect((await cron("", "fel")).status).toBe(401);
    expect((await admin({ lage: "lista" }, "fel")).status).toBe(401);
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    expect((await cron()).status).toBe(503);
    expect((await admin({ lage: "lista" })).status).toBe(503);
  });

  it("☠️ cronen går utanför synkarnas fönster", () => {
    const { crons } = JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: Array<{ path: string; schedule: string }> };
    const [rad, ...fler] = crons.filter((c) => c.path === "/api/cron/sakerhetskopia");
    expect(fler).toEqual([]);
    const [minut, timme] = rad.schedule.split(" ").map(Number);
    for (let m = 0; m < 10; m++) {
      const nu = new Date(Date.UTC(2026, 11, 27, timme, minut + m));
      expect(iSynkfonster(nu)).toBe(false);
      expect(nu.getUTCMinutes()).toBeLessThan(45);
    }
  });
});

describe("en sida läggs tillbaka", () => {
  it("torrt visar vad som skiljer sig, skarpt skriver bara det", async () => {
    await cron();
    Object.assign(v.butik.get(pid(7)) as Obj, { plainDescription: "", name: "Ett nytt namn" });

    const torr = await (await admin({ lage: "torr", pids: [pid(7), pid(8)], falt: ["plainDescription"] })).json();
    expect(torr).toMatchObject({ ok: true, attSkriva: 1, taget: "2026-12-27T01:00:12.000Z" });
    expect(torr.rader).toEqual([
      { kort: "00000007", ok: true, skiljer: ["plainDescription"] },
      { kort: "00000008", ok: true, skiljer: [] },
    ]);
    expect(v.patchar).toEqual([]);

    const skriv = await (await admin({ lage: "skriv", dag: "2026-12-27", pids: [pid(7), pid(8)], falt: ["plainDescription"], bekrafta: 1 })).json();
    expect(skriv).toMatchObject({ ok: true, attSkriva: 1 });
    expect(v.patchar).toEqual(["plainDescription"]);
    expect(v.butik.get(pid(7))).toMatchObject({ plainDescription: "<p>7</p>", name: "Ett nytt namn" });
  });

  it("☠️ skriver aldrig när Aosoms synk går eller strax börjar", async () => {
    await cron();
    Object.assign(v.butik.get(pid(7)) as Obj, { plainDescription: "" });
    for (const nu of ["2026-12-27T03:14:00Z", "2026-12-27T03:09:00Z"]) {
      vi.setSystemTime(new Date(nu));
      expect((await admin({ lage: "skriv", pids: [pid(7)], bekrafta: 1 })).status).toBe(409);
    }
    expect(v.patchar).toEqual([]);
  });

  it("nekar fel läge, fel fält, fel id och en dag utan kopia", async () => {
    await cron();
    const fel = [
      { lage: "kor", pids: [pid(7)] },
      { lage: "torr", pids: [pid(7)], falt: ["visible"] },
      { lage: "torr", pids: [] },
      { lage: "torr", pids: ["vara-7"] },
      { lage: "torr", pids: Array.from({ length: 41 }, (_, i) => pid(i + 1)) },
      { lage: "torr", pids: [pid(7)], dag: "igår" },
    ];
    for (const k of fel) expect((await admin(k)).status, JSON.stringify(k).slice(0, 80)).toBe(400);
    expect((await admin({ lage: "torr", pids: [pid(7)], dag: "2026-12-01" })).status).toBe(404);
  });
});
