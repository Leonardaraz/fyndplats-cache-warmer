// GET /api/cron/sakerhetskopia
//
// Nattens säkerhetskopia av produktsidorna (lib/sakerhetskopia/kopia.ts): läser
// varje synlig produkt ur Wix och sparar en fil i Vercels privata lagring, där
// den finns kvar i trettio dygn. Skriver ingenting i Wix.
//
//   ?tvinga=1   tar en kopia till fast nattens redan finns, t.ex. före en stor
//               ändring av många sidor.
//
// Cronen går 01:00 UTC, utanför Aosoms (:12 till :29 var tredje timme) och VEVOR:s
// (:50) synkar. Läsningen tar två till tre minuter.
//
// Utan ett kopplat lager svarar rutten 503 och larmar inte: då är kopian inte
// påslagen, inte trasig (docs/claude/51-sakerhetskopian.md).
//
// ☠️ SVARET BÄR BARA ANTAL OCH TIDER. Workflowens logg är publik.

import { type NextRequest, NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { isAuthorized } from "@/lib/auth";
import { felText } from "@/lib/polish/skrivplan";
import { skapaWixAnrop } from "@/lib/polish/skrivplan-wix";
import { BlobKopialager, blobNyckel } from "@/lib/sakerhetskopia/blob-lager";
import { type Larm, larmNarDetFoll, larmOmMinskning, tagKopia } from "@/lib/sakerhetskopia/kopia";
import { larma } from "@/lib/vevor/drift";

export const runtime = "nodejs";
export const maxDuration = 800;

/** Färre synliga produkter än så är inte butiken (den hade 13 000 den 2026-12-26). */
const GOLV = 5_000;

function auktoriserad(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

async function skickaLarm(larm: Larm | null): Promise<void> {
  if (!larm) return;
  await larma(larm.amne, larm.text).catch((e) => console.error(`[sakerhetskopia] larmet gick inte: ${felText(e)}`));
}

export async function GET(req: NextRequest) {
  if (!auktoriserad(req)) return NextResponse.json({ ok: false, error: "Otillåten" }, { status: 401 });
  const nyckel = blobNyckel(req.headers.get("x-vercel-oidc-token"));
  if (!nyckel) {
    console.warn("[sakerhetskopia] inget lager är kopplat, ingen kopia tagen");
    return NextResponse.json({ ok: false, error: "inget lager är kopplat till motorn" }, { status: 503 });
  }
  const lager = new BlobKopialager(nyckel);
  const start = Date.now();
  try {
    const u = await tagKopia(
      { wix: skapaWixAnrop(), lager, klocka: () => new Date() },
      { golv: GOLV, tvinga: req.nextUrl.searchParams.get("tvinga") === "1" },
    );
    const rad =
      `[sakerhetskopia] ${u.tagen ? "tagen" : "nattens fanns redan"}: ${u.fil?.antal ?? 0} produkter, ` +
      `${((u.fil?.bytes ?? 0) / 1e6).toFixed(1)} MB, ${Math.round((Date.now() - start) / 1000)} s` +
      (u.forra && u.tagen ? `, förra ${u.forra.antal}` : "");
    console.log(rad);
    if (u.tagen) await audit("sakerhetskopia", "cron", rad);
    await skickaLarm(larmOmMinskning(u));
    return NextResponse.json({ ok: true, tagen: u.tagen, taget: u.fil?.taget, antal: u.fil?.antal, bytes: u.fil?.bytes, minskat: u.minskat });
  } catch (err) {
    const fel = felText(err);
    console.error(`[sakerhetskopia] föll: ${fel}`);
    const senaste = await lager.lista().then(
      (l) => l[0] ?? null,
      () => null,
    );
    await skickaLarm(larmNarDetFoll(fel, senaste, new Date()));
    return NextResponse.json({ ok: false, error: fel }, { status: 502 });
  }
}
