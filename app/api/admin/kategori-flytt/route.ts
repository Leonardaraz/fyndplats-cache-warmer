// POST /api/admin/kategori-flytt — flyttar många varor mellan kategorier i en runda.
//
//   POST { steg, lage, bekrafta, tillbaka, plan }
//     steg      skapa | visa | till | bort | dolj, i den ordningen
//     lage      torr | skriv | verifiera. Ett utelämnat eller okänt läge är 400,
//               aldrig ett implicit "skriv".
//     bekrafta  läget skriv: antalet som torrkörningen sa
//     tillbaka  true = vägen tillbaka: samma plan, vänd (vand i lib/polish/kategori-flytt.ts)
//     plan      { namn, skapa[], till{}, bort{}, dolj[], visa[] } med kategorierna som sökvägar
//
// Anropas av workflowen "Kategori — flytta varor i en runda", som läser planen ur
// grenen och kontrollerar dess sha256. Reglerna och skälen bor i
// lib/polish/kategori-flytt.ts.
//
// Rutten rör bara kategorier och kategorilänkar. Ingen produkt-PATCH, så pris,
// lager, bilder, val och adress kan inte ändras.
//
// ☠️ SVARET GÅR TILL EN PUBLIK LOGG. Det bär kort-id, kategorinamn, utfall och antal.
//
// Auth följer huset: CRON_SECRET eller EXTENSION_API_TOKEN.

import { type NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { FLYTT_LAGEN, FLYTT_STEG, type FlyttLage, type FlyttSteg, korFlytt, valideraFlyttPlan, vand } from "@/lib/polish/kategori-flytt";
import { felText } from "@/lib/polish/skrivplan";
import { skapaWixAnrop } from "@/lib/polish/skrivplan-wix";

export const runtime = "nodejs";
export const maxDuration = 300;

function auktoriserad(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

export async function POST(req: NextRequest) {
  if (!auktoriserad(req)) return NextResponse.json({ ok: false, error: "Otillåten" }, { status: 401 });

  let kropp: { steg?: unknown; lage?: unknown; bekrafta?: unknown; tillbaka?: unknown; plan?: unknown };
  try {
    kropp = (await req.json()) as typeof kropp;
  } catch {
    return NextResponse.json({ ok: false, error: "Ogiltig JSON" }, { status: 400 });
  }
  const { steg, lage } = kropp;
  if (typeof steg !== "string" || !(FLYTT_STEG as readonly string[]).includes(steg)) {
    return NextResponse.json({ ok: false, error: `steg måste vara ett av: ${FLYTT_STEG.join(", ")}` }, { status: 400 });
  }
  if (typeof lage !== "string" || !(FLYTT_LAGEN as readonly string[]).includes(lage)) {
    return NextResponse.json({ ok: false, error: `lage måste vara ett av: ${FLYTT_LAGEN.join(", ")}` }, { status: 400 });
  }
  if (kropp.tillbaka !== undefined && typeof kropp.tillbaka !== "boolean") {
    return NextResponse.json({ ok: false, error: "tillbaka ska vara true eller false" }, { status: 400 });
  }
  const v = valideraFlyttPlan(kropp.plan);
  if ("fel" in v) {
    return NextResponse.json({ ok: false, error: "Ogiltig plan — ingenting skrivet", fel: v.fel.slice(0, 50) }, { status: 400 });
  }
  const tillbaka = kropp.tillbaka === true;
  const etikett = `${v.plan.namn} ${steg} ${lage}${tillbaka ? " (tillbaka)" : ""}`;
  try {
    const utfall = await korFlytt(tillbaka ? vand(v.plan) : v.plan, skapaWixAnrop(), {
      steg: steg as FlyttSteg,
      lage: lage as FlyttLage,
      tillbaka,
      bekrafta: typeof kropp.bekrafta === "number" && Number.isInteger(kropp.bekrafta) ? kropp.bekrafta : null,
    });
    console.log(`[kategori-flytt] ${etikett}: ${utfall.avbrutet ?? utfall.sammanfattning}`);
    return NextResponse.json({ steg, lage, tillbaka, plan: v.plan.namn, ...utfall });
  } catch (err) {
    // ☠️ Tvättat innan det lämnar rutten — ett Wix-fel kan citera data vi aldrig skickade.
    const msg = felText(err);
    console.error(`[kategori-flytt] ${etikett} misslyckades: ${msg}`);
    return NextResponse.json({ ok: false, steg, lage, error: msg }, { status: 500 });
  }
}
