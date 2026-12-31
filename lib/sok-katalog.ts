// lib/sok-katalog.ts
//
// Katalogen i den ordning sökningen rankar den, med betygen (2026-12-27).
// Sökindexet (app/api/search-index) och söksidan (app/sok) går båda hit, så att
// lika bra träffar står i samma ordning i sökrutan och på resultatsidan
// (lib/sok-ordning.ts). Bara på servern: betygen läses över nätet.

import type { Product } from "./products";
import { getReviewAggregates } from "./review-aggregates";
import { katalogensSokordning, ordnadKatalog, popularastForst } from "./sok-ordning";
import { popularScore } from "./sort-products";

export async function sokkatalog(katalog: Product[]): Promise<Product[]> {
  // Räknad en gång per katalog, alltså högst en gång i timmen per serverinstans.
  const klar = ordnadKatalog(katalog);
  if (klar) return klar;
  const betyg = await getReviewAggregates();
  const poang = (p: Product) => popularScore({ popularity: p.popularity, rating: betyg[p.id] });
  // Föll betygen är ordningen ofullständig: den gäller den här sökningen men sparas inte.
  if (Object.keys(betyg).length === 0) return popularastForst(katalog, poang);
  return katalogensSokordning(katalog, poang);
}
