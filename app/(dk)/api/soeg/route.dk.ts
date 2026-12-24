import { hamtaKatalog } from "../../../../lib/dk/data";
import { forslagFor } from "../../../../lib/dk/soegesvar";

export async function GET(req: Request): Promise<Response> {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 120);
  const svar = q.length < 2 ? { antal: 0, kategorier: [], varer: [] } : forslagFor(await hamtaKatalog(), q);
  return Response.json(svar, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
