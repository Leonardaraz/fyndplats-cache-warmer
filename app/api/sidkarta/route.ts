// GET /api/sidkarta: sitemapen. /sitemap.xml pekas hit (next.config.ts,
// rewrites), så adressen som Google, robots.txt och Search Console känner är
// densamma.
//
// Sitemapen är en tunn projektion av lib/site-urls#getSiteUrls, samma källa
// som IndexNow-pingen och SEO-kollen, så de tre kan aldrig glida isär. /sok,
// /tack och /admin/* står inte där och hamnar därför aldrig här.
//
// ☠️ RUTTEN FÅR INTE HETA "sitemap" (mätt på www 2026-12-03). Next behandlar
// en rutt vars adress heter sitemap.xml som den fasta metadatafilen: den
// byggdes en gång under deployen och serverades sedan med Nexts huvud för
// fasta filer, `public, max-age=0, must-revalidate`, i stället för ruttens
// eget. `revalidate = 3600` och Cache-Control ignorerades, och Vercel svarade
// HIT med 13,5 timmars ålder. Sökindexet och llms.txt, rutter av samma slag
// på andra adresser, förnyades samtidigt varje timme med sina egna huvuden.
// Samma sak hände den gamla app/sitemap.ts (Search Console 2026-12-02) och
// app/sitemap.xml/route.ts (2026-12-02–03). lib/sitemap-xml.test.ts fäller om
// en rutt med det namnet kommer tillbaka.
//
// ISR, en timme, och samma Cache-Control som sökindexet: den sparade kopian
// serveras direkt medan en ny byggs i bakgrunden. Search Console har en egen
// timeout och ska aldrig vänta på ett bygge (mätt 2026-08-24: 24,4 s med
// kalla Wix-cachar). XML:en skrivs i Nexts egen form (lib/sitemap-xml.ts).
//
// Listan byggs på en färsk katalog som kastar på reservkatalogen
// (lib/site-urls.ts): en ombyggnad som kastar behåller den förra sitemapen
// (lib/hel-katalog.ts).
import { getSiteUrls } from "@/lib/site-urls";
import { sitemapXml } from "@/lib/sitemap-xml";

export const runtime = "nodejs";
export const revalidate = 3600;

/** Samma som sökindexet (app/api/search-index), som förnyas varje timme på www. */
const CACHE = "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400";

export async function GET(): Promise<Response> {
  const urls = await getSiteUrls();
  const xml = sitemapXml(
    urls.map((u) => ({ url: u.url, lastModified: u.lastModified, changeFrequency: u.changeFrequency, priority: u.priority })),
  );
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": CACHE,
    },
  });
}
