"use client";

// Ett tryck på en produkt öppnar sidan med bilderna överst, precis under
// sidhuvudet (Leonard 2026-10-07). Gäller bara när sidan staplas (mobil och
// smal surfplatta); på dator står bilderna redan bredvid texten högst upp.
// Bakgrund och signaler: lib/sidminne.ts.

import { useLayoutEffect } from "react";
import { KLICK_NYCKEL, klickadeHit, type Fonster } from "../lib/sidminne";

/** Rullar direkt till y. html har scroll-behavior:smooth, och en glidande
 *  färd är just det kunden inte ska se. Glidet stängs av för det här anropet
 *  i stället för att skicka behavior:"instant", som äldre Safari avvisar med
 *  ett TypeError. */
export function rullaDirekt(y: number): void {
  const html = document.documentElement;
  const fore = html.style.scrollBehavior;
  html.style.scrollBehavior = "auto";
  window.scrollTo(0, Math.max(0, Math.round(y)));
  html.style.scrollBehavior = fore;
}

/** Luft mellan sidhuvudet och bildernas överkant. */
const LUFT = 12;

export function useLandaVidBilder(): void {
  useLayoutEffect(() => {
    const w = window as unknown as Fonster;
    if (!klickadeHit(w, location.pathname, Date.now())) return;
    // Signalen förbrukas, så ett senare byte av färg på samma sida inte flyttar
    // något. Tidsstämpeln står kvar: komMedHistoriken läser den.
    w.__fpKlick = { p: "", t: w.__fpKlick!.t };
    // Reservkopian för en hel sidladdning behövs inte heller (LANDA_SKRIPT).
    try { sessionStorage.removeItem(KLICK_NYCKEL); } catch { /* ingen lagring */ }
    if (location.hash || !matchMedia("(max-width: 760px)").matches) return;
    // Mikrouppgiften körs när hela renderingen är klar men före nästa bild.
    // Nexts egen scroll till sidans topp görs i samma rendering, efter den här
    // effekten, och hade annars ätit upp vår.
    //
    // ☠️ SIDHUVUDETS HÖJD, INTE VAR DET STÅR (2026-12-06). Mitt i sidbytet står
    // sidhuvudet där förra sidans läge lämnade det, ofta delvis undanglidet
    // (components/huvud-gom.tsx), men det ställs helt framme så fort den nya
    // sidan landat. Mättes nederkanten räknades bilden in under ett sidhuvud
    // som inte stod där än: efter "Nästa" började bilden 109 px ner, under ett
    // sidhuvud som slutade på 133 (Leonard: "inte lika centrerat på första
    // bilden"). Med höjden står bilden alltid LUFT px under sidhuvudet.
    // Galleriets läge i sidan påverkas inte av glidet: omslaget kring
    // sidhuvudet tar alltid lika mycket plats.
    queueMicrotask(() => {
      const g = document.querySelector<HTMLElement>(".pdp > .gallery");
      if (!g) return;
      const huvud = document.querySelector("header")?.getBoundingClientRect().height ?? 0;
      rullaDirekt(scrollY + g.getBoundingClientRect().top - huvud - LUFT);
    });
  }, []);
}
