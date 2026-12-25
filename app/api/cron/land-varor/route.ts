// GET /api/cron/land-varor
//
// Gör texterna på landets språk till färdiga varor i landets varulista
// (lib/landvaror/kor.ts). Skriver bara i landets egen samling. Den svenska produkten
// läses men rörs aldrig.
//
//   ?dryRun=false   skarpt läge (standard: torrkörning, skriver ingenting)
//   ?land=DK        landet (standard DK, det enda än så länge)
//
// Cronen i vercel.json kör minut 31, efter Aosoms synkfönster (:12–:29) och före
// land-pris (:35) och VEVOR-synken (:50). Tidsbudgeten håller den borta från dem.
//
// ☠️ SVARET BÄR BARA ANTAL, aldrig id eller texter.

import { type NextRequest, NextResponse } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { felSvar, loggtext } from "@/lib/aosom/frakt-per-land";
import { arSaljland, type Saljland } from "@/lib/aosom/landsortiment";
import { allaRader, fraga, patcha, satt, sparaManga, uppdateradAt } from "@/lib/db/wix-data-klient";
import { col, LANDSKOL, VEVOR_KOL } from "@/lib/db/wix-kollektioner";
import type { Svenskvara } from "@/lib/landvaror/bilder";
import { karakterAv, vevorArtiklar, type Karakter } from "@/lib/landvaror/karakter";
import { korLandvaror, type Byggdrad, type LandvarorDeps, type Textrad } from "@/lib/landvaror/kor";
import { ORDLISTA_DK } from "@/lib/landvaror/ordlista-dk";
import { NATFRAGA } from "@/lib/landvaror/stickpropp";
import { getStore } from "@/lib/store/factory";
import type { VevorBetyg } from "@/lib/vevor/sida";
import { WIX_BASE, wixHeaders } from "@/lib/wix/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const ORDLISTA: Record<Saljland, string> = { DK: ORDLISTA_DK };
/** Klar före land-pris, som börjar fyra minuter senare. */
const BUDGET_MS = 200_000;
const FALT = ["PLAIN_DESCRIPTION", "MEDIA_ITEMS_INFO", "VARIANT_OPTION_CHOICE_NAMES"].map((f) => `fields=${f}`).join("&");

function auktoriserad(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

async function produkt(vag: string): Promise<Svenskvara | null> {
  const [slug, adress] = vag.startsWith("slug/") ? ["slug/", vag.slice(5)] : ["", vag];
  const url = `${WIX_BASE}/stores/v3/products/${slug}${encodeURIComponent(adress)}?${FALT}`;
  for (let forsok = 0; ; forsok++) {
    const res = await fetch(url, { headers: wixHeaders() });
    if (res.status === 404) return null;
    if (res.ok) return ((await res.json()) as { product: Svenskvara }).product;
    if (forsok >= 3 || (res.status !== 429 && res.status < 500)) throw new Error(`Wix svarade ${res.status} för en produkt`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** forsok));
  }
}

function deps(land: Saljland): LandvarorDeps {
  const kol = LANDSKOL[land];
  return {
    texter: async () => {
      const rader = await allaRader<Record<string, unknown>>(
        kol.texter,
        { filter: { $or: [{ _id: { $startsWith: "n_" } }, { _id: { $startsWith: "v_" } }] }, falt: ["_id", "_updatedDate"] },
        { medSystemfalt: true },
      );
      return rader.map((r) => ({ id: String(r._id), andrad: uppdateradAt(r) }));
    },
    natfraga: NATFRAGA[land],
    las: (ids) => fraga<Textrad>(kol.texter, { filter: { _id: { $hasSome: ids } }, limit: 100 }),
    ordlista: async () => {
      const rader = await fraga<Record<string, unknown>>(
        kol.texter,
        { filter: { $or: [{ _id: { $startsWith: "ordlista" } }, { _id: { $startsWith: "kortbort" } }] }, limit: 100 },
        { medSystemfalt: true },
      );
      rader.sort((a, b) => String(a._id).localeCompare(String(b._id), "sv", { numeric: true }));
      const ihop = (f: string) => rader.filter((r) => String(r._id).startsWith(f)).map((r) => String(r.markup ?? "")).join("\n");
      return { ord: `${ORDLISTA[land]}\n${ihop("ordlista")}`, kort: ihop("kortbort"), andrad: rader.map((r) => uppdateradAt(r) ?? "").sort().at(-1) || null };
    },
    byggda: async () =>
      (await allaRader<Omit<Byggdrad, "id"> & { _id: string }>(kol.varor, { falt: ["_id", "textId", "byggd", "dold", "karakter"] })).map(({ _id, ...r }) => ({ id: _id, ...r })),
    helaId: async (korta) => {
      if (!korta.length) return new Map();
      const rader = await fraga<{ _id: string }>(col("WIX_DATA_COL_MAPPINGS", "FyndplatsMappings"), { filter: { $or: korta.map((k) => ({ _id: { $startsWith: k } })) }, limit: 200 });
      return new Map(rader.map((r) => [r._id.slice(0, 8), r._id]));
    },
    produkt,
    karakterer: async (ids) => {
      const mappningar = [...(await getStore().getMappingsByWixProductIds(ids)).values()];
      const artiklar = vevorArtiklar(mappningar);
      const vevor = new Map<string, VevorBetyg | null | undefined>();
      for (let i = 0; i < artiklar.length; i += 100) {
        const del = artiklar.slice(i, i + 100);
        for (const r of await allaRader<{ _id: string; betyg?: VevorBetyg | null }>(VEVOR_KOL.avlasningar, { filter: { _id: { $in: del } }, falt: ["_id", "betyg"] })) vevor.set(r._id, r.betyg);
      }
      const ut = new Map<string, Karakter>();
      for (const m of mappningar) {
        const k = karakterAv(m, vevor);
        if (k) ut.set(m.wixProductId, k);
      }
      return ut;
    },
    spara: (rader) => sparaManga(kol.varor, rader.map((r) => ({ id: r._id, data: { ...r } }))),
    stang: async (ids) => {
      for (const id of ids) await patcha(kol.varor, id, [satt("aktiv", false)]);
    },
    nu: () => Date.now(),
  };
}

export async function GET(req: NextRequest) {
  if (!auktoriserad(req)) return NextResponse.json({ ok: false, error: "Otillåten" }, { status: 401 });
  const land = req.nextUrl.searchParams.get("land") ?? "DK";
  if (!arSaljland(land)) return NextResponse.json({ ok: false, error: "okänt land" }, { status: 400 });
  const dryRun = req.nextUrl.searchParams.get("dryRun") !== "false";
  try {
    const svar = await korLandvaror({ dryRun, budgetMs: BUDGET_MS }, deps(land));
    if (svar.byggda || svar.stangda || svar.fel) {
      console.log(
        `[land-varor] ${land}${dryRun ? " (torrkörning)" : ""}: ${svar.texter} texter, ${svar.byggda} byggda, ${svar.sparade} sparade, `
          + `${svar.saknas} saknas i Sverige, ${svar.stangda} stängda, ${svar.kvar} kvar, ${svar.fel} fel${svar.exempel.length ? `: ${svar.exempel.join(" | ")}` : ""}`,
      );
    }
    return NextResponse.json({ ok: svar.fel === 0, ...svar }, { status: svar.fel ? 500 : 200 });
  } catch (err) {
    console.error(`[land-varor] föll: ${loggtext(err)}`);
    const { status, error } = felSvar(err);
    return NextResponse.json({ ok: false, error }, { status });
  }
}
