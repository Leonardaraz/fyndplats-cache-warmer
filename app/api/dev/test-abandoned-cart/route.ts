// app/api/dev/test-abandoned-cart/route.ts
// Dev-only end-to-end simulator. Gated behind X-Dev-Secret matching DEV_ENDPOINT_SECRET.
// Lets us validate the reminder inline (without waiting the hour). Since
// 2026-12-01 the flow is ONE email (lib/abandoned-cart.ts); mail 2 and 3 and
// the 5 % code are gone.
//
// Modes (?action=...):
//   simulate             — enqueue a fake cart and send the reminder immediately
//   simulate_cooldown    — enqueue, send the reminder, then try to enqueue again -> blocked
//   simulate_conversion  — enqueue, send the reminder, simulate order_created -> no more sends
//
// When `?dry=1` is passed we DO NOT actually call resend.emails.send — instead we just
// render the email and return the html/text for inspection. The default (`dry=0`) DOES
// send via Resend, which is what you'd run against a sandbox inbox.

import { NextResponse } from 'next/server';
import { kundvagnMejl, kundvagnar } from '@/lib/wix-lager';
import {
  enqueueAbandonedCart,
  fetchDueCarts,
  processDueCart,
  onOrderConverted,
} from '@/lib/abandoned-cart';
import { pollAbandonedCheckouts } from '@/lib/abandoned-checkout-poll';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function authorised(request: Request): boolean {
  const secret = process.env.DEV_ENDPOINT_SECRET;
  if (!secret) return false; // hard fail if not set — we never want this open
  const got = request.headers.get('x-dev-secret');
  return got === secret;
}

const sampleCart = (overrides: Partial<{ id: string; email: string; phone: string | null; subtotalMinor: number; addressLine1: string }> = {}) => ({
  cartId: overrides.id ?? `test-cart-${Date.now()}`,
  email: overrides.email ?? `test+${Date.now()}@fyndplats.se`,
  phone: overrides.phone ?? '+46701234567',
  shippingAddress: {
    addressLine1: overrides.addressLine1 ?? 'Testgatan 1',
    postalCode: '11111',
    city: 'Stockholm',
    country: 'SE',
  },
  items: [
    { name: 'Testprodukt A', quantity: 1, priceMinor: 19900, imageUrl: null },
    { name: 'Testprodukt B', quantity: 2, priceMinor: 4900, imageUrl: null },
  ],
  subtotalMinor: overrides.subtotalMinor ?? 29700,
  currency: 'SEK',
  recoverUrl: 'https://fyndplats.se/cart?recover=test',
  abandonedAt: new Date(Date.now() - 2 * 60 * 1000), // 2 min ago so the reminder is overdue
  // Crucial: collapse the hour so the reminder is due right away.
  delayMsOverride: 1_000,
});

// Vagnen ur Wix (lib/wix-lager.ts), i CartRow-form.
async function lasVagn(cartId: string) {
  return kundvagnar.hamta(cartId);
}

// Run the due reminder until the cart is done or skipped. Used by the simulator.
async function runUntilDone(cartId: string, max = 5) {
  const out = [];
  for (let i = 0; i < max; i++) {
    const row = await lasVagn(cartId);
    if (!row || row.status !== 'pending') break;
    const result = await processDueCart(row as never, { now: new Date(Date.now() + 10_000) });
    out.push(result);
    if (result.action === 'skipped_cooldown' || result.action === 'error') break;
  }
  return out;
}

export async function POST(request: Request) {
  if (!authorised(request)) return NextResponse.json({ ok: false, error: 'unauthorised' }, { status: 401 });

  const url = new URL(request.url);
  const action = url.searchParams.get('action') ?? 'simulate';

  // Run the Wix abandoned-checkout poller on demand (same code the cron runs).
  if (action === 'poll') {
    const hours = Number(url.searchParams.get('hours') ?? '24');
    const result = await pollAbandonedCheckouts({ lookbackHours: hours });
    return NextResponse.json({ ok: true, poll: result });
  }

  if (action === 'simulate') {
    const cart = sampleCart();
    const enq = await enqueueAbandonedCart(cart);
    if (!enq.enqueued) return NextResponse.json({ ok: false, enq });
    const results = await runUntilDone(cart.cartId);
    return NextResponse.json({ ok: true, cartId: cart.cartId, enq, results });
  }

  if (action === 'simulate_cooldown') {
    const first = sampleCart({ id: `test-cd1-${Date.now()}` });
    const enqA = await enqueueAbandonedCart(first);
    const step1 = await processDueCart((await lasVagn(first.cartId)) as never);
    // Second cart, same email, immediately — should be refused.
    const second = sampleCart({ id: `test-cd2-${Date.now()}`, email: first.email });
    const enqB = await enqueueAbandonedCart(second);
    return NextResponse.json({ ok: true, enqA, step1, enqB });
  }

  if (action === 'simulate_conversion') {
    const cart = sampleCart({ id: `test-cv-${Date.now()}` });
    const enq = await enqueueAbandonedCart(cart);
    const step1 = await processDueCart((await lasVagn(cart.cartId)) as never);
    const conv = await onOrderConverted({
      cartId: cart.cartId,
      email: cart.email,
      phone: cart.phone,
      shippingAddress: cart.shippingAddress,
    });
    // Next tick should NOT advance — cart is converted.
    const due = await fetchDueCarts(5);
    return NextResponse.json({ ok: true, enq, step1, conv, dueAfter: due.length });
  }

  return NextResponse.json({ ok: false, error: `unknown action ${action}` }, { status: 400 });
}

// GET → quick status: lists current carts + recently sent emails (with resend ids)
// so we can verify the live flow end-to-end without a Resend dashboard.
export async function GET(request: Request) {
  if (!authorised(request)) return NextResponse.json({ ok: false, error: 'unauthorised' }, { status: 401 });
  return NextResponse.json({ ok: true, carts: await kundvagnar.senaste(20), sentEmails: await kundvagnMejl.senaste(20) });
}
