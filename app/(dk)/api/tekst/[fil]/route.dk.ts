// /robots.txt, /sitemap.xml och /llms.txt (rewrites i lib/dk/bygge.ts). En rutt som
// heter sitemap.xml blir annars en fast fil som byggs vid deployen och aldrig ändras.
// Svaret strömmas: sidkartan är 3,8 MB, och ett svar över 4,5 MB kommer annars inte fram.
import { hamtaBlog, hamtaFund, hamtaInstallningar, hamtaKatalog } from "../../../../../lib/dk/data";
import { llmsTxt, robotsTxt, sidkort } from "../../../../../lib/dk/synlighed";
import { strommatXml } from "../../../../../lib/feed/prisjakt-svar";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ fil: string }> }): Promise<Response> {
  const { fil } = await params;
  const inst = await hamtaInstallningar();
  const svar = (tekst: string, type: string) => new Response(strommatXml(tekst), { headers: { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": "public, s-maxage=600, stale-while-revalidate=3600" } });
  if (fil === "robots") return svar(robotsTxt(inst.lage), "text/plain");
  if (fil === "sitemap") return svar(sidkort(await hamtaKatalog(), inst.lage, await hamtaBlog(), (await hamtaFund()).length), "application/xml");
  const llms = fil === "llms" ? llmsTxt(await hamtaKatalog(), inst) : "";
  return llms ? svar(llms, "text/plain") : new Response("Not found", { status: 404 });
}
