// POST /api/admin/sakerhetskopia — jämför sidor med en säkerhetskopia och lägg tillbaka dem.
//
//   POST { lage, dag?, pids?, falt?, bekrafta? }
//     lage      lista | torr | skriv. Ett utelämnat eller okänt läge är 400,
//               aldrig ett implicit "skriv".
//     dag       ÅÅÅÅ-MM-DD: den senaste kopian från den dagen. Utan dag: den nyaste.
//     pids      produkternas id, högst 40
//     falt      name, plainDescription, seoData, media. Utan falt: alla fyra.
//     bekrafta  läget skriv: antalet sidor som torrkörningen sa att den skriver
//
// Reglerna bor i lib/sakerhetskopia/kopia.ts. Priser, lager, synlighet, val och
// varianter rörs aldrig. Anropas av workflowen "Säkerhetskopia — ta, lista och
// lägg tillbaka".
//
// ☠️ ALDRIG I AOSOMS SYNKFÖNSTER: synken skriver på samma produkter.
// ☠️ SVARET GÅR TILL EN PUBLIK LOGG: kort-id, fältnamn, utfall och antal, aldrig texterna.

import { type NextRequest, NextResponse } from "next/server";
import { audit } from "@/lib/audit";
import { isAuthorized } from "@/lib/auth";
import { uppfriskaProduktsida } from "@/lib/headless/produktsida";
import { felText, UUID } from "@/lib/polish/skrivplan";
import { skapaWixAnrop } from "@/lib/polish/skrivplan-wix";
import { BlobKopialager, blobNyckel } from "@/lib/sakerhetskopia/blob-lager";
import { aterstall, ATERSTALLBARA, type Aterstallbart, MAX_ATERSTALLNING } from "@/lib/sakerhetskopia/kopia";
import { nastaFonsterSlut, sekunderTillSkrivning } from "@/lib/wix/synkfonster";

export const runtime = "nodejs";
export const maxDuration = 300;

const LAGEN = ["lista", "torr", "skriv"] as const;

function auktoriserad(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

const fel = (error: string, status: number, mer: object = {}) => NextResponse.json({ ok: false, error, ...mer }, { status });

export async function POST(req: NextRequest) {
  if (!auktoriserad(req)) return fel("Otillåten", 401);
  const nyckel = blobNyckel(req.headers.get("x-vercel-oidc-token"));
  if (!nyckel) return fel("inget lager är kopplat till motorn", 503);

  const k = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!k) return fel("Ogiltig JSON", 400);
  const lage = LAGEN.find((l) => l === k.lage);
  if (!lage) return fel(`lage måste vara ett av: ${LAGEN.join(", ")}`, 400);

  const lager = new BlobKopialager(nyckel);
  try {
    const kopior = await lager.lista();
    if (lage === "lista") {
      return NextResponse.json({ ok: true, lage, kopior: kopior.map(({ taget, antal, bytes }) => ({ taget, antal, bytes })) });
    }

    const pids = [...new Set(Array.isArray(k.pids) ? k.pids : [])];
    if (pids.length === 0 || pids.length > MAX_ATERSTALLNING || !pids.every((p): p is string => typeof p === "string" && UUID.test(p))) {
      return fel(`pids ska vara 1 till ${MAX_ATERSTALLNING} produkt-id`, 400);
    }
    const falt = Array.isArray(k.falt) && k.falt.length > 0 ? k.falt : [...ATERSTALLBARA];
    if (!falt.every((f): f is Aterstallbart => (ATERSTALLBARA as readonly unknown[]).includes(f))) {
      return fel(`falt ska vara bland: ${ATERSTALLBARA.join(", ")}`, 400);
    }
    if (k.dag !== undefined && !(typeof k.dag === "string" && /^\d{4}-\d{2}-\d{2}$/.test(k.dag))) return fel("dag ska ha formen ÅÅÅÅ-MM-DD", 400);
    const kopia = kopior.find((f) => k.dag === undefined || f.taget.startsWith(k.dag as string));
    if (!kopia) return fel("det finns ingen kopia från den dagen", 404, { finns: kopior.map((f) => f.taget.slice(0, 10)) });

    if (lage === "skriv" && sekunderTillSkrivning(new Date(), maxDuration) === 0) {
      return fel("synkfonster: Aosoms synk skriver nu eller strax. Ingenting skrivet. Kör igen efter fönstret.", 409, {
        efter: nastaFonsterSlut(new Date()).toISOString(),
      });
    }

    const u = await aterstall(
      { wix: skapaWixAnrop(), lager, uppfriska: uppfriskaProduktsida },
      { namn: kopia.namn, pids, falt, skriv: lage === "skriv", bekrafta: typeof k.bekrafta === "number" ? k.bekrafta : null },
    );
    const rad = `[sakerhetskopia] ${lage} ur kopian ${kopia.taget.slice(0, 16)}: ${u.attSkriva} av ${pids.length} sidor skiljer sig, ${u.rader.filter((r) => !r.ok).length} fel${u.avbrutet ? `, avbrutet: ${u.avbrutet}` : ""}`;
    console.log(rad);
    if (lage === "skriv") await audit("sakerhetskopia", "admin", rad.slice(0, 900));
    return NextResponse.json({ ...u, lage, taget: kopia.taget });
  } catch (err) {
    const msg = felText(err);
    console.error(`[sakerhetskopia] ${lage} misslyckades: ${msg}`);
    return fel(msg, 500, { lage });
  }
}
