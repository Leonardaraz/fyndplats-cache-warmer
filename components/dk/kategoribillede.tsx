"use client";
// Kategoriens billede: i menuen og foran navnet, hvor kategorier ellers er listet op
// (alle kategorier, find efter behov, søgningen og siden, der ikke findes).
//
// Billederne hentes én gang pr. sidevisning (/api/menu), når menuen skal åbnes, og
// senest 1,2 s efter at siden er klar. De ligger altså ikke i sidens HTML. Rammen har
// fast størrelse, så intet flytter sig. Har kategorien intet billede, vises `reserve`,
// eller slet ingen ramme. lib/dk/kategoribillede.test.ts fælder en ny liste uden billeder.

import Image from "next/image";
import { useSyncExternalStore, type ReactNode } from "react";
import { bildAdress } from "../../lib/dk/billede";
import { iHold } from "../../lib/dk/i-hold";

type Billeder = Record<string, string>;
let loefte: Promise<void> | null = null;
let svar: Billeder | null = null;
const lyttere = new Set<() => void>();

export function hentKategoribilleder(): Promise<void> {
  loefte ??= fetch("/api/menu")
    .then((r) => (r.ok ? (r.json() as Promise<Billeder>) : Promise.reject(new Error(String(r.status)))))
    .then((b) => {
      svar = b;
      iHold(lyttere, 20, (f) => f());
    })
    // Et nyt forsøg, næste gang nogen åbner menuen.
    .catch(() => {
      loefte = null;
    });
  return loefte;
}

/** Henter, når siden er færdig og browseren har ro. Sidens største billede er da fremme. */
export function forvarmKategoribilleder(): () => void {
  if (svar || loefte) return () => undefined;
  let ur: number | undefined;
  const ro = "requestIdleCallback" in window;
  const start = () => {
    ur = ro ? window.requestIdleCallback(() => void hentKategoribilleder(), { timeout: 1200 }) : window.setTimeout(() => void hentKategoribilleder(), 600);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
  return () => {
    window.removeEventListener("load", start);
    if (ur === undefined) return;
    if (ro) window.cancelIdleCallback(ur);
    else window.clearTimeout(ur);
  };
}

const lyt = (f: () => void) => {
  lyttere.add(f);
  return () => void lyttere.delete(f);
};

/** Kategoriens adresse → billedets fil. null, til svaret er kommet. */
export const useKategoribilleder = (): Billeder | null => useSyncExternalStore(lyt, () => svar, () => null);

export function Kategoribillede({ id, klasse = "chip-bild", px = 32, reserve }: { id: string; klasse?: string; px?: number; reserve?: ReactNode }) {
  const billeder = useKategoribilleder();
  const billede = billeder?.[id];
  if (!billede && (billeder || reserve)) return <>{reserve}</>;
  return (
    <span className={klasse} aria-hidden="true">
      {billede && <Image src={bildAdress({ id: billede })} alt="" width={px} height={px} sizes={`${px}px`} data-ok="" />}
    </span>
  );
}
