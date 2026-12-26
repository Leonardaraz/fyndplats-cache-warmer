// Kunden har skrevet sin mail i kassen. Er hun tilmeldt nyhedsbrevet, husker vi kurven.
// ☠️ Svaret er altid det samme: det røber ikke, om adressen er tilmeldt.
import { husk } from "../../../../../lib/dk/kurvhusk";
import { huskedeps } from "../../../../../lib/dk/nyhedsbrev-deps";
import { anropare, taktsparr } from "../../../../../lib/takt";

export const dynamic = "force-dynamic";
const faar = taktsparr(20, 10 * 60_000);

export async function POST(req: Request): Promise<Response> {
  if (faar(anropare(req.headers)))
    try {
      await husk(huskedeps, await req.json().catch(() => null));
    } catch (e) {
      console.error("[dk-kurv] korgen gick inte att spara:", e instanceof Error ? e.message.slice(0, 300) : e);
    }
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
