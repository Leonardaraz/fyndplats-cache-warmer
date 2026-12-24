// Det danska byggets inställningar (next.config.ts). Ren modul.
//
// ☠️ BARA filer som slutar på .dk.tsx och .dk.ts blir sidor och rutter. Inget svenskt
// finns i det danska bygget: ingen sida, inget jobb, ingen webhook, ingen proxy och inga
// svenska omdirigeringar. Det svenska bygget har standardändelserna och ser inte de danska.

import type { NextConfig } from "next";

export function danskBygge(bas: NextConfig): NextConfig {
  return {
    experimental: bas.experimental,
    images: bas.images,
    headers: bas.headers,
    pageExtensions: ["dk.tsx", "dk.ts"],
    async rewrites() {
      return ["robots.txt", "sitemap.xml", "llms.txt"].map((fil) => ({ source: `/${fil}`, destination: `/api/tekst/${fil.split(".")[0]}` }));
    },
  };
}
