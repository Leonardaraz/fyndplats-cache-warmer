# Abandoned-cart flow

Sequel to Resend Phase 2 (`306c347` on `headless-site`). ONE email since 2026-12-01, no scheduled jobs outside Vercel Cron.

> **2026-12-01 — only the first email.** Leonard: "Det räcker med första mailet att
> du glömde något i kundvagnen mailet. Dom andra 2 påminnelserna inklusive
> rabattkoden kan du ta bort." Email 2 (+24h, free shipping) and email 3 (+72h,
> unique 5% code, or the no-code variant) were removed, together with the coupon
> minting (`mintAbandonedCartCoupon`, `lib/rabattkupong.ts`) and the address/phone
> registry that guarded the code. The reminder is sent and the cart is closed
> (`done`). A cart that still stood on step 2 or 3 when the change shipped is
> closed without an email, and a code minted for it but never sent is revoked.
> The removed code is in git history (before the merge of PR #946).

> **2026-06-01 — source of carts changed.** The flow was originally fed ONLY by a
> `wix.ecom.v1.abandoned_checkout` / `created` webhook. That webhook was never
> delivered in production (the subscription was never wired in the Wix Dev Center
> app), so no cart was ever enqueued and no email ever sent — even though Wix was
> correctly creating abandoned-checkout records for our Headless checkouts. The
> primary source is now a **poller cron** (`/api/cron/abandoned-checkout-poller`)
> that reads the Wix Abandoned Checkouts REST API directly with `WIX_API_KEY`. The
> webhook path still works if it is ever wired; enqueue is idempotent so the two
> coexist. See `lib/abandoned-checkout-poll.ts`.

## Flow

| # | Send delay (from `abandoned_at`) | Subject | Discount | Template |
|---|---|---|---|---|
| 1 | +1h  | Du glömde något i kundvagnen          | none                              | `emails/abandoned-cart-1.tsx` |

A push goes out with the email (channel `cart`, the recipient's `cartReminders` preference).

## Rules

All enforced in `lib/abandoned-cart.ts`:

1. **One reminder per email per 30 days.** `enqueueAbandonedCart` queries `sent_emails` for any row with the same email in the last 30 days and refuses to enqueue. A second cooldown check runs at send time (in `processDueCart`) to defend against the race where a second cart was already enqueued before any send.
2. **No email after an opt-out** (`isSuppressed`), **after Wix marked the checkout RECOVERED** (`aterVunnenIWix`), or **after the customer bought with the same email** since the cart was left (`kopSparrSedan`).
3. **A Resend error is not a sent email** (2026-12-01). It is logged as an error, counted as `fel` in the cron's line, and does not use up the customer's 30 days. The cart is closed anyway, so an address Resend never accepts is not retried every 15 minutes.
4. **Convert cancels the reminder.** When `order_created` fires for a cart we already have in `abandoned_carts`, `onOrderConverted` flips the row to `converted` (matched on the cart id and on the email), and revokes a Wix coupon the row still carries from before 2026-12-01.

## Architecture

- **Storage**: Wix CMS via `lib/wix-lager.ts` (`FyndplatsKundvagnar`, `FyndplatsKundvagnMejl`). The Postgres tables (`abandoned_carts`, `sent_emails`, `used_addresses`) moved there on 2026-10-29, and the Postgres path was removed on 2026-11-05. The old table names still show up in comments and log lines. `FyndplatsAnvandaAdresser` (the old `used_addresses`) is no longer read or written since 2026-12-01; its rows are left as they are.
- **Ingest (poller)**: Vercel Cron `*/15 * * * *` → `GET /api/cron/abandoned-checkout-poller`. Calls `POST /ecom/v1/abandoned-checkout/query` (works with the existing `WIX_API_KEY`), keeps ABANDONED checkouts whose `createdDate` is within the lookback window (default 24h, `?hours=` overridable), and enqueues each via `enqueueAbandonedCart`. Idempotent: enqueue is keyed on the abandoned-checkout id (`ON CONFLICT DO NOTHING`) and the per-email 30-day cooldown also applies, so repeated polls are no-ops. See `lib/abandoned-checkout-poll.ts`.
- **Scheduling (sender)**: Vercel Cron `*/15 * * * *` → `GET /api/cron/abandoned-cart-sender`. We chose this over Upstash QStash because: delays are hours-scale, the cron secret is a single env var, and we wanted a single deployable surface. Rows carry their own `next_step_at`; the cron picks any row where `status='pending'` and `next_step_at <= NOW()`, sends the reminder and closes the row (`done`). Idempotency is enforced by a unique `(cart_id, step)` constraint on `sent_emails`.
- **Webhook (optional, secondary)**: `wix.ecom.v1.abandoned_checkout` slug `created` → `/api/wix-webhook` → `handleAbandonedCheckoutCreated`. This was the original (never-delivered) source; the poller now covers ingest. If the Dev Center subscription is ever added it will coexist safely with the poller.
- **Coupons**: none since 2026-12-01. `lib/discount-codes.ts` only revokes (`revokeCoupon`) a code a cart still carries from before.

  ☠️ **If a coupon is ever minted again**, the Wix body wants `startTime` and `expirationTime` as milliseconds in a string (`"1793289938682"`), not ISO dates (400 `Not a numeric value`, every mint from 2026-05-30 to 2026-10-29), `minimumSubtotal` without `scope` (the schema makes them ONE-OF), and `limitPerCustomer` (not `limitedToOnePerCustomer`). The removed `lib/rabattkupong.ts` and its test in git history built that body correctly.

## Files

```
app/api/cron/abandoned-checkout-poller/route.ts  -- Vercel Cron: poll Wix, enqueue (every 15 min)
lib/abandoned-checkout-poll.ts                   -- Wix Abandoned Checkouts query + map + enqueue
app/api/cron/abandoned-cart-sender/route.ts      -- Vercel Cron entry (every 15 min)
app/api/dev/test-abandoned-cart/route.ts         -- Gated simulator endpoint
lib/abandoned-cart.ts                            -- Orchestration (one reminder)
lib/discount-codes.ts                            -- Revokes a coupon left from before 2026-12-01
lib/wix-client.ts                                -- Minimal Wix REST fetcher
lib/wix-lager.ts                                 -- Wix CMS storage (carts, sent emails)
lib/address-hash.ts                              -- SHA-256 address + phone normaliser (stored on the cart row)
lib/handlers/abandoned-checkout-handler.ts       -- Parses Wix webhook payload
lib/handlers/order-conversion-hook.ts            -- Called from existing order_created branch
emails/abandoned-cart-1.tsx                      -- +1h reminder (the only email)
emails/_abandoned-cart-helpers.tsx               -- Email layout + money formatter
vercel.json.snippet                              -- Cron entry to merge into vercel.json
WEBHOOK-PATCH.md                                 -- 3-line patch for the existing wix-webhook route
```

## Env vars / secrets

Add in Vercel (project `fyndplats-headless`, scope = Production + Preview unless noted):

| Var | Why | Sensitive? |
|---|---|---|
| `WIX_API_KEY`              | Wix account API key (Wix Dev Center → App Management → API Keys). Reads the abandoned checkouts and the carts. | yes |
| `WIX_SITE_ID`              | The Headless site ID (already in Wix dashboard URL). | no |
| `CRON_SECRET`              | A random hex string. Vercel will send it as `Authorization: Bearer …` to the cron endpoint. | yes |
| `DEV_ENDPOINT_SECRET`      | Long random string. Gates `/api/dev/test-abandoned-cart`. Production-only. | yes |
| `RESEND_API_KEY`           | Already set up in Phase 2. | yes |
| `WIX_WEBHOOK_PUBLIC_KEY`   | Already set up in Phase 2. | no |

Generate the two random secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Wix dashboard steps Leonard still needs to do

1. ~~**Subscribe the webhook to the new event.**~~ **No longer required** — the poller cron now ingests abandoned checkouts via the Wix REST API. (Optional: if you still want the webhook for lower latency, Wix Dev Center → app `wix-vibe-site-u4lp` (app ID `3d8fdd09-3b3c-475f-aac2-b6bfa9e05153`) → Webhooks → Add webhook, Entity = **Abandoned Checkout (wix.ecom.v1.abandoned_checkout)**, action = **Created**, URL = `https://www.fyndplats.se/api/wix-webhook`. Safe to coexist with the poller.)
   - **Also consider:** Wix has its OWN native Abandoned Cart Recovery automation (the `SCHEDULED`/`EMAIL_SENT` activities on the checkout object). It sent for a 2026-05-29 checkout but not for the 2026-06-01 tests. If you keep our custom flow as the system of record, DISABLE the native one (Wix dashboard → Marketing → Automations) to avoid double-emailing customers.
2. **`WIX_API_KEY`** is already set. The coupon scopes are no longer needed since the 5% code was removed (2026-12-01).
3. **Confirm Resend domain.** Already verified in Phase 2 (`fyndplats.se`); no change.

## Testing locally / on preview

The dev endpoint `app/api/dev/test-abandoned-cart` accepts these actions (POST, `X-Dev-Secret` header required):

| Action | What it does |
|---|---|
| `simulate`            | Enqueue a fake cart and send the reminder inline (the hour collapsed to ms). Will send one real Resend email to a `test+…@fyndplats.se` address. |
| `simulate_cooldown`   | Enqueues one, sends the reminder, then tries a second enqueue with the same email → expects `{ enqueued: false, reason: 'cooldown' }`. |
| `simulate_conversion` | Enqueues, sends the reminder, fires `onOrderConverted`, verifies `fetchDueCarts` returns 0. |

```bash
curl -X POST -H "X-Dev-Secret: $DEV_ENDPOINT_SECRET" \
  "https://fyndplats.se/api/dev/test-abandoned-cart?action=simulate"
```

## What this PR DOES NOT touch

- Existing Phase 2 email templates (`emails/_layout.tsx`, `order-confirmation.tsx`, etc.) — unchanged.
- Existing webhook verification (RS256 JWT against `WIX_WEBHOOK_PUBLIC_KEY`) — unchanged.
- Existing `order_created` Resend send — unchanged; we only **prepend** a call to `onWixOrderCreatedForAbandonedCart`.
