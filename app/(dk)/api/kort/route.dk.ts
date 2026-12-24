// Kortene til kundens favoritter. Adressen bærer kun vareid.
import { hamtaKatalog } from "../../../../lib/dk/data";
import { idListe } from "../../../../lib/dk/favoritter";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const { kort } = await hamtaKatalog();
  const lista = idListe(new URL(req.url).searchParams.get("id")).flatMap((id) => kort.get(id) ?? []);
  return Response.json(lista, { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
}
