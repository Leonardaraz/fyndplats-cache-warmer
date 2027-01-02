// Flödena till Google, PriceRunner och GoWish. Finns bara när butiken är öppen.
//
// Ett flöde är 25–30 MB. Det strömmas, för ett svar över 4,5 MB kommer annars inte fram, och
// kopian sparas i tre timmar (lib/feed/flodeslager.ts), som i den andra butiken.
import { hamtaHelaVaror, hamtaInstallningar, hamtaKatalog } from "../../../../lib/dk/data";
import { flode, type Flodesnavn } from "../../../../lib/dk/synlighed";
import { anvandbarKopia, anvandbartHuvud, sparaEfterSvaret } from "../../../../lib/feed/kopiesvar";
import { flodessvar, flodessvarUrKopia, huvudsvar } from "../../../../lib/feed/prisjakt-svar";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const FILER: Record<string, Flodesnavn> = { "google.xml": "google", "pricerunner.xml": "pricerunner", "gowish.xml": "gowish" };
const rubriker = { "X-Robots-Tag": "noindex" };
type Props = { params: Promise<{ fil: string }> };

/** Flödets namn, eller null: i stängt läge finns inget flöde, och då läses inte heller varorna. */
const aaben = async (fil: string): Promise<Flodesnavn | null> => (FILER[fil] && (await hamtaInstallningar()).lage === "oppen" ? FILER[fil] : null);
const findesIkke = () => new Response("Not found", { status: 404, headers: rubriker });

export async function GET(request: Request, { params }: Props): Promise<Response> {
  const { fil } = await params;
  const navn = await aaben(fil);
  if (!navn) return findesIkke();
  const kopia = await anvandbarKopia(fil, request, `/feed/${fil}`);
  if (kopia) return flodessvarUrKopia(kopia, { rubriker });
  const byggd = Date.now();
  const xml = flode({ ...(await hamtaKatalog()), varor: await hamtaHelaVaror() }, "oppen", navn) ?? "";
  const svar = flodessvar(xml, request, { rubriker });
  if (svar.ok) sparaEfterSvaret(fil, `/feed/${fil}`, byggd, xml);
  return svar;
}

export async function HEAD(_: Request, { params }: Props): Promise<Response> {
  const { fil } = await params;
  return (await aaben(fil)) ? huvudsvar({ kopia: await anvandbartHuvud(fil), rubriker }) : findesIkke();
}
