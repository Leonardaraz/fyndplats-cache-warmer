import { modtagSpoergsmaal } from "../../../../lib/dk/spoerg";
import { spoergedeps } from "../../../../lib/dk/spoerg-deps";
import { anropare, taktsparr } from "../../../../lib/takt";

export const dynamic = "force-dynamic";
const faar = taktsparr(5, 10 * 60_000);

export async function POST(req: Request): Promise<Response> {
  if (!faar(anropare(req.headers))) return Response.json({ ok: false, kode: "for_mange" }, { status: 429 });
  try {
    const r = await modtagSpoergsmaal(spoergedeps, await req.json().catch(() => null));
    return Response.json(r, { status: r.ok ? 200 : 422, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[dk-spoerg] föll:", e instanceof Error ? e.message.slice(0, 300) : e);
    return Response.json({ ok: false, kode: "fejl" }, { status: 503 });
  }
}
