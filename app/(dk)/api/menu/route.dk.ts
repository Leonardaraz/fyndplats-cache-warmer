import { hamtaKatalog } from "../../../../lib/dk/data";
import { kategoribilleder } from "../../../../lib/dk/menu";

export async function GET(): Promise<Response> {
  return Response.json(kategoribilleder(await hamtaKatalog()), { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
