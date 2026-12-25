// Var 15:e minut (vercel.json): sidorna vars pris, lager eller text har ändrats i Wix
// byggs om. Finns bara i det danska bygget.
import { revalidatePath } from "next/cache";
import { hamtaFund, hamtaKatalog } from "../../../../../lib/dk/data";
import { stierAtForny } from "../../../../../lib/dk/friske";
import { skiftede } from "../../../../../lib/dk/fund";
import { K_DK } from "../../../../../lib/dk/samlingar";
import { allaRader } from "../../../../../lib/wix-lager";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/** Två körningar tillbaka: en som uteblir eller dröjer missar ingenting. */
const TILLBAKA_MS = 35 * 60_000;

export async function GET(req: Request): Promise<Response> {
  const hemlighed = process.env.CRON_SECRET;
  if (!hemlighed || req.headers.get("authorization") !== `Bearer ${hemlighed}`) return Response.json({ ok: false }, { status: 401 });
  const sedan = new Date(Date.now() - TILLBAKA_MS).toISOString();
  const nye = { filter: { _updatedDate: { $gte: { $date: sedan } } }, falt: ["_id", "adress", "vare"] };
  const [priser, varor, kategorier, inst, fundrader] = await Promise.all([K_DK.priser, K_DK.varor, K_DK.kategorier, K_DK.installningar, K_DK.fund].map((k) => allaRader(k, nye)));
  const id = (r: Record<string, unknown>) => String(r._id);
  const fund = [...new Set([...skiftede(await hamtaFund(true), Date.now()), ...fundrader.map((r) => String(r.vare))])];
  const aendret = {
    varer: [...new Set([...priser, ...varor].map(id))],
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
  return Response.json({ ok: true, sider: stier === "alt" ? "alt" : stier.length, fund: fund.length });
}
