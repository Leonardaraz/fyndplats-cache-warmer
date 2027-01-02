// Forslagene i kurven. Adressen bærer kun vareid.
import { hamtaKatalog } from "../../../../lib/dk/data";
import { idListe } from "../../../../lib/dk/favoritter";
import { passerTil } from "../../../../lib/dk/passer";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const forslag = passerTil(idListe(new URL(req.url).searchParams.get("id")), await hamtaKatalog());
  return Response.json(forslag, { headers: { "Cache-Control": "private, max-age=300", "X-Robots-Tag": "noindex" } });
}
