import { getProductsFarska } from "../../../lib/products";
import { packaSokfil, sokfilText } from "../../../lib/sok-fil";
import { indexrader } from "../../../lib/sok-indexrader";
import { sokkatalog } from "../../../lib/sok-katalog";

// Sökfilen: varje varas namn, adress, bild, pris och kategorier, i kolumner
// (lib/sok-fil.ts, 2026-12-27). Sökrutan hämtar den en gång när någon rör den
// och söker sedan i webbläsaren, utan ett anrop per tangent.
export const revalidate = 3600;

// Samma cache som /api/search-index, och av samma skäl: utan huvudet cachas
// rutten aldrig av CDN:t, och max-age är lika lång som s-maxage för att svaret
// bär sin ålder med sig.
const CACHE = "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400";

export async function GET() {
  // Högst en timme gammal katalog (lib/katalog-alder.ts), i sökningens ordning:
  // populärast först och sedan nyast, som söksidan (lib/sok-katalog.ts).
  const products = await sokkatalog(await getProductsFarska());
  const { rader, kat, forrad } = await indexrader(products);
  // Två rader JSON: sökningen först, bilderna sist (lib/sok-fil.ts). Som vanlig
  // text, för den typen komprimeras av CDN:t.
  return new Response(sokfilText(packaSokfil(rader, kat, forrad)), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": CACHE } });
}
