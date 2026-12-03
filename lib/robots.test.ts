// Run: node --test --experimental-strip-types lib/robots.test.ts
//
// robots.txt (app/robots.ts). Search Console 2026-12-02: Google hämtade
// medlemsprisets adress, en per produkt, eftersom den står som text i
// produktsidans skript. /api/medlem/ stängs; resten av /api/ får inte stängas.
import test from "node:test";
import assert from "node:assert/strict";
import robots from "../app/robots.ts";

type Regel = { userAgent?: string | string[]; allow?: string | string[]; disallow?: string | string[] };

const regler = (): Regel[] => {
  const r = robots().rules as Regel | Regel[];
  return Array.isArray(r) ? r : [r];
};
const lista = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

/** Googles regel: längsta matchande sökväg vinner, Allow vid lika längd. */
function tillaten(sokvag: string): boolean {
  let basta: { langd: number; allow: boolean } = { langd: -1, allow: true };
  for (const r of regler()) {
    for (const [monster, allow] of [...lista(r.allow).map((m) => [m, true] as const), ...lista(r.disallow).map((m) => [m, false] as const)]) {
      if (!sokvag.startsWith(monster)) continue;
      if (monster.length > basta.langd || (monster.length === basta.langd && allow)) basta = { langd: monster.length, allow };
    }
  }
  return basta.allow;
}

test("robots.txt: medlemsprisets adress är stängd för sökrobotar", () => {
  assert.equal(tillaten("/api/medlem/priser?p=00000000-0000-0000-0000-000000000000&v=00000000-0000-0000-0000-000000000000"), false);
  assert.equal(tillaten("/api/medlem/korg"), false);
  assert.equal(tillaten("/admin/dashboard"), false);
});

test("robots.txt: bildsitemapen, listorna, flödena och sidorna är öppna", () => {
  for (const sokvag of [
    "/",
    "/produkt/en-vara",
    "/kategori/belysning",
    "/api/feed/image-sitemap.xml",
    "/api/lista?k=kategori/belysning",
    "/feed/google.xml",
    "/sitemap.xml",
    "/sparning",
    "/sok?q=lampa",
  ]) {
    assert.equal(tillaten(sokvag), true, sokvag);
  }
});

test("robots.txt: båda sitemaparna står kvar", () => {
  assert.deepEqual(robots().sitemap, ["https://www.fyndplats.se/sitemap.xml", "https://www.fyndplats.se/api/feed/image-sitemap.xml"]);
});
