// Var 15:e minut (vercel.json): sidorna vars pris, lager eller text har ändrats i Wix
// byggs om, och nya texter anmäls till Bing. Finns bara i det danska bygget.
import { revalidatePath } from "next/cache";
import { farskaInstallningar, hamtaBlog, hamtaFund, hamtaKatalog } from "../../../../../lib/dk/data";
import { attAnmaela, stierAtForny } from "../../../../../lib/dk/friske";
import { skiftede } from "../../../../../lib/dk/fund";
import { anmeld } from "../../../../../lib/dk/indexnow";
import { K_DK } from "../../../../../lib/dk/samlingar";
import { sider } from "../../../../../lib/dk/synlighed";
import { allaRader } from "../../../../../lib/wix-lager";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/** Två körningar tillbaka: en som uteblir eller dröjer missar ingenting. */
const TILLBAKA_MS = 35 * 60_000;
/** Anmälan till Bing går en gång: bara det som ändrats sedan förra körningen. */
const ANMAEL_MS = 16 * 60_000;

export async function GET(req: Request): Promise<Response> {
  const hemlighed = process.env.CRON_SECRET;
  if (!hemlighed || req.headers.get("authorization") !== `Bearer ${hemlighed}`) return Response.json({ ok: false }, { status: 401 });
  const [priser, varor, kategorier, inst, fundrader, omtaler] = await andrade(TILLBAKA_MS, K_DK.priser, K_DK.varor, K_DK.kategorier, K_DK.installningar, K_DK.fund, K_DK.anmeldelser);
  const id = (r: Record<string, unknown>) => String(r._id);
  const fund = [...new Set([...skiftede(await hamtaFund(true), Date.now()), ...fundrader.map((r) => String(r.vare))])];
  const aendret = {
    varer: [...new Set([...[...priser, ...varor].map(id), ...omtaler.map((r) => String(r.vare))])],
    adresser: varor.flatMap((r) => (typeof r.adress === "string" ? [r.adress] : [])),
    kategorier: kategorier.map(id),
    fund,
    alt: inst.length > 0,
  };
  if (!aendret.alt && aendret.varer.length + aendret.kategorier.length + fund.length === 0) return Response.json({ ok: true, sider: 0, fund: 0 });
  const stier = stierAtForny(await hamtaKatalog(true), aendret);
  // ☠️ Bara sidorna, aldrig ett märke: varje sida läser katalogen, och ett märke på den hade byggt om alla.
  if (stier === "alt") revalidatePath("/", "layout");
  else for (const s of stier) revalidatePath(s);
  const anmaelda = varor.length + kategorier.length + inst.length ? await anmaelNya().catch((e) => (console.warn("[dk-friske] anmälan föll:", e instanceof Error ? e.message.slice(0, 200) : e), 0)) : 0;
  return Response.json({ ok: true, anmaelda, sider: stier === "alt" ? "alt" : stier.length, fund: fund.length });
}

const andrade = (ms: number, ...samlingar: string[]) =>
  Promise.all(samlingar.map((k) => allaRader(k, { filter: { _updatedDate: { $gte: { $date: new Date(Date.now() - ms).toISOString() } } }, falt: ["_id", "adress", "vare"] })));

/** Bing läser om sidorna samma dag i stället för nästa gång den går förbi. */
async function anmaelNya(): Promise<number> {
  const [[varor, kategorier, inst], butik, { lage }, blog, fund] = await Promise.all([andrade(ANMAEL_MS, K_DK.varor, K_DK.kategorier, K_DK.installningar), hamtaKatalog(), farskaInstallningar(), hamtaBlog(), hamtaFund()]);
  const alla = sider(butik, lage, blog, fund.length).map((x) => x.sti);
  return anmeld(attAnmaela(alla, { alt: inst.length > 0, varor, kategorier }));
}
