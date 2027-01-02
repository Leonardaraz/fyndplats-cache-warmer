"use client";
// Ses sidens egen købsknap? Hvis ikke, viser telefonen købsraden nederst. Samme regel som i den
// svenske butik (components/productview.tsx): telefonens sidehoved kan dække knappen, og når det
// er gledet væk (data-huvud-borta på <html>), dækker det intet. Derfor to målinger.
import { useEffect, useState, type RefObject } from "react";

const DEL = 0.6;

export function useKnapSes(knap: RefObject<HTMLElement | null>): boolean {
  const [ses, setSes] = useState(false);
  useEffect(() => {
    const e = knap.current;
    if (!e || typeof IntersectionObserver !== "function") return;
    const rod = document.documentElement;
    const hoved = Math.round(document.querySelector("header.sidhuvud")?.getBoundingClientRect().height ?? 0);
    let under = false;
    let hele = false;
    const vaelg = () => setSes(rod.hasAttribute("data-huvud-borta") ? hele : under);
    const maalUnder = new IntersectionObserver(([m]) => { under = m.intersectionRatio >= DEL; vaelg(); }, { threshold: DEL, rootMargin: `-${hoved}px 0px 0px 0px` });
    const maalHele = new IntersectionObserver(([m]) => { hele = m.intersectionRatio >= DEL; vaelg(); }, { threshold: DEL });
    maalUnder.observe(e);
    maalHele.observe(e);
    const sidehoved = new MutationObserver(vaelg);
    sidehoved.observe(rod, { attributes: true, attributeFilter: ["data-huvud-borta"] });
    return () => {
      maalUnder.disconnect();
      maalHele.disconnect();
      sidehoved.disconnect();
    };
  }, [knap]);
  return ses;
}
