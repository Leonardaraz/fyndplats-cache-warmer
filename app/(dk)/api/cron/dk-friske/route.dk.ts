// Var 15:e minut (vercel.json): sidorna vars pris, lager eller text har ändrats i Wix
// byggs om. Finns bara i det danska bygget.
import { revalidatePath, revalidateTag } from "next/cache";
import { fornyFund, hamtaFund, hamtaKatalog } from "../../../../../lib/dk/data";
import { stierAtForny } from "../../../../../lib/dk/friske";
import { skiftede } from "../../../../../lib/dk/fund";
import { K_DK } from "../../../../../lib/dk/samlingar";
import { fraga } from "../../../../../lib/wix-lager";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
/** Två körningar tillbaka: en som uteblir eller dröjer missar ingenting. */
const TILLBAKA_MS = 35 * 60_000;

export async function GET(req: Request): Promise<Response> {
  const hemlighed = process.env.CRON_SECRET;
  if (!hemlighed || req.headers.get("authorization") !== `Bearer ${hemlighed}`) return Response.json({ ok: false }, { status: 401 });
  const sedan = new Date(Date.now() - TILLBAKA_MS).toISOString();
  const nye = { filter: { _updatedDate: { $gte: { $date: sedan } } }, limit: 1000 };
  const id = (r: Record<string, unknown>) => String(r._id);
  const [priser, varor, kategorier, inst] = await Promise.all([fraga(K_DK.priser, nye), fraga(K_DK.varor, nye), fraga(K_DK.kategorier, nye), fraga(K_DK.installningar, nye)]);
  const aendret = { varer: [...new Set([...priser, ...varor].map(id))], kategorier: kategorier.map(id), alt: inst.length > 0 };
  const fund = skiftede(await hamtaFund(), Date.now());
  if (fund.length) {
    const { varor } = await hamtaKatalog();
    fornyFund(fund.flatMap((id) => varor.get(id)?.adress ?? []));
  }
  if (!aendret.alt && aendret.varer.length + aendret.kategorier.length === 0) return Response.json({ ok: true, sider: 0, fund: fund.length });
  revalidateTag("dk", { expire: 0 });
  const stier = stierAtForny(await hamtaKatalog(), aendret);
  if (stier === "alt") revalidatePath("/", "layout");
  else for (const s of stier) revalidatePath(s);
  return Response.json({ ok: true, sider: stier === "alt" ? "alt" : stier.length, fund: fund.length });
}
