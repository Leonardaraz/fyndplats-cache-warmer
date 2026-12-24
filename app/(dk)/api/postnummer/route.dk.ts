// Postnummer → ort. Listan är offentlig (GeoNames, CC BY 4.0) och ligger i data/.
import postnumre from "../../../../data/dk-postnumre.json";

export async function GET(req: Request): Promise<Response> {
  const nr = new URL(req.url).searchParams.get("nr") ?? "";
  const by = /^\d{4}$/.test(nr) ? ((postnumre as Record<string, string>)[nr] ?? null) : null;
  return Response.json({ by }, { headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" } });
}
