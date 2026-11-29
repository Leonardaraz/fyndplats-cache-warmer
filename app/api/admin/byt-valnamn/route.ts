// GET/POST /api/admin/byt-valnamn — byt namn på ETT val i en option på en produkt ("1 kärl" → "2 kärl"), 2026-11-29.
//
// Logiken, bakgrunden och alla skäl står i lib/wix/byt-valnamn.ts. Rutten är gränssnittet: auktorisering,
// parametrar, spärren mot Aosoms synkfönster och vad som skrivs ut.
//
// TORRT ÄR DEFAULT. Utan `dryRun=false` skrivs ingenting; du får planen.
//
// Query:
//   ?produkt=<wix-id>   produkten (uuid)
//   ?option=Storlek     optionens namn (versaler spelar ingen roll)
//   ?fran=1 kärl        valets nuvarande namn (exakt)
//   ?till=2 kärl        det nya namnet (högst 50 tecken, inget artikelnummer)
//   ?dryRun=false       skarp skrivning
//
// ☠️ INGEN SKRIVNING INNE I SYNKFÖNSTRET. Aosoms lager- och priskörningar går 00, 03 … 21 UTC runt :12–:29
// (lib/wix/synkfonster.ts). Körningen jämför lagret före och efter och tolkar en ändring som en avvikelse, så
// en skarp körning där (eller så nära att den skulle löpa in i fönstret) vägras med 409.
//
// ☠️ SVARET BÄR BARA WIX-ID, RÄKNARE OCH VALNAMN. Det hamnar i en publik Actions-logg: inga priser, artikelnummer
// eller kostnader. Felkroppar från Wix redigeras (artikelnummerformer) innan de lämnar modulen.

import { type NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { skapaWixAnrop } from "@/lib/polish/skrivplan-wix";
import { getStore } from "@/lib/store/factory";
import { bytValnamn, valideraInput } from "@/lib/wix/byt-valnamn";
import { nastaFonsterSlut, sekunderTillSkrivning } from "@/lib/wix/synkfonster";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Körningen tar några sekunder; så många sekunder före nästa fönster ska den vara klar. */
const SYNK_MARGINAL_SEK = 90;

function auktoriserad(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

function fel(status: number, error: string, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ ok: false, error, ...extra }, { status });
}

async function handle(req: NextRequest) {
  if (!auktoriserad(req)) return fel(401, "Otillåten");

  const q = req.nextUrl.searchParams;
  const input = {
    produktId: (q.get("produkt") ?? "").trim(),
    option: q.get("option") ?? "",
    fran: q.get("fran") ?? "",
    till: q.get("till") ?? "",
    torr: q.get("dryRun") !== "false",
  };
  const ogiltigt = valideraInput(input);
  if (ogiltigt) return fel(400, ogiltigt);

  if (!input.torr) {
    const nu = new Date();
    if (sekunderTillSkrivning(nu, SYNK_MARGINAL_SEK) < 1) {
      return fel(409, "synkfonster: Aosoms synk skriver lager och priser nu eller strax. Vänta tills fönstret är slut.", {
        vantaTillUtc: nastaFonsterSlut(nu).toISOString(),
      });
    }
  }

  const store = getStore();
  try {
    const svar = await bytValnamn(input, {
      wix: skapaWixAnrop(),
      getMapping: (id) => store.getMappingByWixProductId(id),
      saveMapping: (m) => store.saveMapping(m),
    });
    console.log(
      `[byt-valnamn] ${input.torr ? "torrt" : "skarpt"} ${input.produktId}: ${svar.ok ? "ok" : `hinder ${svar.hinder}`}`
        + (svar.plan ? ` (${svar.plan.tillstand}, ${svar.plan.varianter} varianter, ${svar.plan.mappningsvarianter} i mappningen)` : ""),
    );
    if (!input.torr && (svar.ok || svar.hinder === "avvikelse" || svar.hinder === "mappning_foll" || svar.hinder === "aterlasning_foll")) {
      await audit(
        "byt-valnamn",
        input.produktId,
        `${input.option}: ${input.fran} → ${input.till}: ${svar.ok ? "bytt" : `STOPPAD (${svar.hinder})`}`,
      );
    }
    // Ett hinder före skrivningen är ett 422: ingenting skrevs och indatan ska rättas. Ett fel efter den är 500.
    const status = svar.ok ? 200 : ["avvikelse", "mappning_foll", "aterlasning_foll", "skrivning_foll", "lasning_foll"].includes(svar.hinder ?? "") ? 500 : 422;
    return NextResponse.json(svar, { status });
  } catch (err) {
    const message = (err instanceof Error ? err.message : String(err)).slice(0, 300);
    console.error(`[byt-valnamn] körningen föll: ${message}`);
    return fel(500, "körningen föll — se Vercel-loggen");
  }
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
