// Run: node --test --experimental-strip-types lib/sitemap-xml.test.ts
//
// Sitemapen (app/api/sidkarta/route.ts, som /sitemap.xml pekas om till).
// Search Console 2026-12-02: app/sitemap.ts byggdes under deployen och
// förnyades aldrig trots `revalidate = 3600`, och 80 varor som låg ute
// saknades. app/sitemap.xml/route.ts gjorde samma sak (www 2026-12-03: HIT med
// 13,5 timmars ålder och Nexts huvud för fasta filer): en rutt som heter
// sitemap.xml blir Nexts fasta metadatafil. XML:en i exakt den form Next skrev
// den.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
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
  const src = readFileSync(join(rot, "app", "api", "sidkarta", "route.ts"), "utf8");
  assert.match(src, /export const revalidate = 3600;/);
  assert.doesNotMatch(src, /export const dynamic/);
  assert.match(src, /await getSiteUrls\(\)/);
  assert.match(src, /sitemapXml\(/);
  assert.match(src, /"Content-Type": "application\/xml"/);
  // Samma huvud som sökindexet, som förnyas varje timme på www.
  assert.match(src, /s-maxage=3600, stale-while-revalidate=86400/);
});

test("☠️ /sitemap.xml pekas om till /api/sidkarta", () => {
  const config = readFileSync(join(rot, "next.config.ts"), "utf8");
  assert.match(config, /\{ source: "\/sitemap\.xml", destination: "\/api\/sidkarta" \}/);
});

test("☠️ ingen rutt eller fil under app/ heter sitemap: Next gör den till en fast fil som aldrig förnyas", () => {
  // app/sitemap.ts (Search Console 2026-12-02) och app/sitemap.xml/route.ts
  // (www 2026-12-03) byggdes båda vid deployen och förnyades aldrig.
  const traffar: string[] = [];
  const gå = (katalog: string) => {
    for (const post of readdirSync(katalog, { withFileTypes: true })) {
      if (/^sitemap(\.|$)/i.test(post.name)) traffar.push(join(katalog, post.name).slice(rot.length + 1));
      if (post.isDirectory()) gå(join(katalog, post.name));
    }
  };
  gå(join(rot, "app"));
  assert.deepEqual(traffar, []);
  assert.equal(existsSync(join(rot, "public", "sitemap.xml")), false, "en fast public/sitemap.xml hade gått före omdirigeringen");
});
