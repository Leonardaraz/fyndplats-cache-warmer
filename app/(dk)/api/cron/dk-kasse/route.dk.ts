// Var 15:e minut (vercel.json): tar betalningar, ordrar och återbetalningar som blev
// liggande. Finns bara i det danska bygget.
import { koerJobbet } from "../../../../../lib/dk/kasse/job";
import { harStripe } from "../../../../../lib/kassa/stripe";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request): Promise<Response> {
  const hemlighed = process.env.CRON_SECRET;
  if (!hemlighed || req.headers.get("authorization") !== `Bearer ${hemlighed}`) return Response.json({ ok: false }, { status: 401 });
  if (!harStripe()) return Response.json({ ok: true, hoppad: "stripe saknas" });
  const svar = await koerJobbet(40_000);
  return Response.json(svar, { status: svar.ok ? 200 : 500 });
}
