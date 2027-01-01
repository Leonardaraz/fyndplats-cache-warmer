// GET /api/admin/kategorikoll
//
// KATEGORIKOLLEN (planen A4/A5, 2026-11-04). Bara läsning, ingen skrivning.
//
// Läser kategoriträdet och alla synliga produkter med deras direkta kategorier
// en gång, och räknar vilka varor som saknar en kategori som namnet pekar ut:
// en underkategori med samma namn som varan, eller sortssidan och samlingen den
// hör till (lib/polish/typkategori.ts och typregler.ts). Poleringen stoppar nya
// varor med samma regel. Det här visar dem som ändå blev fel.
//
// Räknar också varor som bara ligger i en avdelning (2027-01-01): fyra ställdon hade
// Verktyg & Maskiner och ingen underkategori, och inget ord i regeln pekade ut dem.
//
// Till runda S20 (2026-12-30) räknade kollen också brödsmulan före och efter en
// regel som aldrig släpptes i butiken. Butikens regel bor i headless-site
// lib/breadcrumb-category.ts och har ingen kopia här.
//
// ☠️ Svaret går till en publik Actions-logg: det bär antal, kategorinamn och
// Wix-id, aldrig produktnamn, priser eller artikelnummer. Namnen slås upp
// lokalt ur id:na.

import { type NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { skapaWixAnrop } from "@/lib/polish/skrivplan-wix";
import { lasKategoritradet } from "@/lib/wix/kategoritrad";
import { saknadeTypkategorier, saknarUnderkategori } from "@/lib/polish/typkategori";
import { lasSynligaProdukter } from "@/lib/kategorikoll/produkter";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

/** Wix-id per grupp i svaret. Antalet är alltid det fulla. */
const ID_PER_GRUPP = 40;

function auktoriserad(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

export async function GET(req: NextRequest) {
  if (!auktoriserad(req)) return NextResponse.json({ ok: false, error: "Otillåten" }, { status: 401 });
  const wix = skapaWixAnrop();
  try {
    const trad = await lasKategoritradet(wix);
    const namnPer = new Map(trad.map((k) => [k.id, k.namn]));

    // Filtret följer bara med första sidan; se lib/kategorikoll/produkter.ts.
    const produkter = await lasSynligaProdukter(wix);

    const typ = new Map<string, { antal: number; ids: string[] }>();
    let typSaknas = 0;
    const utanUnderkategori: { antal: number; ids: string[] } = { antal: 0, ids: [] };
    for (const p of produkter) {
      const kat = p.kat.map((id) => namnPer.get(id)).filter((n): n is string => n !== undefined);
      const saknade = saknadeTypkategorier({ namn: p.namn, kat }, trad);
      if (saknade.length) typSaknas++;
      if (kat.length === 0 || saknarUnderkategori(kat, trad)) {
        utanUnderkategori.antal++;
        if (utanUnderkategori.ids.length < ID_PER_GRUPP) utanUnderkategori.ids.push(p.id);
      }
      for (const s of saknade) {
        const g = typ.get(s.kategori) ?? { antal: 0, ids: [] };
        g.antal++;
        if (g.ids.length < ID_PER_GRUPP) g.ids.push(p.id);
        typ.set(s.kategori, g);
      }
    }

    const sorterad = (m: Map<string, { antal: number; ids: string[] }>, nyckel: string) =>
      [...m.entries()].sort((a, b) => b[1].antal - a[1].antal).map(([k, v]) => ({ [nyckel]: k, ...v }));
    const svar = {
      ok: true,
      produkter: produkter.length,
      iLager: produkter.filter((p) => p.iLager).length,
      typkopplingar: { produkter: typSaknas, perKategori: sorterad(typ, "kategori") },
      utanUnderkategori,
    };
    console.log(`[kategorikoll] ${svar.produkter} produkter: ${typSaknas} saknar en kategori som namnet pekar ut, ${utanUnderkategori.antal} ligger bara i en avdelning`);
    return NextResponse.json(svar, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const msg = String((e as Error)?.message ?? e).slice(0, 300);
    console.error(`[kategorikoll] ${msg}`);
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
