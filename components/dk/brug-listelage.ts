"use client";
// Tilbage til listen: samme filter, samme sortering, lige så mange varer og samme sted på siden.
// Samme regler som i den svenske butik (components/shopbrowser.tsx og lib/sidminne.ts), hvor
// målingerne bag dem står.
import { useCallback, useLayoutEffect, useRef, type MouseEvent } from "react";
import { INGEN } from "../../lib/dk/filter";
import { gemValg, glemValg, laesValg, type Listevalg } from "../../lib/dk/listelage";
import { glomListlage, komMedHistoriken, laddadesOm, lasListlage, sparaListlage, type Fonster, type Listlage } from "../../lib/sidminne";
import { rullaDirekt } from "../use-landa-vid-bilder";

export interface Listelage extends Listevalg {
  /** Så mange varer viser listen. */
  antal: number;
}
const KORT = ".shoplista a.prod";
/** Så længe efter den sidste bevægelse står siden stille. */
const STILLE_MS = 250;
const sti = (): string => location.pathname + location.search;

/** `klar`: kortene står der. Giver lytteren til listen, som gemmer stedet ved tryk på et kort. */
export function useListelage(lage: Listelage, klar: (antal: number) => boolean, genskab: (l: Listelage) => void): (e: MouseEvent) => void {
  const venter = useRef<Listlage | null>(null);
  const plads = useRef<{ sti: string; y: number; href: string; top: number } | null>(null);
  const nu = useRef(lage);
  useLayoutEffect(() => {
    nu.current = lage;
  });

  useLayoutEffect(() => {
    try {
      const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
      const w = window as unknown as Fonster;
      // Kun med tilbage, frem eller en genindlæsning. Et nyt besøg begynder forfra.
      if (!komMedHistoriken(w, Date.now(), nav?.type, sti()) && !laddadesOm(w, nav?.type, sti())) {
        glomListlage(sessionStorage, sti());
        glemValg(sessionStorage, sti());
        return;
      }
      const l = lasListlage(sessionStorage, sti(), Date.now());
      if (!l) return;
      venter.current = l;
      genskab({ antal: l.shown, ...(laesValg(sessionStorage, sti()) ?? { valg: INGEN, orden: "anbefalet" }) });
    } catch {
      /* intet lager i browseren: listen begynder forfra */
    }
    // Kun når listen kommer frem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    const l = venter.current;
    if (!l || !klar(l.shown)) return;
    venter.current = null;
    const kort = l.href ? document.querySelector<HTMLElement>(`${KORT}[href="${CSS.escape(l.href)}"]`) : null;
    if (kort) rullaDirekt(scrollY + kort.getBoundingClientRect().top - l.top);
    else if (typeof l.y === "number") rullaDirekt(l.y);
  });

  const gem = useCallback((l: { sti: string; y: number; href: string; top: number }) => {
    try {
      sparaListlage(sessionStorage, l.sti, { shown: nu.current.antal, href: l.href, top: l.top, y: l.y, t: Date.now() });
      gemValg(sessionStorage, l.sti, { valg: nu.current.valg, orden: nu.current.orden });
    } catch {
      /* intet lager i browseren */
    }
  }, []);

  // ☠️ useLayoutEffect: oprydningen skal køre i samme åndedrag, som listen fjernes. Lidt senere
  // har Next rullet den nye side til toppen, og så var det dens plads, der blev gemt.
  useLayoutEffect(() => {
    let ur: number | undefined;
    const gemPlads = () => {
      // Mens et gemt sted venter på at blive sat, er sidens plads ikke kundens.
      if (plads.current && !venter.current) gem(plads.current);
    };
    const stille = () => {
      ur = undefined;
      const p = plads.current;
      if (p && Math.abs(scrollY - p.y) <= 1) {
        // Det øverste kort på skærmen er ankeret: efter en hel indlæsning kan rækkerne stå lidt
        // anderledes, og så rammer kortet rigtigt, hvor et tal ville ramme ved siden af.
        for (const k of document.querySelectorAll<HTMLElement>(KORT)) {
          const top = k.getBoundingClientRect().top;
          if (top < 0) continue;
          if (top < innerHeight) [p.href, p.top] = [k.getAttribute("href") ?? "", Math.round(top)];
          break;
        }
      }
      gemPlads();
    };
    const rullet = () => {
      plads.current = { sti: sti(), y: Math.max(0, Math.round(scrollY)), href: "", top: 0 };
      clearTimeout(ur);
      ur = window.setTimeout(stille, STILLE_MS);
    };
    addEventListener("scroll", rullet, { passive: true });
    addEventListener("pagehide", gemPlads);
    return () => {
      removeEventListener("scroll", rullet);
      removeEventListener("pagehide", gemPlads);
      clearTimeout(ur);
      gemPlads();
    };
  }, [gem]);

  return useCallback(
    (e: MouseEvent) => {
      const kort = (e.target as HTMLElement).closest?.("a.prod");
      if (!kort) return;
      gem({ sti: sti(), y: Math.max(0, Math.round(scrollY)), href: kort.getAttribute("href") ?? "", top: Math.round(kort.getBoundingClientRect().top) });
      // Kortets sted er det friskeste, til kunden ruller igen.
      plads.current = null;
    },
    [gem],
  );
}
