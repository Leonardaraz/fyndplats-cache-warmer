// Sökfilen till sökrutan (lib/dk/soegefil.ts). Som vanlig text, för den typen komprimeras av
// CDN:t. En timme gammal som mest: priset och lagret är alltid dagsfärska på varans sida.
import { hamtaKatalog } from "../../../../lib/dk/data";
import { soegefilText } from "../../../../lib/dk/soegefil";

export async function GET(): Promise<Response> {
  return new Response(soegefilText(await hamtaKatalog()), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" },
  });
}
