// GET /api/cron/land-varor
//
// Gör texterna på landets språk till färdiga varor i landets varulista
// (lib/landvaror/kor.ts). Skriver bara i landets egen samling. Den svenska produkten
// läses men rörs aldrig.
//
//   ?dryRun=false   skarpt läge (standard: torrkörning, skriver ingenting)
//   ?land=DK        landet (standard DK, det enda än så länge)
//   ?utanText=1     räkna varorna som saknar text (annars en gång om dygnet, RAKNA_TIMME)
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
import { filmenArTextfri, lasFilmmapp, type Medieanrop } from "@/lib/landvaror/film";
import { hamtaVaror, PRODUKTFALT, type Hamtdeps } from "@/lib/landvaror/hamta";
import { karakterAv, vevorArtiklar, type Karakter } from "@/lib/landvaror/karakter";
import { korLandvaror, type Byggdrad, type LandvarorDeps, type Textrad } from "@/lib/landvaror/kor";
import { ORDLISTA_DK } from "@/lib/landvaror/ordlista-dk";
import { NATFRAGA } from "@/lib/landvaror/stickpropp";
import { varorUtanText } from "@/lib/landvaror/utan-text";
import type { ProductMappingRecord } from "@/lib/store";
import { getStore } from "@/lib/store/factory";
import type { VevorBetyg } from "@/lib/vevor/sida";
import { searchProductSummaries, WIX_BASE, wixHeaders } from "@/lib/wix/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const ORDLISTA: Record<Saljland, string> = { DK: ORDLISTA_DK };
/** Mappen i Media Manager med filmerna på landets språk. */
const FILMMAPP: Record<Saljland, string> = { DK: "produktvideor-dk" };
/** Klar före land-pris, som börjar fyra minuter senare. */
const BUDGET_MS = 200_000;
/** Körningen (UTC) som också räknar varorna utan text. Frågan om synlighet är ett anrop per hundra varor. */
const RAKNA_TIMME = 4;
const FALT = PRODUKTFALT.map((f) => `fields=${f}`).join("&");

function auktoriserad(req: NextRequest): boolean {
  if (isAuthorized(req)) return true;
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return (req.headers.get("authorization") ?? "") === `Bearer ${secret}`;
}

/** Wix svar, med nya försök när den bromsar eller vacklar. Null: 404. */
async function wix(url: string, init: RequestInit = {}): Promise<unknown> {
  for (let forsok = 0; ; forsok++) {
    const res = await fetch(url, { ...init, headers: wixHeaders() });
    if (res.status === 404) return null;
    if (res.ok) return res.json();
    if (forsok >= 3 || (res.status !== 429 && res.status < 500)) throw new Error(`Wix svarade ${res.status}`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** forsok));
  }
}

const PRODUKTER = `${WIX_BASE}/stores/v3/products/`;
const hamtdeps: Hamtdeps = {
  post: async (vag, body) => {
    const svar = await wix(PRODUKTER + vag, { method: "POST", body: JSON.stringify(body) });
    if (!svar) throw new Error("Wix känner inte igen produktfrågan");
    return svar;
  },
  en: async (vag) => {
    const [slug, adress] = vag.startsWith("slug/") ? ["slug/", vag.slice(5)] : ["", vag];
    const svar = (await wix(`${PRODUKTER}${slug}${encodeURIComponent(adress)}?${FALT}`)) as { product: Svenskvara } | null;
    return svar?.product ?? null;
  },
};

const media: Medieanrop = async (vag, body) => {
  const svar = await wix(`${WIX_BASE}/site-media/v1/${vag}`, body ? { method: "POST", body: JSON.stringify(body) } : {});
  if (!svar) throw new Error("Wix känner inte igen mediefrågan");
  return svar;
};

function deps(land: Saljland): LandvarorDeps {
  const kol = LANDSKOL[land];
  return {
    filmlista: async () => {
      const [egna, rad] = await Promise.all([
        lasFilmmapp(FILMMAPP[land], media),
        fraga<{ markup?: string }>(kol.texter, { filter: { _id: "filmutantext" }, limit: 1 }),
      ]);
      return { egna, textfria: new Set((rad[0]?.markup ?? "").split(/\s+/).filter(Boolean)) };
    },
    textfriaFilmer: async (ids) => {
      const mappningar = [...(await getStore().getMappingsByWixProductIds(ids)).values()];
      return new Set(mappningar.filter(filmenArTextfri).map((m) => m.wixProductId));
    },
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
    produkter: (vagar) => hamtaVaror(vagar, hamtdeps),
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

/** Varor som syns i den svenska butiken men saknar text på landets språk, och inte är undantagna. */
async function antalUtanText(land: Saljland): Promise<number> {
  const { texter, byggda } = deps(land);
  const [t, b, undantag] = await Promise.all([
    texter(),
    byggda(),
    fraga<{ markup?: string }>(LANDSKOL[land].texter, { filter: { _id: "undantag" }, limit: 1 }),
  ]);
  const saknar = await varorUtanText(
    { texter: t.map((r) => r.id), byggda: b.map((r) => r.id), undantag: undantag[0]?.markup ?? "" },
    {
      mappningar: async () =>
        (await allaRader<Pick<ProductMappingRecord, "supplier" | "supplierProductId"> & { _id: string }>(
          col("WIX_DATA_COL_MAPPINGS", "FyndplatsMappings"),
          { falt: ["_id", "supplier", "supplierProductId"] },
        )).map(({ _id, ...r }) => ({ wixProductId: _id, ...r })),
      synliga: async (ids) => new Set([...(await searchProductSummaries(ids)).values()].filter((p) => p.visible !== false).map((p) => p.id)),
    },
  );
  return saknar.length;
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
    const rakna = req.nextUrl.searchParams.get("utanText") === "1" || new Date().getUTCHours() === RAKNA_TIMME;
    // Varorna är redan byggda här, så en räkning som faller får inte se ut som att jobbet föll.
    const utanText = rakna
      ? await antalUtanText(land).catch((err) => {
          console.error(`[land-varor] varorna utan text gick inte att räkna: ${loggtext(err)}`);
          return undefined;
        })
      : undefined;
    if (utanText) console.warn(`[land-varor] ${land}: ${utanText} varor i den svenska butiken saknar text på landets språk`);
    return NextResponse.json({ ok: svar.fel === 0, ...svar, utanText }, { status: svar.fel ? 500 : 200 });
  } catch (err) {
    console.error(`[land-varor] föll: ${loggtext(err)}`);
    const { status, error } = felSvar(err);
    return NextResponse.json({ ok: false, error }, { status });
  }
}
