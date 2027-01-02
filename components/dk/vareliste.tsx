"use client";
// Listan på kategorisidan och söksidan: filter, sortering och "Vis flere". Servern
// ritar de första korten. Är listan längre hämtas resten (`hent`) först när kunden
// filtrerar, sorterar eller vill se fler.

import { useCallback, useMemo, useRef, useState } from "react";
import { facetter, filtrer, INGEN, sorter, valgte, type Facetter, type Orden, type Valg } from "../../lib/dk/filter";
import type { Kort } from "../../lib/dk/katalog";
import { Kryss } from "../kryss";
import { useListelage } from "./brug-listelage";
import { Filterpanel } from "./filterpanel";
import { Varekort } from "./varekort";

const PER_SIDE = 48;
/** Hele lister, der er hentet i fanen: på vej tilbage står listen der før det første billede. */
const HENTET = new Map<string, Kort[]>();
const SORTERING: Record<Orden, string> = { anbefalet: "Anbefalet", billigst: "Laveste pris", dyrest: "Højeste pris" };
const varer = (n: number) => (n === 1 ? "vare" : "varer");

/** `total` och `grund` gäller hela listan, också när bara de första korten kom med sidan. */
export function Vareliste({ kort: foerste, total = foerste.length, grund, hent }: { kort: Kort[]; total?: number; grund?: Facetter; hent?: string }) {
  const [kort, setKort] = useState(foerste);
  const [orden, setOrden] = useState<Orden>("anbefalet");
  const [valg, setValg] = useState<Valg>(INGEN);
  const [antal, setAntal] = useState(PER_SIDE);
  const [aaben, setAaben] = useState(false);
  const [fejl, setFejl] = useState(false);
  const paaVej = useRef<Promise<void> | null>(null);
  const hele = kort.length >= total;
  const hentHele = useCallback(() => {
    if (hele || !hent) return Promise.resolve();
    paaVej.current ??= fetch(hent)
      .then((r) => (r.ok ? (r.json() as Promise<Kort[]>) : Promise.reject(new Error(String(r.status)))))
      .then((l) => {
        HENTET.set(hent, l);
        setKort(l);
        setFejl(false);
      })
      .catch(() => {
        paaVej.current = null;
        setFejl(true);
      });
    return paaVej.current;
  }, [hele, hent]);
  const luk = useCallback(() => setAaben(false), []);
  const lista = useMemo(() => sorter(filtrer(kort, valg), orden), [kort, valg, orden]);
  const f = useMemo(() => (grund && kort.length < total ? grund : facetter(kort, valg)), [grund, kort, total, valg]);
  const aktive = valgte(valg);
  const alle = aktive.length === 0 ? Math.max(total, kort.length) : lista.length;
  const saet = (v: Valg) => {
    void hentHele();
    setValg(v);
    setAntal(PER_SIDE);
  };
  const flere = antal < lista.length || (!hele && aktive.length === 0);
  const gemSted = useListelage(
    { antal, valg, orden },
    (n) => antal >= n && (hele || fejl || (aktive.length === 0 && orden === "anbefalet" && n <= kort.length)),
    (l) => {
      const gemt = hent && HENTET.get(hent);
      if (gemt) setKort(gemt);
      else if (l.antal > foerste.length || l.orden !== "anbefalet" || valgte(l.valg).length > 0) void hentHele();
      setValg(l.valg);
      setOrden(l.orden);
      setAntal(l.antal);
    },
  );
  return (
    <>
      <div className={`shopbar${aaben ? " open" : ""}${aktive.length ? " har-filter" : ""}`}>
        <button type="button" className="shopbar-toggle" aria-expanded={aaben} onPointerEnter={hentHele} onClick={() => { void hentHele(); setAaben(!aaben); }}>
          <svg className="shopbar-ikon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" />
            <circle cx="16" cy="6" r="2" />
            <circle cx="10" cy="12" r="2" />
            <circle cx="18" cy="18" r="2" />
          </svg>
          Filter {aktive.length > 0 && <span className="filter-count">{aktive.length}</span>}
        </button>
        <div className="shopcount-inline" aria-live="polite">
          <span className="shopcount-tal">{alle.toLocaleString("da-DK")}</span>
          <span className="shopcount-ord"> {varer(alle)}</span>
          {aktive.length > 0 && <span className="shopcount-of"> af {Math.max(total, kort.length).toLocaleString("da-DK")}</span>}
        </div>
        <label className="sortsel shopbar-sort">
          <span>Sortér</span>
          <select value={orden} onPointerDown={hentHele} onFocus={hentHele} onChange={(e) => { void hentHele(); setOrden(e.target.value as Orden); setAntal(PER_SIDE); }} aria-label="Sortér varer">
            {Object.entries(SORTERING).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <Filterpanel f={f} valg={valg} saet={saet} antal={alle} aaben={aaben} luk={luk} />
      </div>
      {aktive.length > 0 && (
        <div className="aktiva-filter" role="group" aria-label="Valgte filtre">
          {aktive.map((a) => (
            <button key={a.id} type="button" className="aktiv-chip" onClick={() => saet(a.uden)} aria-label={`Fjern ${a.tekst}`}>
              {a.farve && <span className="farg-prick" style={{ background: a.farve }} aria-hidden="true" />}
              {a.tekst}
              <Kryss storlek={12} />
            </button>
          ))}
          <button type="button" className="aktiv-rensa" onClick={() => saet(INGEN)}>
            Ryd alle
          </button>
        </div>
      )}
      {lista.length > 0 ? (
        <div className="prodgrid listgrid shoplista" onClickCapture={gemSted}>
          {lista.slice(0, antal).map((k, i) => (
            <Varekort key={k.id} k={k} forst={i < 2} />
          ))}
        </div>
      ) : (
        <p className="empty dk-tomt">
          Ingen varer passer til dine filtre.{" "}
          <button type="button" className="li-x" onClick={() => saet(INGEN)}>
            Ryd filtrene
          </button>
        </p>
      )}
      {flere && lista.length > 0 && (
        <div className="loadmore-wrap">
          <button type="button" className="loadmore" onPointerEnter={hentHele} onClick={() => { void hentHele(); setAntal(antal + PER_SIDE); }}>
            {fejl ? "Kunne ikke hente flere varer. Prøv igen" : "Vis flere varer"}
          </button>
        </div>
      )}
    </>
  );
}
