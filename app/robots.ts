import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // /admin/* är proxy-gated (404 utan ADMIN_SECRET) men disallow:as ändå.
      // /tack + /sparning hålls ur indexet med <meta robots noindex> (respektive
      // page.tsx) och ska därför INTE disallow:as — Disallow + noindex är
      // motsägelsefullt: crawlern når aldrig taggen. Samma princip som /sok:
      // den är crawl-bar just för att Google ska kunna se dess noindex
      // (app/sok/page.tsx). Allow + noindex håller sidorna ur indexet korrekt.
      //
      // /api/medlem/ (Search Console 2026-12-02): produktsidans HTML bär
      // adressen till medlemspriset (/api/medlem/priser?p=…, lib/medlem/tidig.ts)
      // som text i ett skript, så Google hittade och hämtade en adress per
      // produkt. Den svarar 200 med {"medlemspris":false,"skal":"utloggad"}, och
      // 71 av de 1 000 adresserna i "Genomsökt – inte indexerad" var sådana.
      // Bara en inloggad medlem anropar rutterna (tecknet fp_medlem_inne), så
      // Googlebot behöver dem aldrig för att rita sidan. Spärren hindrar bara
      // hämtningen; ingen av rutterna är en sida som ska indexeras.
      //
      // ☠️ Stäng aldrig hela /api/: bildsitemapen (/api/feed/image-sitemap.xml)
      // och listsidornas /api/lista ligger där, och Google läser båda.
      disallow: ["/admin", "/api/medlem/"],
    },
    // Multipla sitemaps: huvud-sitemap (sidor + produkter) + image-sitemap
    // (produktbilder för Google Bilder). Robots-specifikationen tillåter array,
    // och Google/Bing plockar båda som separata submissions.
    sitemap: [
      "https://www.fyndplats.se/sitemap.xml",
      "https://www.fyndplats.se/api/feed/image-sitemap.xml",
    ],
  };
}
