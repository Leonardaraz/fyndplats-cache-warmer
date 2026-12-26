// Hela listan för en kategori, när den är för lång för att skickas med sidan. Med
// ?under=1500 bara varorna under beloppet (prissidorna).
import { hamtaKatalog } from "../../../../../lib/dk/data";
import { GRAENSER, under } from "../../../../../lib/dk/prissider";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }): Promise<Response> {
  const hela = (await hamtaKatalog()).listor.get((await params).slug);
  const belopp = new URL(req.url).searchParams.get("under");
  const lista = belopp === null ? hela : GRAENSER.includes(Number(belopp)) && hela ? under(hela, Number(belopp)) : undefined;
  if (!lista) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  return Response.json(lista, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=86400", "X-Robots-Tag": "noindex" } });
}
