// Medlemsprisen på én vare, for den der er logget ind. Varesiden er den samme for alle og
// ligger gemt hos Vercel, så prisen hentes bagefter, og kun når kagen siger, at nogen er inde.
import { hamtaKatalog } from "../../../../../lib/dk/data";
import { variantMedlemspris } from "../../../../../lib/dk/katalog";
import { minKonto, session } from "../../../../../lib/dk/konto-deps";

export const dynamic = "force-dynamic";

export async function GET(req: Request): Promise<Response> {
  const tomt = (status = 200) => Response.json({ priser: {} }, { status, headers: { "Cache-Control": "no-store" } });
  const id = new URL(req.url).searchParams.get("v") ?? "";
  const s = await session();
  if (!s || !/^[\w-]{1,60}$/.test(id)) return tomt();
  try {
    const { niva } = (await minKonto(s.email)).niveau;
    if (!niva.rabattProcent) return tomt();
    const { varor, priser } = await hamtaKatalog();
    const vare = varor.get(id);
    const ud: Record<string, number> = {};
    for (const v of vare?.varianter ?? []) {
      const p = variantMedlemspris(priser.get(id), v.id, niva.rabattProcent);
      if (p !== null) ud[v.id ?? ""] = p;
    }
    return Response.json({ priser: ud, niveau: niva.namn }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[dk-konto] medlemsprisen föll:", e instanceof Error ? e.message.slice(0, 200) : e);
    return tomt(503);
  }
}
