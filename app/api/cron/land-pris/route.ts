// GET /api/cron/land-pris
//
// Pris och lager för varorna som säljs i ett annat land (lib/aosom/landspris.ts).
// Skriver bara i landets egen samling. Den svenska produkten rörs aldrig.
//
//   ?dryRun=false   skarpt läge (standard: torrkörning, skriver ingenting)
//   ?land=DK        landet (standard DK, det enda än så länge)
//
// Cronen i vercel.json kör var tredje timme, minut 35: efter Aosoms synkfönster
// (:12–:29) och före VEVOR-synken (:50).
//
// ☠️ SVARET BÄR BARA ANTAL OCH SKÄL, aldrig priser, id eller multiplikatorn.

import { type NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { fetchAosomFeed } from "@/lib/aosom/feed";
import { felSvar, loggtext } from "@/lib/aosom/frakt-per-land";
import { arSaljland } from "@/lib/aosom/landsortiment";
import { korLandspris, type LandsprisDeps } from "@/lib/aosom/landspris";
import { eurToDkkFromEnv, eurToSekFromEnv } from "@/lib/config";
import { allaRader, sparaManga } from "@/lib/db/wix-data-klient";
import { LANDSKOL } from "@/lib/db/wix-kollektioner";
import type { Fundrad } from "@/lib/landvaror/fund";
import { getAppConfig } from "@/lib/store/app-config";
import { getStore } from "@/lib/store/factory";
import { getPricingRules } from "@/lib/store/pricing-config";
import { liveVevorSynkDeps, vevorKalla } from "@/lib/vevor/synk";
import { searchProductSummaries } from "@/lib/wix/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

function auktoriserad(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

function deps(kol: (typeof LANDSKOL)[keyof typeof LANDSKOL]): LandsprisDeps {
  return {
    hamtaFlodet: () => fetchAosomFeed(undefined, fetch, { fraktPerLand: true }),
    lasVevor: async () => {
      const { kalla } = await liveVevorSynkDeps();
      return (await vevorKalla(kalla).las()).rader;
    },
    varor: async () => (await allaRader<{ _id: string; el?: boolean; energi?: boolean; vantar?: boolean }>(kol.varor, { falt: ["_id", "el", "energi", "vantar"] })).filter((r) => !r._id.startsWith("_")).map((r) => ({ id: r._id, el: r.el === true, energi: r.energi === true, vantar: r.vantar === true })),
    elTillatet: async () => (await getAppConfig()).danskElTillatet?.toLowerCase() === "ja",
    mappningar: (ids) => getStore().getMappingsByWixProductIds(ids),
    synliga: async (ids) => new Set([...(await searchProductSummaries(ids)).values()].filter((p) => p.visible !== false).map((p) => p.id)),
    salda: async () => {
      const store = getStore();
      const [vantande, bestallda] = await Promise.all([store.listTasks("pending"), store.listTasks("ordered")]);
      return [...vantande, ...bestallda];
    },
    regler: () => getPricingRules(),
    multiplikator: async () => (await getAppConfig()).danskMultiplikator,
    forra: async () => new Map((await allaRader<Record<string, unknown>>(kol.priser)).map((r) => [String(r._id), r] as const)),
    fund: (fran) => allaRader<Fundrad>(kol.fund, { filter: { dag: { $gte: fran } } }),
    spara: (rader) => sparaManga(kol.priser, rader),
    kurser: { eurToSek: eurToSekFromEnv(), eurToLokal: eurToDkkFromEnv() },
  };
}

export async function GET(req: NextRequest) {
  if (!auktoriserad(req)) return NextResponse.json({ ok: false, error: "Otillåten" }, { status: 401 });
  const land = req.nextUrl.searchParams.get("land") ?? "DK";
  if (!arSaljland(land)) return NextResponse.json({ ok: false, error: "okänt land" }, { status: 400 });
  const dryRun = req.nextUrl.searchParams.get("dryRun") !== "false";
  try {
    const svar = await korLandspris(land, { dryRun }, deps(LANDSKOL[land]));
    console.log(
      `[land-pris] ${land}${dryRun ? " (torrkörning)" : ""}: ${svar.varor} varor, ${svar.saljbara} går att köpa, ${svar.slut} slut, `
        + `${svar.stoppade} stoppade, ${svar.andrade} ändrade, ${svar.fel} fel`,
    );
    return NextResponse.json({ ok: svar.fel === 0, ...svar }, { status: svar.fel ? 500 : 200 });
  } catch (err) {
    console.error(`[land-pris] föll: ${loggtext(err)}`);
    const { status, error } = felSvar(err);
    return NextResponse.json({ ok: false, error }, { status });
  }
}
