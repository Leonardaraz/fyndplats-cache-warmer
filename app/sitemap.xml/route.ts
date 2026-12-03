// GET /sitemap.xml
//
// Sitemapen är en tunn projektion av lib/site-urls#getSiteUrls, samma källa
// som IndexNow-pingen och SEO-kollen, så de tre kan aldrig glida isär. /sok,
// /tack och /admin/* står inte där och hamnar därför aldrig här.
//
// ☠️ VARFÖR EN EGEN RUTT OCH INTE app/sitemap.ts (Search Console 2026-12-02).
// app/sitemap.ts hade `revalidate = 3600`, men Next byggde sitemapen under
// deployen och förnyade den aldrig: den nyaste ändringen i den var 03:18 samma
// morgon, CDN:en svarade HIT med 14 timmars ålder, och 80 varor som låg ute
// saknades. Rutter med egen GET och `revalidate` förnyas som de ska (llms.txt
// och sökindexet var minuter gamla samma kväll), så sitemapen är nu en sådan.
// XML:en skrivs i Nexts egen form (lib/sitemap-xml.ts).
//
// ISR, en timme: den sparade kopian serveras direkt medan en ny byggs i
// bakgrunden. Search Console har en egen timeout och ska aldrig vänta på ett
// bygge (mätt 2026-08-24: 24,4 s med kalla Wix-cachar).
//
// Mätt på förhandsbygget 2026-12-02: första hämtningen MISS, sedan HIT med
// växande ålder, fortfarande HIT efter elva minuter. Byggets tabell visar
// "10m": bildbetygen (lib/image-scores.ts) hämtas med revalidate 600, och den
// tiden räknas in när sitemapen ritas i samma körning som katalogen hämtas
// från Wix. Läses katalogen ur minnet eller ur kopian gäller timmen här.
// ☠️ Tabellen bevisar inget: den gamla app/sitemap.ts stod också som "10m" och
// svarade ändå HIT med 15 timmars ålder. Beviset är att sökindexet, en rutt av
// samma slag, svarade STALE efter sin timme och var 16 s gammalt nästa gång.
// Storleken är ingen spärr: sitemapen är 1,9 MB och sökindexet 2,6 MB, medan
// flödena som route-ISR aldrig byggde om var 10–19 MB (CLAUDE.md).
//
// Listan byggs på en färsk katalog som kastar på reservkatalogen
// (lib/site-urls.ts): en ombyggnad som kastar behåller den förra sitemapen
// (lib/hel-katalog.ts).
import { getSiteUrls } from "@/lib/site-urls";
import { sitemapXml } from "@/lib/sitemap-xml";

export const runtime = "nodejs";
export const revalidate = 3600;

export async function GET(): Promise<Response> {
  const urls = await getSiteUrls();
  const xml = sitemapXml(
    urls.map((u) => ({ url: u.url, lastModified: u.lastModified, changeFrequency: u.changeFrequency, priority: u.priority })),
  );
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
