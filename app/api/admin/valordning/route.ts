// POST /api/admin/valordning
//
// Sorterar om valen i storleks- och antalsoptioner från minst till störst på
// befintliga sidor (Leonard 2026-12-09). Allt om vad som skrivs, vad som rörs
// och kontrollen efter står i lib/wix/valordning-kor.ts.
//
// Kropp: { ids: string[] | "id1,id2", apply?: boolean }
//
// ☠️ TORRKÖRNING ÄR DEFAULT. Utan `apply: true` skrivs ingenting — svaret är
// planen per produkt och option: ordningen före och efter, och vad som lämnas.
//
// ☠️ HÖGST 40 PRODUKTER PER ANROP, och körningen stannar vid första fel eller
// avvikelse. Det som inte nåddes står i `ejNadda`.
//
// ☠️ SVARET BÄR ALDRIG EN KOSTNAD, EN SKU ELLER ETT ARTIKELNUMMER — det går till
// en publik Actions-logg. Auth följer huset: CRON_SECRET eller EXTENSION_API_TOKEN.

import { type NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { getStore } from "@/lib/store/factory";
import { VALORDNING_MAX, korValordning } from "@/lib/wix/valordning-kor";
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
  if (ids.length > VALORDNING_MAX) {
    return NextResponse.json({ ok: false, error: `högst ${VALORDNING_MAX} produkter per körning (fick ${ids.length})` }, { status: 400 });
  }
  const apply = body.apply === true;

  try {
    const svar = await korValordning(ids, { wix: skapaWixAnrop() }, { apply });
    const sorterade = svar.utfall.filter((u) => u.status === "sorterad");
    if (apply && sorterade.length > 0) {
      await getStore().appendAudit({
        at: new Date().toISOString(),
        kind: "valordning",
        ref: sorterade.map((u) => u.productId).join(","),
        detail: sorterade
          .map((u) => `${u.productId.slice(0, 8)}: ${u.axlar.filter((a) => a.beslut === "sorteras").map((a) => `${a.axel} ${(a.efter ?? []).join(" · ")}`).join("; ")}`)
          .join(" | ")
          .slice(0, 2000),
      }).catch(() => undefined);
    }
    return NextResponse.json(svar, { status: svar.ok ? 200 : 500 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: felText(e) }, { status: 500 });
  }
}
