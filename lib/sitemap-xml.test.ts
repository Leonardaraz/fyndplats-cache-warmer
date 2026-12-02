// Run: node --test --experimental-strip-types lib/sitemap-xml.test.ts
//
// Sitemapen (app/sitemap.xml/route.ts). Search Console 2026-12-02: app/sitemap.ts
// byggdes under deployen och förnyades aldrig trots `revalidate = 3600`, och 80
// varor som låg ute saknades. Nu en egen rutt med revalidate, och XML:en i
// exakt den form Next skrev den.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveSitemap } from "next/dist/build/webpack/loaders/metadata/resolve-route-data.js";
import { sitemapXml, type SitemapRad } from "./sitemap-xml.ts";

const rot = join(import.meta.dirname, "..");

const RADER: SitemapRad[] = [
  { url: "https://www.fyndplats.se", changeFrequency: "daily", priority: 1 },
  { url: "https://www.fyndplats.se/kategori/belysning", changeFrequency: "daily", priority: 0.7 },
  { url: "https://www.fyndplats.se/produkt/en-vara", lastModified: new Date("2026-12-01T22:13:59.000Z"), changeFrequency: "weekly", priority: 0.8 },
  { url: "https://www.fyndplats.se/blogg/en-guide", lastModified: "2026-11-28", changeFrequency: "monthly", priority: 0.6 },
];

test("XML:en är tecken för tecken den Next skrev för samma adresser", () => {
  assert.equal(sitemapXml(RADER), resolveSitemap(RADER));
  assert.equal(sitemapXml([]), resolveSitemap([]));
});

test("en adress med & skrivs som giltig XML", () => {
  assert.match(sitemapXml([{ url: "https://www.fyndplats.se/a?b=1&c=2" }]), /<loc>https:\/\/www\.fyndplats\.se\/a\?b=1&amp;c=2<\/loc>/);
});

test("sitemapen är en egen rutt med en timmes livslängd, byggd ur getSiteUrls", () => {
  assert.equal(existsSync(join(rot, "app", "sitemap.ts")), false, "app/sitemap.ts får inte komma tillbaka: Next förnyade den aldrig");
  const src = readFileSync(join(rot, "app", "sitemap.xml", "route.ts"), "utf8");
  assert.match(src, /export const revalidate = 3600;/);
  assert.doesNotMatch(src, /export const dynamic/);
  assert.match(src, /await getSiteUrls\(\)/);
  assert.match(src, /sitemapXml\(/);
  assert.match(src, /"Content-Type": "application\/xml"/);
});
