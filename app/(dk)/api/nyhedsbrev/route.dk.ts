// Nyhedsbrevet: tilmeld, bekræft og afmeld. `?afmeld=<id>` er mailprogrammernes egen
// afmeldingsknap (RFC 8058): de sender en POST uden at vise en side.
import { afmeld, bekraeft, tilmeld } from "../../../../lib/dk/nyhedsbrev";
import { nyhedsdeps } from "../../../../lib/dk/nyhedsbrev-deps";
import { anropare, taktsparr } from "../../../../lib/takt";

export const dynamic = "force-dynamic";
const faar = taktsparr(5, 10 * 60_000);

export async function POST(req: Request): Promise<Response> {
  const svar = (r: { ok: boolean }, fejl = 422) => Response.json(r, { status: r.ok ? 200 : fejl, headers: { "Cache-Control": "no-store" } });
  try {
    const knap = new URL(req.url).searchParams.get("afmeld");
    if (knap) return svar(await afmeld(nyhedsdeps, knap));
    const x = ((await req.json().catch(() => null)) ?? {}) as { handling?: unknown; id?: unknown; mejl?: unknown; ja?: unknown; sted?: unknown };
    if (x.handling === "bekraeft") return svar(await bekraeft(nyhedsdeps, x.id));
    if (x.handling === "afmeld") return svar(await afmeld(nyhedsdeps, x.id));
    // Mailen går til den adresse, der står i kaldet, så kaldene tælles pr. afsender.
    if (!faar(anropare(req.headers))) return Response.json({ ok: false, kode: "for_mange" }, { status: 429 });
    return svar(await tilmeld(nyhedsdeps, x));
  } catch (e) {
    console.error("[dk-nyhed] föll:", e instanceof Error ? e.message.slice(0, 300) : e);
    return Response.json({ ok: false, kode: "fejl" }, { status: 503 });
  }
}
