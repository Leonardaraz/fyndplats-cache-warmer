// Det danska byggets inställningar (next.config.ts). Ren modul.
//
// ☠️ BARA filer som slutar på .dk.tsx och .dk.ts blir sidor och rutter. Inget svenskt
// finns i det danska bygget: ingen sida, inget jobb, ingen webhook, ingen proxy och inga
// svenska omdirigeringar. Det svenska bygget har standardändelserna och ser inte de danska.

import type { NextConfig } from "next";

export function danskBygge(bas: NextConfig, losen = process.env.BUTIK_LOSEN ?? ""): NextConfig {
  return {
    experimental: bas.experimental,
    images: bas.images,
    headers: bas.headers,
    // Med ett lösenord kommer inloggningen med i bygget (proxy.las.ts).
    pageExtensions: ["dk.tsx", "dk.ts", ...(losen ? ["las.ts"] : [])],
    async rewrites() {
      return ["robots.txt", "sitemap.xml", "llms.txt"].map((fil) => ({ source: `/${fil}`, destination: `/api/tekst/${fil.split(".")[0]}` }));
    },
  };
}
