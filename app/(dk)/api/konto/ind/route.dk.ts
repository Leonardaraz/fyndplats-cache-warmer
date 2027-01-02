import { cookies } from "next/headers";
import { logInd } from "../../../../../lib/dk/konto";
import { kontodeps } from "../../../../../lib/dk/konto-deps";
import { kakaAttribut, SESSION_KAKA, TECKEN_KAKA, teckenAttribut, teckenVarde } from "../../../../../lib/medlem/session";
import { anropare, taktsparr } from "../../../../../lib/takt";

export const dynamic = "force-dynamic";
const faar = taktsparr(20, 10 * 60_000);

export async function POST(req: Request): Promise<Response> {
  if (!faar(anropare(req.headers))) return Response.json({ ok: false, kode: "for_mange" }, { status: 429 });
  const deps = kontodeps();
  if (!deps) return Response.json({ ok: false, kode: "lukket" }, { status: 503 });
  try {
    const x = ((await req.json().catch(() => null)) ?? {}) as { mejl?: unknown; kode?: unknown; token?: unknown };
    const r = await logInd(deps, x);
    if (!r.ok) return Response.json(r, { status: 422, headers: { "Cache-Control": "no-store" } });
    const https = new URL(req.url).protocol === "https:";
    const kager = await cookies();
    kager.set(SESSION_KAKA, r.token, kakaAttribut(r.maxAgeS, https));
    kager.set(TECKEN_KAKA, teckenVarde("privat"), teckenAttribut(r.maxAgeS, https));
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[dk-konto] login föll:", e instanceof Error ? e.message.slice(0, 300) : e);
    return Response.json({ ok: false, kode: "fejl" }, { status: 503 });
  }
}
