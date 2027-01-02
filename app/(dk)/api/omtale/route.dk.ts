import { modtagAnmeldelse } from "../../../../lib/dk/anmeldelse";
import { anmeldelsesdeps } from "../../../../lib/dk/anmeldelse-deps";
import { anropare, taktsparr } from "../../../../lib/takt";

export const dynamic = "force-dynamic";
const faar = taktsparr(20, 10 * 60_000);

export async function POST(req: Request): Promise<Response> {
  if (!faar(anropare(req.headers))) return Response.json({ ok: false, kode: "for_mange" }, { status: 429 });
  try {
    const r = await modtagAnmeldelse(anmeldelsesdeps, await req.json().catch(() => null));
    return Response.json(r, { status: r.ok ? 200 : r.kode === "ordre" ? 403 : 422, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[dk-omtale] föll:", e instanceof Error ? e.message.slice(0, 300) : e);
    return Response.json({ ok: false, kode: "fejl" }, { status: 503 });
  }
}
