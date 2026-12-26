// GET /api/cron/order-guard
//
// Ordervakten ("morgonkollen"). Körs dagligen 04:45 UTC via Vercel Cron
// (06:45 Stockholm sommartid) — efter nattens sync-körningar, före Leonards
// morgon. Samlar allt i orderkedjan som fastnat tyst till ETT mejl:
//
//   - Betalda Wix-ordrar utan fulfillment-task (webhooken tappade dem)
//   - Tasks som väntar på orderläggning (>24 h) eller betalning (>6 h —
//     AliExpress annullerar obetalda ordrar efter ~24 h)
//   - Beställda men oskickade i 5+ dagar (sen säljare)
//   - Tasks flaggade för manuell granskning (annullering/återbetalning/osäker)
//   - poll-tracking-fel senaste dygnet (syntes tidigare BARA i FyndplatsAudit)
//   - Dygnets synk-digest: slut hos leverantör / återställda / dolda /
//     hämtningsfel — en rad per produkt med AliExpress- + sajtlänk (ersätter
//     per-produkt- och per-körnings-mejlen som stängdes av 2026-07-14)
//   - VEVOR-sidor publicerade utan komplett produktsäkerhet (GPSR), med Wix-id
//     (och samma läsning stämplar synliga varor som registret kallar ogranskade,
//     lib/vevor/stampla-synliga.ts)
//   - Status: synk-rollup, öppna sync-larm, auktionens live/kö
//
// ☠️ CRONEN MEJLAR INTE (Leonard 2026-12-02: "vi behöver det inte"). Vakten
// kör varje morgon som förut, skriver sin audit-rad och svarar med ämnesraden
// och räknarna, men skickar inget mejl. Mejlet går att få på begäran med
// `?mejla=1`, till exempel via workflowen "Order guard (manuell trigger)" med
// `mejla` ikryssat. Förr skickades det varje dag, också när allt var grönt.
//
// Följden: inget når längre Leonard av sig självt om fastnade ordrar, obetalda
// AliExpress-ordrar, spårningsfel, en synk som inte kört, en utgången
// AliExpress-token eller VEVOR-sidor som inte får säljas. Ordrarna syns i
// /admin, resten i mejlet på begäran (docs/claude/39-orderpipelinen.md).
//
// Datakällorna läses var för sig (best-effort): en trasig källa blir en egen
// rad i rapporten i stället för att tysta hela vakten.

import { NextResponse, type NextRequest } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { getStore } from "@/lib/store/factory";
import { fetchOrders, isoDaysAgo } from "@/lib/wix/orders";
import { getSyncStore } from "@/lib/sync/sync-log";
import { queryAuctions } from "@/lib/auction/store";
import {
  AE_SYNK_RUTT,
  arSchemalagd,
  buildGuardEmail,
  buildGuardFindings,
  buildSyncDigest,
  rollupSyncRuns,
  SYNC_DIGEST_WINDOW_MS,
  tillVaktensOrder,
  type GuardExtras,
  type GuardOrderInput,
} from "@/lib/orders/guard";
import type { WixOrder } from "@/lib/orders/types";
import { searchProductSummaries } from "@/lib/wix/client";
import { vevorPubliceradeUtanGpsr } from "@/lib/vevor/gpsr-vakt";
import { stamplaSynliga } from "@/lib/vevor/stampla-synliga";
import { patcha, satt } from "@/lib/db/wix-data-klient";
import { col } from "@/lib/db/wix-kollektioner";
import { wixGpsrLager } from "@/lib/vevor/gpsr-lager";
import { sendEmail } from "@/lib/email/resend";
import { audit } from "@/lib/audit";
import { isPersistentBackend } from "@/lib/store/backend";
// Bakas in i samma bygge som cron-schemat, så vakten vet vilka jobb som ska
// ha kört utan en egen flagga som kan glömmas när schemat ändras.
import vercelKonfig from "@/vercel.json";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Hur långt bak betalda ordrar jämförs mot tasks. Äldre ordrar än så är
 *  antingen levererade eller redan kända problem — inte morgonens nyheter. */
const ORDER_LOOKBACK_DAYS = 14;

