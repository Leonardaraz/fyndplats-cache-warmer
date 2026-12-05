// lib/track17-las.ts
//
// 17TRACK:s läge för nummer som redan är registrerade, i klump (2026-12-05).
// Leveranspollen (app/api/cron/ae-delivery-poll) läser det för paket som varken
// AliExpress eller GLS känner, främst DPD-, UPS- och PostNord-paketen från
// Aosom och VEVOR.
//
// VARFÖR. 17TRACK pushar "if there is a change to the package status"
// (API-dokumentationen v2.2). Ett DPD-paket hos ett ombud står kvar på
// OutForDelivery hos 17TRACK, också sedan kunden hämtat det, så ingen push
// kommer. 10258 låg så från 28 november med bara "på väg", och 10077 står
// fortfarande på "på väg" sedan 14 oktober. Pollen läser därför läget själv,
// och samma beslut som pushen (lib/delivery-status) avgör.
//
// ☠️ Bara gettrackinfo, aldrig register: en registrering får 17TRACK att
// pusha, och en push kan ge ett kundmejl (se /api/track). Ett nummer som inte
// är registrerat svarar 17TRACK nej på, och det blir då ingen rad.

import { bastForst } from "@/lib/track17-registreringar";
import type { SparHandelse, SparLed } from "@/lib/delivery-status";

const GETINFO_URL = "https://api.17track.net/track/v2.2/gettrackinfo";
/** 17TRACK tar högst 40 nummer per anrop. */
const PER_ANROP = 40;
/** Pollens tidsbudget är 50 s: två anrop får inte ta den. */
const TIDSGRANS_MS = 8_000;

export interface SparInfo {
  latest_status?: { status?: string; sub_status?: string } | null;
  latest_event?: SparHandelse | null;
  tracking?: { providers?: Array<{ provider?: { name?: string } | null; events?: SparHandelse[] | null } & SparLed> | null } | null;
}

interface Rad {
  number?: string;
  carrier?: number | null;
  track_info?: SparInfo | null;
}

/**
 * Läget per nummer (nyckeln i versaler), för de nummer 17TRACK har. Är ett
 * nummer registrerat hos flera transportörer gäller raden med flest händelser
 * (bastForst, order #10313). Kastar aldrig: ett fel ger färre rader, och
 * pollen gör då som förut.
 */
export async function lasSparInfo(nummer: readonly string[], fetchImpl: typeof fetch = fetch): Promise<Map<string, SparInfo>> {
  const ut = new Map<string, SparInfo>();
  const apiKey = process.env.TRACK17_API_KEY;
  const unika = [...new Set(nummer.map((n) => n.trim()).filter(Boolean))];
  if (!apiKey || unika.length === 0) return ut;
  for (let i = 0; i < unika.length; i += PER_ANROP) {
    const del = unika.slice(i, i + PER_ANROP);
    try {
      const res = await fetchImpl(GETINFO_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "17token": apiKey },
        body: JSON.stringify(del.map((number) => ({ number }))),
        cache: "no-store",
        signal: AbortSignal.timeout(TIDSGRANS_MS),
      });
      if (!res.ok) {
        console.warn(`[track17-las] gettrackinfo svarade HTTP ${res.status} för ${del.length} nummer`);
        continue;
      }
      const json = (await res.json()) as { data?: { accepted?: Rad[] | null } | null };
      const perNummer = new Map<string, Rad[]>();
      for (const rad of json.data?.accepted ?? []) {
        const nr = rad?.number?.trim().toUpperCase();
        if (!nr || !rad.track_info) continue;
        perNummer.set(nr, [...(perNummer.get(nr) ?? []), rad]);
      }
      for (const [nr, rader] of perNummer) {
        const basta = bastForst(rader)[0];
        if (basta?.track_info) ut.set(nr, basta.track_info);
      }
    } catch (err) {
      console.warn("[track17-las] gettrackinfo misslyckades", err instanceof Error ? err.message : err);
    }
  }
  return ut;
}
