// Flödena till Google, PriceRunner och GoWish. Finns bara när butiken är öppen.
//
// Google har /feed/google.xml. ☠️ PriceRunner och GoWish har bara hemliga adresser, som i den
// andra butiken (Leonard 2026-11-26, lib/feed/hemlig-adress.ts). Loggen bär flödets namn,
// aldrig adressen, så rutten läser aldrig anropets adress.
//
// Ett flöde är 25–30 MB. Det strömmas, för ett svar över 4,5 MB kommer annars inte fram, och
// kopian sparas i tre timmar (lib/feed/flodeslager.ts). Går flödet inte att bygga svarar rutten
// 503, och läsaren behåller det förra.
import { hamtaHelaVaror, hamtaInstallningar, hamtaKatalog } from "../../../../lib/dk/data";
import { flode, type Flodesnavn } from "../../../../lib/dk/synlighed";
import { HEMLIGA_FLODEN, hemligtFlode } from "../../../../lib/feed/hemlig-adress";
import { anvandbarKopia, anvandbartHuvud, sparaEfterSvaret } from "../../../../lib/feed/kopiesvar";
import { arTomtFlode, flodessvar, flodessvarUrKopia, huvudsvar } from "../../../../lib/feed/prisjakt-svar";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const rubriker = { "X-Robots-Tag": "noindex" };
type Props = { params: Promise<{ fil: string }> };
/** Flödet, kopians namn och namnet i loggen. */
type Aaben = { navn: Flodesnavn; kopi: string; logg: string };

/** Flödet som filnamnet är adressen till, eller null. I stängt läge finns inget flöde, och då läses inte heller varorna. */
async function aaben(fil: string): Promise<Aaben | null> {
  const hemligt = hemligtFlode(fil);
  if ((!hemligt && fil !== "google.xml") || (await hamtaInstallningar()).lage !== "oppen") return null;
  return hemligt
    ? { navn: hemligt === "gowish.xml" ? "gowish" : "pricerunner", kopi: hemligt, logg: HEMLIGA_FLODEN[hemligt].namn }
    : { navn: "google", kopi: fil, logg: "/feed/google.xml" };
}

const findesIkke = () => new Response("Not found", { status: 404, headers: { ...rubriker, "Cache-Control": "no-store" } });

export async function GET(request: Request, { params }: Props): Promise<Response> {
  let logg = "flödet";
  try {
    const flodet = await aaben((await params).fil);
    if (!flodet) return findesIkke();
    logg = flodet.logg;
    const { navn, kopi } = flodet;
    const gemt = await anvandbarKopia(kopi, request, logg);
    if (gemt) return flodessvarUrKopia(gemt, { rubriker });
    const byggd = Date.now();
    const xml = flode({ ...(await hamtaKatalog()), varor: await hamtaHelaVaror() }, "oppen", navn) ?? "";
    if (arTomtFlode(xml)) throw new Error("ingen vare");
    sparaEfterSvaret(kopi, logg, byggd, xml);
    return flodessvar(xml, undefined, { rubriker });
  } catch (e) {
    console.error(`[flode] ${logg} byggdes inte: ${e instanceof Error ? e.message.slice(0, 160) : "okänt fel"}`);
    return new Response("Flødet kan ikke bygges lige nu", { status: 503, headers: { ...rubriker, "Cache-Control": "no-store", "Retry-After": "600" } });
  }
}

export async function HEAD(_: Request, { params }: Props): Promise<Response> {
  const flodet = await aaben((await params).fil);
  return flodet ? huvudsvar({ kopia: await anvandbartHuvud(flodet.kopi), rubriker }) : findesIkke();
}
