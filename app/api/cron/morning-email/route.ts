// app/api/cron/morning-email/route.ts
// GET /api/cron/morning-email
//
// ☠️ INGET SCHEMA SEDAN 2026-12-02 (Leonard: "vi behöver det inte"). Cronen
// "0 6,7 * * *" är borttagen ur vercel.json, så mejlet går inte längre varje
// morgon. lib/morgonmejl.test.ts fäller om den kommer tillbaka. Mejlet går att
// skicka på begäran: knappen "Skicka morgonmail nu" i /admin/dashboard (via
// /api/admin/run-job), eller den här rutten med `?force=1` och CRON_SECRET.
//
// Grinden nedan släpper bara igenom 08:00 svensk tid (lib/cron-time), en kvarleva
// från schemat som fyrade både 06 och 07 UTC. Utan schema har den bara betydelse
// för ett anrop utan `?force=1`.
//
// Bygger dashboard-datat (lib/dashboard) och mejlar en tl;dr till OPS_ALERT_EMAIL
// (fallback info@fyndplats.com) via Resend.
//
// Auth: Vercel Cron skickar "Authorization: Bearer $CRON_SECRET". Om CRON_SECRET
// saknas i miljön släpper vi igenom (samma mönster som seo-weekly-email).
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { buildDashboard } from "../../../../lib/dashboard";
import { renderMorningEmail } from "../../../../lib/dashboard-email";
import { cronClock, isSwedishHour } from "../../../../lib/cron-time";
import { jobbstopp } from "@/lib/jobb";

// Mejlet ska landa 08:00 svensk tid. `?force=1` förbigår grinden (verifiering
// efter deploy / manuell test mot själva cron-routen).
const TARGET_SWEDISH_HOUR = 8;

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// 300 s, inte 60. buildDashboard hämtar hela katalogen (getProducts), och på en
// kall instans tog det 66 s: 2026-10-21 stoppades mejlet 08:01 och gick aldrig
// iväg. Katalogen hämtas numera flera sidor åt gången (lib/katalog-sidor.ts),
// men en ny instans, ett långsamt Wix eller omförsöken ska inte kunna stoppa
// mejlet igen. Låst i lib/katalog-sidor.test.ts.
export const maxDuration = 300;

const FROM = process.env.RESEND_FROM || "Fyndplats <orders@fyndplats.se>";

function isAuthorised(request: Request): boolean {
  const expected = process.env.CRON_SECRET;
  if (!expected) return true;
  return request.headers.get("authorization") === `Bearer ${expected}`;
}

export async function GET(request: Request) {
  const stopp = jobbstopp("morning-email");
  if (stopp) return stopp;
  if (!isAuthorised(request)) {
    return NextResponse.json({ ok: false, error: "unauthorised" }, { status: 401 });
  }

  // DST-grind: hoppa över firningen som inte motsvarar 08:00 svensk tid.
  const clock = cronClock();
  const force = new URL(request.url).searchParams.get("force") === "1";
  if (!force && !isSwedishHour(TARGET_SWEDISH_HOUR)) {
    console.log("[morning-email] skipped — utanför mål-timmen", clock);
    return NextResponse.json({ ok: true, skipped: "off_target_hour", ...clock });
  }
  console.log("[morning-email] firing", { ...clock, force });

  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({ ok: false, error: "RESEND_API_KEY not configured" }, { status: 500 });
  }

  const to = process.env.OPS_ALERT_EMAIL || "info@fyndplats.com";
  const resend = new Resend(process.env.RESEND_API_KEY);

  const data = await buildDashboard();
  const { subject, html, text } = renderMorningEmail(data);

  try {
    const { data: sent, error } = await resend.emails.send({ from: FROM, to, subject, html, text });
    if (error) {
      console.error("[morning-email] resend error", { to, subject, error: String(error) });
      return NextResponse.json({ ok: false, error: String(error), subject }, { status: 502 });
    }
    console.log("[morning-email] sent", {
      id: sent?.id,
      to,
      orders24h: data.orders.last24h.orders,
      warnings: data.warnings.length,
      source: data.orders.source,
    });
    return NextResponse.json({ ok: true, id: sent?.id, subject, orders24h: data.orders.last24h.orders });
  } catch (e) {
    console.error("[morning-email] send threw", { to, subject, error: (e as Error).message });
    return NextResponse.json({ ok: false, error: (e as Error).message, subject }, { status: 502 });
  }
}
