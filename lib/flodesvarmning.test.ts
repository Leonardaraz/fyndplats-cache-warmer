import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { ADRESSER_ATT_HAMTA, flodesrad, hamtaFloden } from "./flodesvarmning.ts";

const XML = '<?xml version="1.0" encoding="UTF-8"?>\n<rss/>';
const svar = (status: number, huvuden: Record<string, string>, kropp: string | Uint8Array<ArrayBuffer> = XML) =>
  new Response(kropp, { status, headers: huvuden });

describe("hamtaFloden", () => {
  it("hämtar sitemapen och de tre öppna flödena, ett i taget och i ordning", async () => {
    const anrop: string[] = [];
    let samtidigt = 0;
    let mest = 0;
    const hamta = (async (adress: string) => {
      anrop.push(String(adress));
      samtidigt++;
      mest = Math.max(mest, samtidigt);
      await new Promise((r) => setTimeout(r, 5));
      samtidigt--;
      return svar(200, { "x-vercel-cache": "STALE", age: "7586" });
    }) as unknown as typeof fetch;
    const { utfall, hoppade } = await hamtaFloden("https://www.fyndplats.se", { hamta });
    assert.deepEqual(anrop, [
      "https://www.fyndplats.se/sitemap.xml",
      "https://www.fyndplats.se/feed/google.xml",
      "https://www.fyndplats.se/feed/products.xml",
      "https://www.fyndplats.se/feed/pinterest.xml",
    ]);
    assert.equal(mest, 1);
    assert.deepEqual(hoppade, []);
    assert.deepEqual(utfall.map((u) => [u.path, u.status, u.cache, u.alderS, u.lasbart]), ADRESSER_ATT_HAMTA.map((p) => [p, 200, "STALE", 7586, true]));
  });

  it("läser sitemapen till slut, så att CDN:en får sin kopia, men bara början av ett flöde på 26–41 MB", async () => {
    const lasta: Record<string, number> = {};
    const hamta = (async (adress: string) => {
      const vag = new URL(adress).pathname;
      lasta[vag] = 0;
      const bitar = [XML.slice(0, 3), XML.slice(3, 20), "a".repeat(100), "b".repeat(100), "c".repeat(100)];
      const strom = new ReadableStream<Uint8Array>(
        {
          pull(c) {
            const b = bitar.shift();
            if (b === undefined) return c.close();
            lasta[vag]++;
            c.enqueue(new TextEncoder().encode(b));
          },
        },
        { highWaterMark: 0 },
      );
      return new Response(strom, { status: 200 });
    }) as unknown as typeof fetch;
    const { utfall } = await hamtaFloden("https://x", { hamta });
    assert.ok(utfall.every((u) => u.lasbart), "början lästes i två bitar och är ändå XML");
    assert.equal(lasta["/sitemap.xml"], 5);
    for (const p of ADRESSER_ATT_HAMTA.filter((p) => p.startsWith("/feed/"))) assert.ok(lasta[p] <= 3, `${p}: ${lasta[p]} bitar lästa`);
  });

  it("☠️ en packad fil utan märkning är inte läsbar, fast den svarar 200: så gick flödena ut 25–31 december 2026", async () => {
    const packad = new Uint8Array(gzipSync(XML));
    const hamta = (async (adress: string) =>
      String(adress).endsWith("/feed/google.xml") ? svar(200, {}, packad) : svar(200, {})) as unknown as typeof fetch;
    const { utfall } = await hamtaFloden("https://x", { hamta });
    assert.deepEqual(utfall.map((u) => [u.path, u.status, u.lasbart]), [
      ["/sitemap.xml", 200, true],
      ["/feed/google.xml", 200, false],
      ["/feed/products.xml", 200, true],
      ["/feed/pinterest.xml", 200, true],
    ]);
  });

  it("ett fel i ett flöde stoppar inte de andra", async () => {
    let n = 0;
    const hamta = (async () => {
      n++;
      if (n === 2) throw new Error("timeout");
      return svar(n === 3 ? 500 : 200, {});
    }) as unknown as typeof fetch;
    const { utfall } = await hamtaFloden("https://x", { hamta });
    assert.deepEqual(utfall.map((u) => u.status), [200, 0, 500, 200]);
    assert.equal(utfall[1].cache, "fel");
  });

  it("slutar när tidsbudgeten är förbrukad och säger vad som blev kvar", async () => {
    let klocka = 0;
    const hamta = (async () => {
      klocka += 100_000;
      return svar(200, {});
    }) as unknown as typeof fetch;
    const { utfall, hoppade } = await hamtaFloden("https://x", { hamta, nu: () => klocka, budgetMs: 240_000 });
    assert.equal(utfall.length, 3);
    assert.deepEqual(hoppade, ["/feed/pinterest.xml"]);
  });

  it("listan bär aldrig Prisjakts adresser", () => {
    for (const p of ADRESSER_ATT_HAMTA) assert.doesNotMatch(p, /prisjakt/i);
  });
});

describe("flodesrad", () => {
  it("en rad med status, cache och ålder", () => {
    assert.equal(flodesrad({ path: "/feed/google.xml", status: 200, cache: "STALE", alderS: 7586, ms: 412, lasbart: true }), "/feed/google.xml 200 STALE 7586 s (0,4 s)");
    assert.equal(flodesrad({ path: "/sitemap.xml", status: 0, cache: "fel", alderS: 0, ms: 150_000, lasbart: false }), "/sitemap.xml fel fel 0 s (150,0 s)");
  });

  it("säger till när svaret kom fram men inte är XML", () => {
    assert.equal(flodesrad({ path: "/feed/google.xml", status: 200, cache: "MISS", alderS: 0, ms: 900, lasbart: false }), "/feed/google.xml 200 INTE XML MISS 0 s (0,9 s)");
  });
});

describe("jobbet är schemalagt", () => {
  it("varannan timme, och rutten finns", () => {
    const vercel = JSON.parse(readFileSync(join(import.meta.dirname, "..", "vercel.json"), "utf8")) as { crons: { path: string; schedule: string }[] };
    assert.deepEqual(vercel.crons.filter((c) => c.path === "/api/cron/farska-floden"), [{ path: "/api/cron/farska-floden", schedule: "37 */2 * * *" }]);
    const rutt = readFileSync(join(import.meta.dirname, "..", "app", "api", "cron", "farska-floden", "route.ts"), "utf8");
    // Bygget av de sparade flödena går först och tar sin tid ur samma budget,
    // så att hela jobbet håller sig under maxDuration.
    assert.match(rutt, /hamtaFloden\(SITE, \{ budgetMs: Math\.max\(10_000, BUDGET_MS - \(Date\.now\(\) - start\)\) \}\)/);
    assert.match(rutt, /const BUDGET_MS = 240_000;/);
    assert.match(rutt, /const BYGGE_MS = 150_000;/);
    assert.match(rutt, /export const maxDuration = 300;/);
    // Ett svar som inte är XML är ett fel, också när det svarar 200.
    assert.match(rutt, /const fel = utfall\.filter\(\(u\) => u\.status !== 200 \|\| !u\.lasbart\);/);
  });
});
