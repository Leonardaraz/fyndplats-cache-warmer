// GET /api/cron/land-fund
//
// Väljer dagens fynd i ett annat land (lib/landvaror/fund.ts). Priset sjunker varje timme
// från sju till sex, och butiken räknar ut det ur klockan.
//
//   ?dryRun=false   skarpt läge (standard: torrkörning, skriver ingenting)
//   ?land=DK        landet (standard DK, det enda än så länge)
//
// Cronen i vercel.json kör 04:04 och 04:38 UTC, före sju i landet både sommar och vinter
// och utanför synkarnas fönster. Den andra gången gör ingenting när den första lyckades.
// Före trettio dagar efter öppningen läses bara inställningen.
//
// ☠️ SVARET BÄR BARA ANTAL, aldrig id eller priser.

import { type NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { felSvar, loggtext } from "@/lib/aosom/frakt-per-land";
import { arSaljland, type Saljland } from "@/lib/aosom/landsortiment";
import type { Landsprisrad } from "@/lib/aosom/landspris";
import { allaRader, fraga, sparaManga } from "@/lib/db/wix-data-klient";
import { LANDSKOL } from "@/lib/db/wix-kollektioner";
import { korFund, type FundDeps, type Fundrad } from "@/lib/landvaror/fund";
import type { Karakter } from "@/lib/landvaror/karakter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

function auktoriserad(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

/** Null sparas inte i Wix Data: ett tomt pris är ett fält som saknas. */
const prisrad = (r: Partial<Landsprisrad>): Landsprisrad => ({
  varianter: (r.varianter ?? []).map((v) => ({ variant: v.variant ?? null, pris: v.pris ?? null, lager: v.lager ?? 0, golv: v.golv ?? null, hist: v.hist ?? [] })),
  pris: r.pris ?? null,
  saljbar: r.saljbar === true,
  skal: r.skal ?? [],
});

function deps(land: Saljland): FundDeps {
  const kol = LANDSKOL[land];
  return {
    aabnet: async () => {
      const [r] = await fraga<{ aabnet?: string }>(kol.installningar, { filter: { _id: "default" }, limit: 1 });
      return /^\d{4}-\d\d-\d\d$/.test(r?.aabnet ?? "") ? r.aabnet! : null;
    },
    rader: (fran) => allaRader<Fundrad>(kol.fund, { filter: { dag: { $gte: fran } } }),
    varor: async () =>
      (await allaRader<{ _id: string; kategori?: string; aktiv?: boolean; dold?: boolean; karakter?: Karakter }>(kol.varor, { falt: ["_id", "kategori", "aktiv", "dold", "karakter"] })).map((r) => ({
        id: r._id, kategori: r.kategori ?? "", aktiv: r.aktiv !== false && !r.dold, snit: r.karakter?.snit, antal: r.karakter?.antal,
      })),
    priser: async () => new Map((await allaRader<Partial<Landsprisrad> & { _id: string }>(kol.priser)).filter((r) => !r._id.startsWith("_")).map((r) => [r._id, prisrad(r)] as const)),
    spara: async (rader) => ({ fel: (await sparaManga(kol.fund, rader.map((r) => ({ id: r._id, data: { ...r } })))).fel.length }),
    nu: () => Date.now(),
  };
}

export async function GET(req: NextRequest) {
  if (!auktoriserad(req)) return NextResponse.json({ ok: false, error: "Otillåten" }, { status: 401 });
  const land = req.nextUrl.searchParams.get("land") ?? "DK";
  if (!arSaljland(land)) return NextResponse.json({ ok: false, error: "okänt land" }, { status: 400 });
  const dryRun = req.nextUrl.searchParams.get("dryRun") !== "false";
  try {
    const svar = await korFund(land, { dryRun }, deps(land));
    // En tom omgång är tyst: före öppningen händer ingenting i flera månader.
    if (svar.fund || svar.fel || !svar.skal) console.log(`[land-fund] ${land}${dryRun ? " (torrkörning)" : ""}: ${svar.fund} fynd valda, ${svar.fel} fel`);
    return NextResponse.json({ ok: svar.fel === 0, ...svar }, { status: svar.fel ? 500 : 200 });
  } catch (err) {
    console.error(`[land-fund] föll: ${loggtext(err)}`);
    const { status, error } = felSvar(err);
    return NextResponse.json({ ok: false, error }, { status });
  }
}
