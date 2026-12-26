// Sidan efter betalningen frågar här. Svaret bekräftar också ordern om webhooken inte
// hunnit före: båda kör samma funktion, och ordern blir ändå bara en.
import { gennemfoer } from "../../../../../lib/dk/kasse/flow";
import { kassedeps } from "../../../../../lib/dk/kasse/deps";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request): Promise<Response> {
  const { ordre, noegle } = ((await req.json().catch(() => null)) ?? {}) as { ordre?: unknown; noegle?: unknown };
  const svar = (status: string, kroner?: number) => Response.json({ status, kroner }, { headers: { "Cache-Control": "no-store" } });
  if (typeof ordre !== "string" || typeof noegle !== "string") return svar("ukendt");
  try {
    const o = await kassedeps.hent(ordre);
    if (!o || o.noegle !== noegle || !o.betaling) return svar("ukendt");
    const r = await gennemfoer(kassedeps, o.betaling);
    if (r.ok) return svar("ok", Math.round(o.sumOre / 100));
    return svar(r.kode === "ikke_betalt" ? "ikke_betalt" : r.kode === "ukendt" ? "ukendt" : "venter");
  } catch (e) {
    console.error("[dk-kasse] status föll:", e instanceof Error ? e.message.slice(0, 300) : e);
    return svar("venter");
  }
}
