// Räknar korgen: raderna in (vara, variant, antal), priserna och summan ut.
import { farskRakning, farskaInstallningar } from "../../../../lib/dk/data";
import { minRabat } from "../../../../lib/dk/konto-deps";
import { tillatelser } from "../../../../lib/dk/lage";

export async function POST(req: Request): Promise<Response> {
  if (!tillatelser((await farskaInstallningar()).lage).kop) return Response.json({ fejl: "Butikken er ikke åben endnu." }, { status: 403 });
  const krop = (await req.json().catch(() => null)) as { rader?: unknown } | null;
  try {
    return Response.json(await farskRakning(krop?.rader, await minRabat()), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[dk/kurv] kunde inte räkna korgen", err);
    return Response.json({ fejl: "Vi kunne ikke hente priserne." }, { status: 503 });
  }
}
