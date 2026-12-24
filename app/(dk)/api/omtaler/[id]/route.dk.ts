// Omtalerne, der ikke er oversat endnu. Hentes først, når kunden trykker på knappen, så
// den svenske tekst ikke ligger på den danske side.
import { hamtaKatalog, hamtaOversatte } from "../../../../../lib/dk/data";
import { hentOmtaler } from "../../../../../lib/dk/motoren";
import { tillSvenske } from "../../../../../lib/dk/omtaler";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  const noindex = { "X-Robots-Tag": "noindex" };
  if (!/^[\w-]{1,60}$/.test(id) || !(await hamtaKatalog()).kort.has(id)) return new Response("Not found", { status: 404, headers: noindex });
  try {
    const [svar, oversatte] = await Promise.all([hentOmtaler(id), hamtaOversatte(id)]);
    return Response.json(tillSvenske(svar, oversatte), { headers: { ...noindex, "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch (e) {
    console.error("[dk-omtaler] hentningen faldt:", e instanceof Error ? e.message.slice(0, 200) : e);
    return new Response("Prøv igen", { status: 503, headers: { ...noindex, "Cache-Control": "no-store" } });
  }
}
