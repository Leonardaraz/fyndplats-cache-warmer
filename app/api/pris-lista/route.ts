import { type NextRequest, NextResponse } from "next/server";
import { forListClient } from "../../../lib/list-payload";
import { PRIS_PA_SIDAN, PRIS_SIDA, PRIS_TIER_PA_SIDAN, resolvePriceList, resolvePriceTierList } from "../../../lib/seo/programmatic";
import { attachRatings } from "../../../lib/review-aggregates";
import { currentDayMs } from "../../../lib/sort-products";

// GET /api/pris-lista?k=<pris>-<sida>             (k=500-1 är korten 25 till 72 under 500 kr)
// GET /api/pris-lista?k=<pris>-<kategori>-<sida>  (k=1000-hobby-musik-1 är korten 25 till 72
//                                                  på /under-1000-kr/hobby-musik)
//
// Nästa kort för knappen "Visa fler" (components/pris-fler.tsx): på översikterna
// /under-{200,500,1000}-kr (Leonard 2026-11-18) och på varje kategorisida under
// ett pris (Leonard 2026-11-29: "Alla kategorier med under 1000 kr kategori måste
// ha en visa mer knapp"). Sidan bär de första korten; resten hämtas härifrån,
// 48 i taget, i samma ordning som sidan (resolvePriceList och resolvePriceTierList
// i lib/seo/programmatic.ts).
//
// EN parameter, som /api/lista: varje annan parameter hade blivit en egen
// CDN-nyckel. Sidnumret har ett tak ur listans längd, så påhittade nummer ger
// 404 i stället för en uträkning, och en kategori utan prissida ger 404.
export const revalidate = 3600;

const CACHE = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";
const OVERSIKT = /^(\d{2,5})-(\d{1,3})$/;
const KATEGORI = /^(\d{2,5})-([a-z0-9]+(?:-[a-z0-9]+)*)-(\d{1,3})$/;
const SAKNAS = { status: 404, headers: { "Cache-Control": "public, s-maxage=300" } };

export async function GET(req: NextRequest) {
  const params = [...req.nextUrl.searchParams.keys()];
  const k = params.length === 1 ? (req.nextUrl.searchParams.get("k") ?? "") : "";
  const oversikt = OVERSIKT.exec(k);
  const kategori = oversikt ? null : KATEGORI.exec(k);
  if (!oversikt && !kategori) return NextResponse.json({ error: "okänd lista" }, { status: 400 });

  const pris = Number((oversikt ?? kategori)![1]);
  const sida = Number(oversikt ? oversikt[2] : kategori![3]);
  const lista = oversikt ? await resolvePriceList(pris) : await resolvePriceTierList(pris, kategori![2]);
  if (!lista) return NextResponse.json({ error: "okänd lista" }, SAKNAS);
  // Så många kort står redan på sidan: 24 på översikten och 24 på kategorisidan.
  const paSidan = oversikt ? PRIS_PA_SIDAN : PRIS_TIER_PA_SIDAN;
  const fran = paSidan + (sida - 1) * PRIS_SIDA;
  if (sida < 1 || fran >= lista.length) return NextResponse.json({ error: "okänd sida" }, SAKNAS);
  const kort = forListClient(await attachRatings(lista.slice(fran, fran + PRIS_SIDA)), currentDayMs());
  return NextResponse.json({ kort, kvar: Math.max(0, lista.length - fran - kort.length) }, { headers: { "Cache-Control": CACHE } });
}
