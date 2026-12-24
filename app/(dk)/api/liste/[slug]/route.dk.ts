// Hela listan för en kategori, när den är för lång för att skickas med sidan.
import { hamtaKatalog } from "../../../../../lib/dk/data";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const lista = (await hamtaKatalog()).listor.get((await params).slug);
  if (!lista) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  return Response.json(lista, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=86400", "X-Robots-Tag": "noindex" } });
}
