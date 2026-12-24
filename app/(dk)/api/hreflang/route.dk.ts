// Svensk varuadress → dansk, för den svenska butikens hreflang. Tom tills butiken är öppen.
import { hamtaInstallningar, hamtaKatalog } from "../../../../lib/dk/data";
import { hreflangKart } from "../../../../lib/dk/synlighed";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  return Response.json(hreflangKart(await hamtaKatalog(), (await hamtaInstallningar()).lage), { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
