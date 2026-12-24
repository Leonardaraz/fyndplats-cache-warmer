// En gång i timmen (vercel.json): mejlar kunder som väntar på en vara som finns igen.
// Finns bara i det danska bygget.
import { sendBeskeder } from "../../../../../lib/dk/besked";
import { beskeddeps } from "../../../../../lib/dk/besked-deps";
import { hamtaInstallningar } from "../../../../../lib/dk/data";
import { tillatelser } from "../../../../../lib/dk/lage";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request): Promise<Response> {
  const hemlighed = process.env.CRON_SECRET;
  if (!hemlighed || req.headers.get("authorization") !== `Bearer ${hemlighed}`) return Response.json({ ok: false }, { status: 401 });
  if (!tillatelser((await hamtaInstallningar()).lage).kop) return Response.json({ ok: true, hoppad: "butiken är inte öppen" });
  const r = await sendBeskeder(beskeddeps());
  return Response.json({ ok: r.fejl === 0, ...r }, { status: r.fejl ? 500 : 200 });
}