function isCronAuthorized(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Otillåten" }, { status: 401 });
  }

  try {
    if (!isPersistentBackend()) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        reason: "STORE_BACKEND=memory — ordervakten kräver persistent store",
      });
    }

    const store = getStore();
    const now = Date.now();
    const sectionErrors: string[] = [];

    // VEVOR-sidor som är publicerade utan komplett produktsäkerhet
    // (lib/vevor/gpsr-vakt.ts). Startas här och väntas in före mejlet:
    // mappningarna är hela tabellen, och läsningen ska inte ligga i serie med
    // resten. Best-effort som allt annat utom tasks och audit.
    const vevorKoll = vevorPubliceradeUtanGpsr({
      mappningar: () => store.listMappings(),
      synliga: async (ids) => {
        const info = await searchProductSummaries(ids);
        return new Set([...info.values()].filter((p) => p.visible !== false).map((p) => p.id));
      },
      lager: wixGpsrLager,
    }).then(
      (ids) => ({ ok: true as const, ids }),
      (err: unknown) => ({ ok: false as const, fel: (err instanceof Error ? err.message : String(err)).slice(0, 150) }),
    );

    // Tasks + audit är vaktens kärna — failar de är hela körningen ett fel
    // (fångas av yttre catch → 500 → syns i Vercel-loggar och GitHub-workflow).
    const tasks = await store.listTasks();
    const auditEntries = await store.listAudit(500);

    // Övriga källor best-effort: en död källa får inte tysta resten.
    let orders: GuardOrderInput[] = [];
    try {
      // Alla länder: en vara ska beställas oavsett var kunden bor.
      const raw = await fetchOrders(isoDaysAgo(ORDER_LOOKBACK_DAYS), { maxPages: 5, land: "alla" });
      // `tillVaktensOrder` lägger till en väntad uppgift per orderrad, så att
      // vakten jämför per rad: en order där bara den första raden fick sin
      // uppgift ser inte längre hel ut. Typen i `lib/wix/orders.ts` är en
      // smalare projektion av samma svar, därav överlämningen.
      orders = raw.map((o) => tillVaktensOrder(o as unknown as WixOrder));
    } catch (err) {
      sectionErrors.push(`Wix-ordrar gick inte att hämta: ${(err as Error).message.slice(0, 150)}`);
    }

    const extras: GuardExtras = {
      sectionErrors,
      baseUrl: (
        process.env.NEXT_PUBLIC_APP_URL ?? "https://fyndplats-cache-warmer.vercel.app"
      ).replace(/\/$/, ""),
      aeSynkSchemalagd: arSchemalagd(vercelKonfig.crons, AE_SYNK_RUTT),
    };
    try {
      extras.syncRollup = rollupSyncRuns(auditEntries, now);
    } catch {
      /* rollup är ren — kan inte kasta; behålls för symmetri */
    }
    // Tokenens utgångstid till mejlet. Ett Wix-uppslag, och det är skillnaden
    // mellan "99 fel" som en siffra i statusremsan och en rad som säger varför
    // (audit 2026-08-29). Best-effort som allt annat här — vakten ska rapportera
    // det den kan läsa, inte falla på det den inte kan.
    try {
      const tokens = await getStore().getAliExpressTokens();
      if (tokens) extras.aliExpressTokenExpiresAt = tokens.expiresAt.toISOString();
    } catch (err) {
      sectionErrors.push(`AliExpress-tokens gick inte att läsa: ${(err as Error).message.slice(0, 150)}`);
    }
    try {
      extras.openAlerts = (await getSyncStore().listAlerts("open")).length;
    } catch (err) {
      sectionErrors.push(`Sync-larmen gick inte att räkna: ${(err as Error).message.slice(0, 150)}`);
    }
    // Dygnets synk-digest: slut hos leverantör / återställda / dolda / fel,
    // med AliExpress- + sajtlänk per produkt. Serverfiltrerad query — vanliga
    // none-rader (en per kollad produkt) skulle annars tränga ut händelserna.
    try {
      const sinceIso = new Date(now - SYNC_DIGEST_WINDOW_MS).toISOString();
      const recent = await getSyncStore().listEventLogSince(sinceIso);
      // Namn + slug slås upp best-effort — utan dem faller digesten tillbaka
      // på AliExpress-id:t som rubrik (hellre en ful rad än ingen alls).
      let productInfo = new Map<string, { name?: string; slug?: string }>();
      const ids = [...new Set(recent.map((e) => e.productId))];
      if (ids.length > 0) {
        try {
          productInfo = await searchProductSummaries(ids);
        } catch (err) {
          sectionErrors.push(
            `Produktnamn till synk-digesten gick inte att slå upp: ${(err as Error).message.slice(0, 150)}`,
          );
        }
      }
      extras.syncDigest = buildSyncDigest({ logEntries: recent, productInfo, nowMs: now });
    } catch (err) {
      sectionErrors.push(`Synk-loggen gick inte att läsa: ${(err as Error).message.slice(0, 150)}`);
    }
    try {
      const auctions = await queryAuctions(["live", "queued"]);
      extras.auction = {
        live: auctions.filter((a) => a.status === "live").length,
        queued: auctions.filter((a) => a.status === "queued").length,
      };
    } catch (err) {
      sectionErrors.push(`Auktionsstatus gick inte att läsa: ${(err as Error).message.slice(0, 150)}`);
    }

    const vevor = await vevorKoll;
    let vevorStampel = { stamplade: 0, fel: 0 };
    if (vevor.ok) {
      extras.vevorUtanGpsr = vevor.ids.utanGpsr;
      extras.vevorSparrade = vevor.ids.sparrade;
      // Synliga varor vars stämpel uteblev (lib/vevor/stampla-synliga.ts). Villkoret gör
      // att en rad som ändrats sedan läsningen lämnas ifred.
      vevorStampel = await stamplaSynliga(vevor.ids.ostamplade, (id) =>
        patcha(
          col("WIX_DATA_COL_MAPPINGS", "FyndplatsMappings"),
          id,
          [satt("draftStatus", "published"), satt("reviewedAt", new Date(now).toISOString())],
          { draftStatus: "pending_review" },
        ));
      if (vevorStampel.stamplade || vevorStampel.fel) {
        console.log(`[order-guard] ${vevorStampel.stamplade} synliga VEVOR-varor stämplade som publicerade, ${vevorStampel.fel} fel`);
      }
    }
    else sectionErrors.push(`VEVOR-sidornas produktsäkerhet gick inte att kontrollera: ${vevor.fel}`);

    const findings = buildGuardFindings({ orders, tasks, auditEntries, nowMs: now });
    const email = buildGuardEmail(findings, extras, now);

    // Bara på begäran (se huvudet): cronen skickar aldrig `mejla`.
    const mejla = req.nextUrl.searchParams.get("mejla") === "1";
    let emailResult: { id?: string; skipped?: string } = {};
    if (!mejla) {
      emailResult = { skipped: "avstängt" };
    } else {
      const to =
        process.env.OPS_ALERT_EMAIL
        ?? process.env.HEALTH_ALERT_EMAIL
        ?? "info@fyndplats.com";
      try {
        emailResult = await sendEmail({
          to,
          subject: email.subject,
          bodyHtml: email.html,
          bodyText: email.text,
        });
      } catch (err) {
        emailResult = { skipped: `send-fel: ${(err as Error).message.slice(0, 150)}` };
      }
    }

    const counts = {
      missingTasks: findings.missingTasks.length,
      placeOrderReminders: findings.placeOrderReminders.length,
      payReminders: findings.payReminders.length,
      awaitingShipment: findings.awaitingShipment.length,
      heldForReview: findings.heldForReview.length,
      pollErrorTasks: findings.pollErrors.length,
      vevorUtanGpsr: extras.vevorUtanGpsr?.length ?? null,
      vevorSparrade: extras.vevorSparrade?.length ?? null,
      vevorStamplade: vevorStampel.stamplade,
      sectionErrors: sectionErrors.length,
      email: emailResult.id ? "sent" : emailResult.skipped ?? "unknown",
    };
    await audit("order-guard", "cron", JSON.stringify(counts));

    return NextResponse.json({ ok: true, subject: email.subject, ...counts });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
