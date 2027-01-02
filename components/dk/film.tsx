"use client";
// Produktfilmen i galleriet: en flise i billedrækken og en afspiller over hovedbilledet.
//
// Intet hentes, før kunden trykker. Adressen sættes, og play() kaldes i SAMME tryk: iPhone
// afspiller kun lyd, når play() kommer direkte fra kundens egen handling. Klasserne er de
// samme som i den svenske butiks galleri (globals.css).

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { bildAdress, bildIStorlek } from "../../lib/dk/billede";
import { laengdeOrd, type Film } from "../../lib/dk/film";
import { prefersDataSaving } from "../../lib/gallery-preload";
import { langdText, valjKalla } from "../../lib/produkt-video";
import { Kryss } from "../kryss";

export function useFilm(film: Film | undefined, navn: string) {
  const el = useRef<HTMLVideoElement>(null);
  const knap = useRef<HTMLButtonElement>(null);
  const [spiller, setSpiller] = useState(false);
  // En fil, der ikke kan afspilles, tager flisen væk. Hellere det end en sort kasse.
  const [virker, setVirker] = useState(true);
  useEffect(() => {
    if (spiller) el.current?.focus({ preventScroll: true });
    else el.current?.pause();
  }, [spiller]);

  const stop = () => setSpiller(false);
  if (!film || !virker) return { spiller: false, stop, flise: null, afspiller: null };

  const luk = (tastatur: boolean) => {
    stop();
    if (tastatur) knap.current?.focus({ preventScroll: true });
  };
  const start = () => {
    const v = el.current;
    if (!v) return;
    if (!v.getAttribute("src")) {
      const fil = valjKalla(film.filer.map((f) => ({ url: f.url, bredd: f.b, hojd: f.h })), v.clientWidth * (window.devicePixelRatio || 1), prefersDataSaving((navigator as Navigator & { connection?: Parameters<typeof prefersDataSaving>[0] }).connection));
      if (!fil) return;
      v.src = fil.url;
    }
    setSpiller(true);
    // Laget ses først efter næste visning, men play() skal ske nu, og Safari afspiller ikke
    // en film, den regner for usynlig.
    v.parentElement?.classList.add("is-on");
    v.parentElement?.removeAttribute("inert");
    void v.play().catch(() => undefined);
  };

  const flise = (
    <button key="film" ref={knap} type="button" className={`gtile gtile-video${spiller ? " active" : ""}`} aria-pressed={spiller} aria-label={`Afspil videoen om varen${film.sek ? ` (${laengdeOrd(film.sek)})` : ""}`} onClick={start}>
      {film.bild && <Image src={bildAdress({ id: film.bild })} alt="" fill sizes="(min-width: 900px) 174px, 30vw" loading="lazy" style={{ objectFit: "cover" }} />}
      <span className="gtile-play" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M8 5.2v13.6L19 12z" fill="currentColor" />
        </svg>
      </span>
      {film.sek > 0 && <span className="gtile-langd" aria-hidden="true" data-text={langdText(film.sek)} />}
    </button>
  );
  const afspiller = (
    <div
      className={`gvideo${spiller ? " is-on" : ""}`}
      inert={!spiller || undefined}
      onKeyDown={(e) => {
        // Escape i fuld skærm forlader kun den, ikke filmen.
        if (e.key === "Escape" && !document.fullscreenElement) luk(true);
      }}
    >
      <video
        key={film.id}
        ref={el}
        className={`gvideo-el${film.h > film.b ? " is-staende" : ""}`}
        style={{ aspectRatio: `${film.b} / ${film.h}` }}
        controls
        playsInline
        preload="none"
        poster={spiller && film.bild ? bildIStorlek({ id: film.bild }, 960) : undefined}
        aria-label={`Video: ${navn}`}
        onError={(e) => {
          const v = e.currentTarget;
          stop();
          // Et netudfald midt i filmen: slip filen, så næste tryk henter den igen.
          if (v.error?.code === 4 || !v.currentTime) setVirker(false);
          else {
            v.removeAttribute("src");
            v.load();
          }
        }}
      />
      <button type="button" className="gvideo-stang" onClick={(e) => luk(e.detail === 0)} aria-label="Luk videoen og vis billederne">
        <Kryss storlek={18} />
      </button>
    </div>
  );
  return { spiller, stop, flise, afspiller };
}
