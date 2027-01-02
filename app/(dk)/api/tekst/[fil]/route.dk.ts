// /robots.txt, /sitemap.xml och /llms.txt (rewrites i lib/dk/bygge.ts). En rutt som
// heter sitemap.xml blir annars en fast fil som byggs vid deployen och aldrig ändras.
// Svaret strömmas: sidkartan är 3,8 MB, och ett svar över 4,5 MB kommer annars inte fram.
import { hamtaBlog, hamtaFund, hamtaInstallningar, hamtaKatalog } from "../../../../../lib/dk/data";
import { llmsTxt, robotsTxt, sidkort } from "../../../../../lib/dk/synlighed";
import { strommatXml } from "../../../../../lib/feed/prisjakt-svar";

export const dynamic = "force-dynamic";

const svar = (tekst: string, type: string) =>
  new Response(strommatXml(tekst), { headers: { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
const provIgen = () => new Response("Prøv igen senere", { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "600" } });

export async function GET(_: Request, { params }: { params: Promise<{ fil: string }> }): Promise<Response> {
  const { fil } = await params;
  const inst = await hamtaInstallningar().catch(() => null);
  // ☠️ robots.txt får aldrig fela: då slutar Google läsa hela butiken tills den svarar igen.
  if (fil === "robots") return svar(robotsTxt(inst?.lage ?? null), "text/plain");
  if (fil !== "sitemap" && fil !== "llms") return new Response("Not found", { status: 404 });
  if (!inst) return provIgen();
  try {
    if (fil === "sitemap") return svar(sidkort(await hamtaKatalog(), inst.lage, await hamtaBlog(), (await hamtaFund()).length), "application/xml");
    const llms = llmsTxt(await hamtaKatalog(), inst);
    return llms ? svar(llms, "text/plain") : new Response("Not found", { status: 404 });
  } catch (e) {
    console.error(`[dk-${fil}] gick inte att bygga: ${e instanceof Error ? e.message.slice(0, 160) : "okänt fel"}`);
    return provIgen();
  }
}
