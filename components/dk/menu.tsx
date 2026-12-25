"use client";
// Menyn på datorn och på mobilen. Samma träd i båda: avdelningarna och deras
// kategorier. Bilderna hämtas först när menyn ska öppnas (/api/menu), så att de
// inte ligger i varje sida.

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { bildAdress } from "../../lib/dk/billede";
import type { Menyavdelning } from "../../lib/dk/menu";
import { lasSidan } from "../../lib/las-sidan";
import { usePanelFokus } from "../use-panel-fokus";
import { Soegefelt } from "./soegefelt";

type Bilder = Record<string, string>;
let hamtning: Promise<Bilder> | null = null;
const hamtaBilder = () =>
  (hamtning ??= fetch("/api/menu")
    .then((r) => (r.ok ? (r.json() as Promise<Bilder>) : Promise.reject(new Error(String(r.status)))))
    .catch(() => {
      hamtning = null;
      return {};
    }));

function useBilder(): [Bilder, () => void] {
  const [bilder, setBilder] = useState<Bilder>({});
  return [bilder, useCallback(() => void hamtaBilder().then(setBilder), [])];
}

function Menubillede({ id, klasse = "mn-bild", px = 56 }: { id?: string; klasse?: string; px?: number }) {
  return (
    <span className={klasse} aria-hidden="true">
      {id && <Image src={bildAdress({ id })} alt="" width={px} height={px} sizes={`${px}px`} data-ok="" />}
    </span>
  );
}

