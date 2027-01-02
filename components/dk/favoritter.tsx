"use client";
// Hjertet på kort og produktside, knappen i sidehovedet og siden /favoritter.
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { laes, NOEGLE, skift } from "../../lib/dk/favoritter";
import type { Kort } from "../../lib/dk/katalog";
import { Varekort } from "./varekort";
import { Tomt } from "./tomt";

const TOM: string[] = [];
const lyttere = new Set<() => void>();
let raa: string | null = null;
let liste = TOM;
let kunHer: string | null = null;

const hent = (): string | null => {
  try {
    return localStorage.getItem(NOEGLE);
  } catch {
    return kunHer;
  }
};
const nu = (): string[] => {
  const r = hent();
  if (r !== raa) {
    raa = r;
    liste = laes(r);
  }
  return liste;
};
const abonner = (f: () => void) => {
  lyttere.add(f);
  window.addEventListener("storage", f);
  return () => {
    lyttere.delete(f);
    window.removeEventListener("storage", f);
  };
};
export const useFavoritter = (): string[] => useSyncExternalStore(abonner, nu, () => TOM);
function saet(id: string) {
  kunHer = JSON.stringify(skift(nu(), id));
  try {
    localStorage.setItem(NOEGLE, kunHer);
  } catch {
    // Privat vindue: listen gælder, til siden lukkes.
  }
  lyttere.forEach((f) => f());
}

const HJERTE = "M12 20.3l-1.4-1.3C5.6 14.5 3 12.1 3 8.9 3 6.4 5 4.5 7.4 4.5c1.6 0 3.2.8 4.6 2.5 1.4-1.7 3-2.5 4.6-2.5C19 4.5 21 6.4 21 8.9c0 3.2-2.6 5.6-7.6 10.1z";
const Ikon = ({ fyldt, bredde = 20 }: { fyldt: boolean; bredde?: number }) => (
  <svg viewBox="0 0 24 24" width={bredde} height={bredde} fill={fyldt ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={HJERTE} />
  </svg>
);

/** Samme hjerte som i den svenske butik (`.wl-heart` og `.fav-knapp` i globals.css). Det slår et slag, når det lige er tændt. */
export function Hjerte({ id, navn, stor = false }: { id: string; navn: string; stor?: boolean }) {
  const gemt = useFavoritter().includes(id);
  const [lige, setLige] = useState(false);
  return (
    <button
      type="button"
      className={`${stor ? "fav-knapp fav-knapp-text" : "wl-heart"}${gemt ? " on" : ""}`}
      data-nyss={lige ? "" : undefined}
      aria-pressed={gemt}
      aria-label={`Gem ${navn} som favorit`}
      onClick={() => {
        setLige(!gemt);
        saet(id);
      }}
      onAnimationEnd={() => setLige(false)}
    >
      <Ikon fyldt={gemt} bredde={stor ? 22 : 20} />
      {stor && <span className="fav-text" aria-hidden="true">Gem</span>}
    </button>
  );
}

export function FavoritKnap() {
  const antal = useFavoritter().length;
  return (
    <Link className="cartbtn dk-favoritknap" href="/favoritter" prefetch={false} aria-label={antal ? `Favoritter, ${antal} ${antal === 1 ? "vare" : "varer"}` : "Favoritter"}>
      <Ikon fyldt={false} />
      {antal > 0 && <span className="cartcount">{antal}</span>}
    </Link>
  );
}

export function Favoritliste() {
  const id = useFavoritter();
  const [kort, setKort] = useState<Kort[] | null>(null);
  const [fejl, setFejl] = useState(false);
  const noegle = id.join(",");
  useEffect(() => {
    if (!noegle) return;
    const stop = new AbortController();
    fetch(`/api/kort?id=${noegle}`, { signal: stop.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Kort[]>) : Promise.reject(new Error(String(r.status)))))
      .then((l) => {
        setKort(l);
        setFejl(false);
      })
      .catch(() => {
        if (!stop.signal.aborted) setFejl(true);
      });
    return () => stop.abort();
  }, [noegle]);
  if (id.length === 0)
    return (
      <Tomt ikon={<Ikon fyldt={false} />} titel="Du har ingen favoritter endnu">
        Tryk på hjertet ved en vare, så ligger den her.
      </Tomt>
    );
  if (fejl) return <p role="alert">Vi kunne ikke hente dine favoritter. Prøv igen om lidt.</p>;
  const vises = (kort ?? []).filter((k) => id.includes(k.id));
  return (
    <>
      <p className="dk-led" aria-live="polite">
        {kort ? `${vises.length} ${vises.length === 1 ? "vare" : "varer"}` : "Henter dine favoritter …"}
      </p>
      <div className="prodgrid listgrid">
        {vises.map((k) => (
          <Varekort key={k.id} k={k} />
        ))}
      </div>
    </>
  );
}
