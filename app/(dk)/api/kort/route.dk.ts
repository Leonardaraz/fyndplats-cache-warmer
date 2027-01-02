// Kortene til kundens favoritter (id), og kortet til spørgsmålet om en vare (adresse).
import { hamtaKatalog } from "../../../../lib/dk/data";
import { idListe } from "../../../../lib/dk/favoritter";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const { kort, adresser } = await hamtaKatalog();
  const q = new URL(req.url).searchParams;
  const lista = [...idListe(q.get("id")), adresser.get(q.get("adresse") ?? "") ?? ""].flatMap((id) => kort.get(id) ?? []);
  return Response.json(lista, { headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" } });
}