const Pil = ({ tilbage = false }: { tilbage?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d={tilbage ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Kryds = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export function Hovedmenu({ traad }: { traad: Menyavdelning[] }) {
  const [aktiv, setAktiv] = useState<number | null>(null);
  const [bilder, hent] = useBilder();
  const ur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bliv = () => {
    if (ur.current) clearTimeout(ur.current);
    ur.current = null;
  };
  const lukSnart = () => {
    bliv();
    ur.current = setTimeout(() => setAktiv(null), 140);
  };
  const luk = () => {
    bliv();
    setAktiv(null);
  };
  const aabn = (i: number) => {
    bliv();
    hent();
    setAktiv(i);
  };
  return (
    <nav className="meganav" aria-label="Kategorier" onMouseLeave={lukSnart} onPointerEnter={hent} onKeyDown={(e) => e.key === "Escape" && luk()}>
      {traad.map((a, i) => (
        <Link
          key={a.adresse}
          prefetch={false}
          className={`meganav-link${aktiv === i ? " active" : ""}`}
          href={`/kategori/${a.adresse}`}
          aria-expanded={aktiv === i}
          onMouseEnter={() => aabn(i)}
          onFocus={() => aabn(i)}
          onClick={luk}
        >
          {a.navn}
        </Link>
      ))}
      {traad.map((a, i) => (
        <div key={a.adresse} className="meganav-panel" role="region" aria-label={a.navn} hidden={aktiv !== i} onMouseEnter={bliv} onMouseLeave={lukSnart}>
          <div className="container meganav-panel-inner">
            <Link className="meganav-feature" prefetch={false} href={`/kategori/${a.adresse}`} onClick={luk}>
              <Menubillede id={aktiv === i ? bilder[a.adresse] : undefined} klasse="meganav-feature-bild meganav-feature-produkt" px={232} />
              <span className="meganav-feature-namn">{a.navn}</span>
              <span className="meganav-feature-cta">
                Se alle varer <span aria-hidden="true">→</span>
              </span>
            </Link>
            <div className="meganav-grid">
              <div className="meganav-grupp utan-rubrik">
                {a.kategorier.map((k) => (
                  <Link key={k.adresse} className="meganav-sub" prefetch={false} href={`/kategori/${k.adresse}`} onClick={luk}>
                    <Menubillede id={aktiv === i ? bilder[k.adresse] : undefined} />
                    <span className="meganav-sub-name">{k.navn}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}
    </nav>
  );
}

const INFO = [
  { href: "/kategorier", navn: "Alle kategorier" },
  { href: "/kundeservice", navn: "Kundeservice" },
  { href: "/levering", navn: "Levering" },
  { href: "/returnering", navn: "Fortrydelse og returnering" },
  { href: "/om-os", navn: "Om os" },
];
const GLID_MS = 320;
const ingenting = () => () => undefined;

export function Mobilmenu({ traad }: { traad: Menyavdelning[] }) {
  const [aaben, setAaben] = useState(false);
  const [valgt, setValgt] = useState<string | null>(null);
  // Avdelningen står kvar medan panelen glider tillbaka.
  const [vist, setVist] = useState<string | null>(null);
  const [bilder, hent] = useBilder();
  const panel = useRef<HTMLDivElement>(null);
  const luk = () => setAaben(false);
  const tilbage = () => setValgt(null);
  usePanelFokus(aaben, panel, () => (valgt ? tilbage() : luk()));
  useEffect(() => (aaben ? lasSidan() : undefined), [aaben]);
  useEffect(() => {
    if (aaben && valgt) return;
    const t = setTimeout(() => {
      setVist(null);
      if (!aaben) setValgt(null);
    }, GLID_MS);
    return () => clearTimeout(t);
  }, [aaben, valgt]);
  const afdeling = traad.find((a) => a.adresse === vist);
  // Panelen läggs sist i <body>: sidhuvudets oskärpa (backdrop-filter) hade annars
  // gjort sidhuvudet till panelens ram.
  const iBrowseren = useSyncExternalStore(ingenting, () => true, () => false);
  const panelen = (
    <>
      <div className={`mobileov${aaben ? " show" : ""}`} onClick={luk} />
      <div ref={panel} className={`mobilemenu${aaben ? " open" : ""}`} role="dialog" aria-modal="true" aria-label="Menu" inert={!aaben}>
        <div className="mm-spar" data-steg={valgt ? "2" : "1"}>
          <div className="mm-steg" inert={valgt !== null}>
            <div className="mm-head">
              <strong>Menu</strong>
              <button type="button" className="mm-ikonknapp" onClick={luk} aria-label="Luk menuen">
                <Kryds />
              </button>
            </div>
            <Soegefelt vedValg={luk} />
            <div className="mm-scroll">
              <nav className="mm-cats" aria-label="Kategorier">
                <p className="mm-cats-head">Kategorier</p>
                {traad.map((a) => (
                  <button
                    key={a.adresse}
                    type="button"
                    className="mm-avd"
                    aria-label={`${a.navn}: vis kategorier`}
                    onClick={() => {
                      setVist(a.adresse);
                      setValgt(a.adresse);
                    }}
                  >
                    <Menubillede id={bilder[a.adresse]} klasse="mn-bild mn-bild-stor" />
                    <span className="mm-avd-namn">{a.navn}</span>
                    <span className="mm-avd-pil">
                      <Pil />
                    </span>
                  </button>
                ))}
              </nav>
              <nav className="mm-links" aria-label="Information">
                {INFO.map((l) => (
                  <Link key={l.href} prefetch={false} href={l.href} onClick={luk}>
                    {l.navn}
                  </Link>
                ))}
              </nav>
            </div>
          </div>
          <div className="mm-steg mm-steg-2" inert={valgt === null}>
            {afdeling && (
              <>
                <div className="mm-head mm-head-2">
                  <button type="button" className="mm-ikonknapp" onClick={tilbage} aria-label="Tilbage til alle kategorier">
                    <Pil tilbage />
                  </button>
                  <strong className="mm-head-titel">{afdeling.navn}</strong>
                  <button type="button" className="mm-ikonknapp" onClick={luk} aria-label="Luk menuen">
                    <Kryds />
                  </button>
                </div>
                <div className="mm-scroll">
                  <Link className="mm-alla mm-alla-utan-foto" prefetch={false} href={`/kategori/${afdeling.adresse}`} onClick={luk}>
                    <Menubillede id={bilder[afdeling.adresse]} klasse="mn-bild mn-bild-stor" />
                    <span className="mm-alla-text">
                      <span className="mm-alla-titel">Se alt i {afdeling.navn}</span>
                    </span>
                    <span className="mm-avd-pil">
                      <Pil />
                    </span>
                  </Link>
                  <div className="mm-grupp">
                    {afdeling.kategorier.map((k) => (
                      <Link key={k.adresse} className="mm-sub" prefetch={false} href={`/kategori/${k.adresse}`} onClick={luk}>
                        <Menubillede id={bilder[k.adresse]} />
                        <span className="mm-sub-namn">{k.navn}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
  return (
    <>
      <button
        type="button"
        className="hamburger"
        aria-label="Åbn menuen"
        aria-expanded={aaben}
        onPointerEnter={hent}
        onClick={() => {
          hent();
          setAaben(true);
        }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      {iBrowseren && createPortal(panelen, document.body)}
    </>
  );
}
