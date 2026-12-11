// POST /api/cron/customization-headroom
//
// Observability-cron som bara läser butiken (Fas 0 av den varaktiga val-tak-planen). Frågar Wix efter
// alla delade customizations och loggar fyllnadsgraden per hink, med VARNING för dem som
// närmar sig det butiks-globala taket (1 000 val sedan hösten 2026). Muterar INGENTING i
// Wix-butiken — läser, loggar och mejlar ett larm till OPS_ALERT_EMAIL när en lista på
// larmnivån har något nytt: når nivån, har fått minst 10 val till sedan förra larmet,
// eller är full (lib/wix/headroom-larm.ts, docs/claude/49-valtaket.md). Det enda den
// skriver är larmets läge, en rad i FyndplatsSyncMarkor.
//
// ☠️ Med taket 100 i koden stod alla stora listor som fulla varje vecka från september,
// och bara i en Actions-logg. När "Storlek" verkligen blev full (2026-12-11) märkte ingen.
//
// Triggas av GitHub Actions (.github/workflows/customization-headroom.yml), samma
// external-cron-mönster som /api/aliexpress/refresh (Vercel Hobby saknar täta scheman).
// Auth: caller skickar `Authorization: Bearer <CRON_SECRET>`, timing-safe jämförelse.

import { type NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { customizationHeadroomReport, formatHeadroomWarnings } from "@/lib/wix/prune-customizations";
import { getHeadroomLarmLager, larmaOmHeadroom } from "@/lib/wix/headroom-larm";
import { WIX_VALTAK_LARM } from "@/lib/wix/limits";
import { escapeHtml } from "@/lib/email/html";
import { sendEmail } from "@/lib/email/resend";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Default-larmnivå: 900 av 1 000 (lib/wix/limits.ts).
const DEFAULT_WARN_AT = WIX_VALTAK_LARM;

/** Mejlar larmet. Ett fel här fäller aldrig rapporten; det står i loggen. */
async function skickaLarm(amne: string, text: string): Promise<"skickat" | "ingen_adress" | "fel"> {
  const till = process.env.OPS_ALERT_EMAIL?.trim();
  if (!till) {
    console.error(`[wix-headroom] OPS_ALERT_EMAIL saknas, larmet gick inte: ${amne}`);
    return "ingen_adress";
  }
  try {
    await sendEmail({
      to: till,
      subject: amne,
      bodyHtml: text
        .split("\n\n")
        .map((stycke) => `<p>${escapeHtml(stycke).replace(/\n/g, "<br>")}</p>`)
        .join(""),
      bodyText: text,
    });
    return "skickat";
  } catch (err) {
    console.error(`[wix-headroom] larmet gick inte: ${err instanceof Error ? err.message : String(err)}`);
    return "fel";
  }
}

function isAuthorized(req: NextRequest): boolean {
  const expected = process.env.CRON_SECRET;
  const provided = req.headers.get("authorization") ?? "";
  if (!expected) return false;
  const expectedHeader = `Bearer ${expected}`;
  const a = Buffer.from(expectedHeader);
  const b = Buffer.from(provided);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const warnAt = Number(process.env.WIX_HEADROOM_WARN_AT) || DEFAULT_WARN_AT;

  try {
    const report = await customizationHeadroomReport({ warnAt });

    // Logga varje hink nära taket (synligt i Vercel-loggarna + cron-workflow-utskriften).
    for (const line of formatHeadroomWarnings(report)) console.warn(line);
    if (report.duplicateKeys.length) {
      console.warn(
        `[wix-headroom] ANOMALI: ${report.duplicateKeys.length} (namn+renderType)-nycklar på flera customization-id: ${report.duplicateKeys.join(", ")}`,
      );
    }
    console.log(
      `[wix-headroom] ${report.buckets.length} option-hinkar, max ${report.maxChoiceCount}/${report.limit} val, ` +
        `${report.nearLimit.length} nära taket (≥${warnAt}), ${report.emptyCount} tomma.`,
    );

    // Ett mejl bara när en lista har något nytt (lib/wix/headroom-larm.ts).
    const { larm: larmet, rader } = await larmaOmHeadroom(report, { lager: getHeadroomLarmLager(), skicka: skickaLarm });

    return NextResponse.json({
      ok: true,
      limit: report.limit,
      warnAt,
      larm: larmet,
      // Listorna som larmades nu, och varför. Bara namn och antal: loggen är publik.
      larmade: rader.map((r) => ({
        name: r.bucket.name,
        renderType: r.bucket.renderType,
        choiceCount: r.bucket.choiceCount,
        skal: r.skal,
        forra: r.forra,
      })),
      maxChoiceCount: report.maxChoiceCount,
      nearLimit: report.nearLimit.map((b) => ({
        name: b.name,
        renderType: b.renderType,
        choiceCount: b.choiceCount,
        headroom: b.headroom,
        atLimit: b.atLimit,
      })),
      emptyCount: report.emptyCount,
      duplicateKeys: report.duplicateKeys,
      topBuckets: report.buckets.slice(0, 8).map((b) => ({ name: b.name, renderType: b.renderType, choiceCount: b.choiceCount })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "okänt fel";
    console.error(`[wix-headroom] rapport misslyckades: ${message}`);
    return NextResponse.json({ error: "headroom_report_failed", message }, { status: 500 });
  }
}
