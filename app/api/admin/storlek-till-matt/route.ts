// POST /api/admin/storlek-till-matt
//
// Flyttar valet på befintliga sidor från vallistan "Storlek" till "Mått"
// (Leonard 2026-12-28). Allt om vad som skrivs, vad som rörs, kontrollen efter
// och omkörningen står i lib/wix/storlek-till-matt-kor.ts.
//
// Kropp: { ids: string[] | "id1,id2", apply?: boolean, tillbaka?: boolean }
//
// ☠️ TORRKÖRNING ÄR DEFAULT. Utan `apply: true` skrivs ingenting — svaret är
// planen per sida: valens namn, och hindren.
//
// ☠️ HÖGST 25 SIDOR PER ANROP, och körningen stannar vid första fel eller
// avvikelse. Det som inte nåddes står i `ejNadda`.
//
// ☠️ SVARET BÄR ALDRIG EN KOSTNAD, EN SKU ELLER ETT ARTIKELNUMMER — det går till
// en publik Actions-logg. Auth följer huset: CRON_SECRET eller EXTENSION_API_TOKEN.

import { type NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { patcha, satt } from "@/lib/db/wix-data-klient";
import { storeBackend } from "@/lib/store/backend";
import { getStore } from "@/lib/store/factory";
import { getFargbildLager } from "@/lib/store/fargbilder";
import { MAPPNINGAR_KOL } from "@/lib/store/wix-data";
import { queryCustomizations } from "@/lib/wix/prune-customizations";
import { FLYTT_MAX, korStorlekTillMatt } from "@/lib/wix/storlek-till-matt-kor";
import { skapaWixAnrop } from "@/lib/polish/skrivplan-wix";
import { felText } from "@/lib/polish/skrivplan";

export const runtime = "nodejs";
export const maxDuration = 300;

const PRODUKT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function auktoriserad(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

/** Produkt-id ur en lista eller en kommaseparerad text. */
function idnAv(x: unknown): string[] {
  const delar = Array.isArray(x) ? x : typeof x === "string" ? x.split(/[,\s]+/) : [];
  return [...new Set(delar.filter((d): d is string => typeof d === "string").map((d) => d.trim().toLowerCase()).filter(Boolean))];
}

export async function POST(req: NextRequest) {
  if (!auktoriserad(req)) {
    return NextResponse.json({ ok: false, error: "Otillåten" }, { status: 401 });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Ogiltig JSON" }, { status: 400 });
  }
  const ids = idnAv(body.ids);
  if (ids.length === 0) {
    return NextResponse.json({ ok: false, error: "ids krävs (Wix-produkt-id, kommaseparerade)" }, { status: 400 });
  }
  const felaktiga = ids.filter((id) => !PRODUKT_ID.test(id));
  if (felaktiga.length > 0) {
    return NextResponse.json({ ok: false, error: `inte ett Wix-produkt-id: ${felaktiga.slice(0, 5).join(", ")}` }, { status: 400 });
  }
  if (ids.length > FLYTT_MAX) {
    return NextResponse.json({ ok: false, error: `högst ${FLYTT_MAX} sidor per körning (fick ${ids.length})` }, { status: 400 });
  }
  if (storeBackend() !== "wix-data") {
    return NextResponse.json({ ok: false, error: "kopplingarna bor inte i Wix i den här miljön" }, { status: 503 });
  }
  const apply = body.apply === true;
  const tillbaka = body.tillbaka === true;

  try {
    const store = getStore();
    const svar = await korStorlekTillMatt(
      ids,
      {
        wix: skapaWixAnrop(),
        lasKoppling: (id) => store.getMappingByWixProductId(id),
        // Bara fältet: synken skriver samma rader (lib/medlem/ej-medlemspris.ts gör likadant).
        skrivVarianter: async (id, variants) => (await patcha(MAPPNINGAR_KOL, id, [satt("variants", variants)])) === "applied",
        lasListor: queryCustomizations,
        fargbilder: getFargbildLager(),
      },
      { apply, tillbaka },
    );
    const flyttade = svar.utfall.filter((u) => u.status === "flyttad");
    if (apply && flyttade.length > 0) {
      await store.appendAudit({
        at: new Date().toISOString(),
        kind: "storlek-till-matt",
        ref: flyttade.map((u) => u.productId).join(","),
        detail: `${flyttade[0].fran} → ${flyttade[0].till}: `
          + flyttade.map((u) => `${u.productId.slice(0, 8)} ${u.val.join(" · ")}`).join(" | ").slice(0, 1900),
      }).catch(() => undefined);
    }
    return NextResponse.json(svar, { status: svar.ok ? 200 : 500 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: felText(e) }, { status: 500 });
  }
}
