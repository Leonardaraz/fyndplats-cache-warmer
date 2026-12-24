// Stripes webhook för den danska kassan. Kontot kan delas med andra kassor: bara
// betalningar med vår `metadata.kalla` gör något (gennemfoer i flow.ts).
//
// ☠️ Händelsen är bara en knuff. Betalningen läses alltid om hos Stripe.
import { gennemfoer } from "../../../../../lib/dk/kasse/flow";
import { kassedeps } from "../../../../../lib/dk/kasse/deps";
import { provaWebhook } from "../../../../../lib/kassa/stripe";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const VEDKOMMER = new Set(["payment_intent.amount_capturable_updated", "payment_intent.succeeded"]);

export async function POST(req: Request): Promise<Response> {
  const hemlighed = process.env.STRIPE_WEBHOOK_SECRET;
  if (!hemlighed) return Response.json({ ok: false }, { status: 503 });
  const p = provaWebhook(await req.text(), req.headers.get("stripe-signature"), hemlighed);
  if (!p.ok) return Response.json({ ok: false, orsak: p.orsak }, { status: 400 });
  if (!VEDKOMMER.has(p.handelse.type)) return Response.json({ ok: true, hoppad: p.handelse.type });
  const id = (p.handelse.data.object as { id?: string }).id ?? "";
  try {
    const r = await gennemfoer(kassedeps, id);
    // "venter" och tillfälliga fel: Stripe försöker igen. Annat är slutgiltigt.
    return Response.json(r, { status: !r.ok && r.kode === "venter" ? 500 : 200 });
  } catch (e) {
    console.error("[dk-kasse] webhooken föll:", e instanceof Error ? e.message.slice(0, 300) : e);
    return Response.json({ ok: false }, { status: 500 });
  }
}
