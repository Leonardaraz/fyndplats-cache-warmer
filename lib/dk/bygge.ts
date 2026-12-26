// Det danska byggets inställningar (next.config.ts). Ren modul.
//
// ☠️ BARA filer som slutar på .dk.tsx och .dk.ts blir sidor och rutter. Inget svenskt
// finns i det danska bygget: ingen sida, inget jobb, ingen webhook, ingen proxy och inga
// svenska omdirigeringar. Det svenska bygget har standardändelserna och ser inte de danska.

import type { NextConfig } from "next";

export function danskBygge(bas: NextConfig, losen = process.env.BUTIK_LOSEN ?? ""): NextConfig {
  return {
    experimental: bas.experimental,
    // Bredderna står i varje bilds srcset. Halva listan räcker för kort, varusida och
    // skärmar med dubbel täthet, och kategorisidan blir hälften så tung.
    images: { ...bas.images, imageSizes: [64, 128, 265, 384, 530], deviceSizes: [640, 828, 1200, 1920] },
    headers: bas.headers,
    // Med ett lösenord kommer inloggningen med i bygget (proxy.las.ts).
    pageExtensions: ["dk.tsx", "dk.ts", ...(losen ? ["las.ts"] : [])],
    async rewrites() {
      return ["robots.txt", "sitemap.xml", "llms.txt"].map((fil) => ({ source: `/${fil}`, destination: `/api/tekst/${fil.split(".")[0]}` }));
    },
  };
}
