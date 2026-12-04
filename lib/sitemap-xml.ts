// lib/sitemap-xml.ts
//
// Sitemapens XML, i exakt samma form som Nexts egen sitemap-rutt skrev den
// (resolveSitemap i next/dist/build/webpack/loaders/metadata/resolve-route-data.js):
// en <url> per adress med loc, lastmod när det finns ett äkta datum,
// changefreq och priority. lib/sitemap-xml.test.ts jämför med Nexts funktion.
//
// VARFÖR EGEN XML (Search Console 2026-12-02). app/sitemap.ts hade
// `revalidate = 3600`, men sitemapen byggdes under deployen och förnyades
// aldrig: den nyaste ändringen i den var 03:18 samma morgon, CDN:en svarade HIT
// med 14 timmars ålder, och 80 varor som låg ute saknades. Rutter med egen
// GET och `revalidate` förnyas som de ska (llms.txt, sökindexet), så sitemapen
// är nu en sådan: app/api/sidkarta/route.ts, som /sitemap.xml pekas om till
// (en rutt som heter sitemap.xml blir en fast fil, se rutten).
//
// Lövmodul utan importer, så att node --test kan ladda den.

export type SitemapRad = {
  url: string;
  lastModified?: Date | string;
  changeFrequency?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
};

/** Tecknen som inte får stå oskyddade i XML. Våra adresser har inga, men en framtida slug ska inte kunna förstöra filen. */
function xml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export function sitemapXml(rader: readonly SitemapRad[]): string {
  let ut = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  for (const r of rader) {
    ut += `<url>\n<loc>${xml(r.url)}</loc>\n`;
    if (r.lastModified) ut += `<lastmod>${r.lastModified instanceof Date ? r.lastModified.toISOString() : xml(r.lastModified)}</lastmod>\n`;
    if (r.changeFrequency) ut += `<changefreq>${r.changeFrequency}</changefreq>\n`;
    if (typeof r.priority === "number") ut += `<priority>${r.priority}</priority>\n`;
    ut += "</url>\n";
  }
  return `${ut}</urlset>\n`;
}
