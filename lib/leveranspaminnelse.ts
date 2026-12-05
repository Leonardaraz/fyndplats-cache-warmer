// lib/leveranspaminnelse.ts
//
// Växeln för påminnelsen om ett paket som väntar hos ombudet (2026-12-05): en
// rad i Wix (`FyndplatsButikInstallningar/leveranspaminnelse`, fältet `lage`),
// så att påslaget inte kostar ett bygge. Saknas raden är den torr.
//
//   torr: pollen loggar vem som skulle få påminnelsen, en gång per order, och
//         skickar inget. Leonard läser listan innan den slås på.
//   pa:   påminnelsen går till kunden.
//
// Larmet till Leonard efter sex dygn går i båda lägena: det når ingen kund.
// Läget cachas en minut per instans, som kassans växel (lib/kassa/lage.ts).

import { hamta, K } from "@/lib/wix-lager";

export type PaminnelseLage = "torr" | "pa";
export const PAMINNELSE_LAGE_ID = "leveranspaminnelse";

let cache: { lage: PaminnelseLage; at: number } | null = null;

export async function paminnelseVaxel(nuMs = Date.now()): Promise<PaminnelseLage> {
  if (cache && nuMs - cache.at < 60_000) return cache.lage;
  try {
    const rad = await hamta(K.installningar, PAMINNELSE_LAGE_ID);
    const lage: PaminnelseLage = rad?.lage === "pa" ? "pa" : "torr";
    cache = { lage, at: nuMs };
    return lage;
  } catch (e) {
    console.error("[leveranspaminnelse] kunde inte läsa växeln:", e instanceof Error ? e.message.slice(0, 120) : e);
    return "torr";
  }
}
