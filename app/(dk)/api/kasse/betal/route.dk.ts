// Kunden trycker på "Betal": orderraden och reservationen skapas. Inget är draget.
import { betal } from "../../../../../lib/dk/kasse/flow";
import { kassedeps } from "../../../../../lib/dk/kasse/deps";
import { anropare, taktsparr } from "../../../../../lib/takt";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const faar = taktsparr(20, 10 * 60_000);
const STATUS: Record<string, number> = { lukket: 403, tom: 400, felter: 422, aendret: 409, allerede: 200 };

export async function POST(req: Request): Promise<Response> {
  if (!faar(anropare(req.headers))) return Response.json({ ok: false, kode: "for_mange" }, { status: 429 });
  const krop = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!krop || typeof krop !== "object") return Response.json({ ok: false, kode: "tom" }, { status: 400 });
  try {
    const svar = await betal(kassedeps, krop);
    return Response.json(svar, { status: svar.ok ? 200 : (STATUS[svar.kode] ?? 400), headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[dk-kasse] betal föll:", e instanceof Error ? e.message.slice(0, 300) : e);
    return Response.json({ ok: false, kode: "fejl" }, { status: 503 });
  }
}
