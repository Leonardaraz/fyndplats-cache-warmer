import { bedOmKode } from "../../../../../lib/dk/konto";
import { kontodeps } from "../../../../../lib/dk/konto-deps";
import { anropare, taktsparr } from "../../../../../lib/takt";

export const dynamic = "force-dynamic";
const faar = taktsparr(8, 10 * 60_000);

export async function POST(req: Request): Promise<Response> {
  const ip = anropare(req.headers);
  if (!faar(ip)) return Response.json({ ok: false, kode: "for_mange" }, { status: 429 });
  const deps = kontodeps();
  if (!deps) return Response.json({ ok: false, kode: "lukket" }, { status: 503 });
  try {
    const { mejl } = ((await req.json().catch(() => null)) ?? {}) as { mejl?: unknown };
    const r = await bedOmKode(deps, { mejl, ip });
    return Response.json(r, { status: r.ok ? 200 : 422, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[dk-konto] koden föll:", e instanceof Error ? e.message.slice(0, 300) : e);
    return Response.json({ ok: false, kode: "fejl" }, { status: 503 });
  }
}
