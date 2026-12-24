import { hamtaKatalog } from "../../../../lib/dk/data";
import { menyBilder } from "../../../../lib/dk/menu";

export async function GET(): Promise<Response> {
  return Response.json(menyBilder(await hamtaKatalog()), { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
