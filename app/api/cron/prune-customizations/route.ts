// POST /api/cron/prune-customizations
//
// Auto-prune (Fas 3): städar SKRÄP ur butikens delade variant-listor — tomma customizations
// (0 val), oanvända customizations (inget val används; raderas hela eftersom Wix nekar att
// tömma en lista, 2026-12-12) + föräldralösa val (val som INGEN produkt använder). Håller
// listorna lean så de inte kryper mot Wix tak på 1 000 val per lista. Rör ALDRIG val i bruk
// (Wix nekar dessutom) och aldrig en MODIFIER-lista.
//
// SÄKERHET:
//   • DRY-RUN DEFAULT PÅ. Muterar bara om PRUNE_DRY_RUN === "false" är satt i miljön.
//     Tills dess loggar den BARA vad den SKULLE ta bort → granska i workflow-loggen först.
//   • Hård invariant: orphan-beslut fattas aldrig på partiell produktskanning
//     (queryProductChoiceUsage kastar hellre än returnerar ofullständigt → routen 500:ar, ingen prune).
//   • Dolda/utkast-produkter räknas som användning.
//   • Wix backstop: remove-choices nekar val i bruk, delete nekar tilldelad customization.
//   • Ingen skrivning inne i Aosoms eller VEVOR:s synkfönster (synkfonsterSkal nedan).
//
// Triggas av GitHub Actions (.github/workflows/prune-customizations.yml), samma external-cron-
// mönster som /api/aliexpress/refresh. Auth: `Authorization: Bearer <CRON_SECRET>`.

import { type NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import {
  queryCustomizations,
  queryProductChoiceUsage,
  planCustomizationPrune,
  executePrune,
} from "@/lib/wix/prune-customizations";
import { iSynkfonster } from "@/lib/wix/synkfonster";
import { iVevorSynkfonster } from "@/lib/vevor/sammanslagning";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// 300 sekunder, som de andra cron-rutterna. Med 60 föll jobbet 21 av 30 dagar
// sedan 2026-09-30 (504 FUNCTION_INVOCATION_TIMEOUT): katalogsvepet tar ungefär
// en sekund per sida om 100 produkter, och de lyckade körningarna tog 59–66
// sekunder. Efter VEVOR-importen är katalogen ~220 sidor.
export const maxDuration = 300;

/**
 * ☠️ Ingen skrivning inne i Aosoms eller VEVOR:s synkfönster (lib/wix/synkfonster.ts): städningen
 * skriver i stora mängder och hade tagit Wix tempo från synken. Frågas före varje skrivning, så en
 * försenad körning stannar när ett fönster öppnar, och resten tas nästa natt.
 */
function synkfonsterSkal(nu: Date): string | null {
  if (iSynkfonster(nu)) return "Aosoms synkfönster är öppet";
  if (iVevorSynkfonster(nu)) return "VEVOR:s synkfönster är öppet";
  return null;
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

  // DEFAULT: dry-run PÅ. Bara explicit "false" aktiverar skarp prune.
  const dryRun = process.env.PRUNE_DRY_RUN !== "false";

  try {
    const [customizations, usage] = await Promise.all([
      queryCustomizations(),
      queryProductChoiceUsage(), // kastar vid ofullständig skanning → ingen prune på partiell data
    ]);
    const plan = planCustomizationPrune(customizations, usage);

    const unusedChoices = plan.unusedToDelete.reduce((n, u) => n + u.choiceCount, 0);
    console.log(
      `[wix-prune] plan: ${plan.emptyToDelete.length} tomma hinkar att radera, ` +
        `${plan.unusedToDelete.length} oanvända hinkar (${unusedChoices} val) att radera hela, ` +
        `${plan.totalOrphanChoices} föräldralösa val över ${plan.choicePrunes.length} hinkar` +
        ` — dryRun=${dryRun}.`,
    );
    for (const cp of plan.choicePrunes) {
      console.log(`[wix-prune] "${cp.name}" (${cp.renderType}): ${cp.orphanChoiceIds.length} föräldralösa, behåller ${cp.keepCount}.`);
    }
    if (plan.emptyToDelete.length) {
      console.log(`[wix-prune] tomma hinkar: ${plan.emptyToDelete.map((e) => `"${e.name}"`).join(", ")}.`);
    }
    if (plan.unusedToDelete.length) {
      console.log(
        `[wix-prune] oanvända hinkar: ${plan.unusedToDelete.map((u) => `"${u.name}" (${u.choiceCount})`).join(", ")}.`,
      );
    }

    const result = await executePrune(plan, { dryRun, avbryt: () => synkfonsterSkal(new Date()) });
    if (result.stoppad) {
      console.warn(`[wix-prune] avbruten före en skrivning: ${result.stoppad}. Resten tas nästa körning.`);
    }
    if (result.failures.length) {
      console.warn(`[wix-prune] ${result.failures.length} fel: ${result.failures.slice(0, 5).join(" | ")}`);
    }
    console.log(
      `[wix-prune] ${dryRun ? "DRY-RUN (inget muterat)" : "SKARP"}: ` +
        `${result.emptyDeleted} tomma raderade, ${result.unusedDeleted} oanvända raderade, ` +
        `${result.choicesRemoved} val borttagna, ${result.failures.length} fel.`,
    );

    return NextResponse.json({
      ok: true,
      dryRun,
      plan: {
        emptyToDelete: plan.emptyToDelete.length,
        unusedToDelete: plan.unusedToDelete.length,
        unusedChoices,
        orphanChoices: plan.totalOrphanChoices,
        affectedCustomizations: plan.choicePrunes.length,
        topPrunes: plan.choicePrunes
          .slice()
          .sort((a, b) => b.orphanChoiceIds.length - a.orphanChoiceIds.length)
          .slice(0, 8)
          .map((c) => ({ name: c.name, renderType: c.renderType, orphans: c.orphanChoiceIds.length, keep: c.keepCount })),
      },
      result,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "okänt fel";
    console.error(`[wix-prune] AVBRUTET (ingen mutation): ${message}`);
    return NextResponse.json({ error: "prune_failed", message }, { status: 500 });
  }
}
