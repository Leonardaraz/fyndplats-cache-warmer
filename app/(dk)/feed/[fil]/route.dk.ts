// Flödena till Google, PriceRunner och GoWish. Finns bara när butiken är öppen.
import { hamtaHelaVaror, hamtaInstallningar, hamtaKatalog } from "../../../../lib/dk/data";
import { flode, type Flodesnavn } from "../../../../lib/dk/synlighed";

export const dynamic = "force-dynamic";
const FILER: Record<string, Flodesnavn> = { "google.xml": "google", "pricerunner.xml": "pricerunner", "gowish.xml": "gowish" };

export async function GET(_: Request, { params }: { params: Promise<{ fil: string }> }): Promise<Response> {
  const navn = FILER[(await params).fil];
  const { lage } = await hamtaInstallningar();
  // I stängt läge finns inget flöde, och då läses inte heller varorna.
  const xml = navn && lage === "oppen" ? flode({ ...(await hamtaKatalog()), varor: await hamtaHelaVaror() }, lage, navn) : null;
  if (!xml) return new Response("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } });
}
