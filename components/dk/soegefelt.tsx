"use client";
// Sökrutan. Samma utseende och samma rörelser som i den svenska butiken
// (components/searchbox.tsx och reglerna i app/globals.css):
//   • bred: datorns ruta i sidhuvudet. En panel lika bred som raden, med sökförslag och
//     kategorier till vänster och varorna i fyra kolumner till höger.
//   • mobil: sökningen tar över skärmen, med varorna i ett rutnät.
//   • menu: rutan i mobilmenyn, en vanlig lista.
// Utan skript är det ett vanligt formulär till /soeg.

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, useTransition, type KeyboardEvent, type ReactNode, type TouchEvent } from "react";
import { gorBakomInert } from "../../lib/bakom-inert";
import { bildAdress } from "../../lib/dk/billede";
import { kr } from "../../lib/dk/pris";
import type { Forslag, Vareforslag } from "../../lib/dk/soegesvar";
import { kategoriSlug } from "../../lib/kategori-slug";
import { lasSidan } from "../../lib/las-sidan";
import { arPil, nastaIRutnat } from "../../lib/sok-tangenter";
import { Kategoribillede } from "./kategoribillede";
import { spoerg, varmSoegning } from "./soegning";

type Slags = "bred" | "mobil" | "menu";
const ANTAL: Record<Slags, number> = { bred: 8, mobil: 12, menu: 6 };
const KOLONNER = 4;
/** Så många av mobilens bilder hämtas direkt. Resten när de närmar sig. */
const BILLEDER_STRAKS = 6;
// Som i den svenska rutan: 128 px på en skarp telefon ger 384-filen, som väger hälften av 640.
const SIZES: Record<Slags, string> = {
  bred: "(min-width:1180px) 192px, calc( 25vw - 103px)",
  mobil: "(-webkit-min-device-pixel-ratio:2.5) 128px, (min-resolution:2.5dppx) 128px, (max-width:599px) calc( 50vw - 21px), (max-width:799px) calc( 33vw - 18px), calc( 25vw - 16px)",
  menu: "46px",
};

const SMAL = "(max-width: 900px)";
const lytSmal = (f: () => void) => {
  const m = window.matchMedia(SMAL);
  m.addEventListener("change", f);
  return () => m.removeEventListener("change", f);
};

const ingenting = () => () => undefined;
const sokordet = () => (window.location.pathname === "/soeg" ? (new URLSearchParams(window.location.search).get("q") ?? "") : "");

const Lup = ({ px = 13 }: { px?: number }) => (
  <svg width={px} height={px} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4-4" />
  </svg>
);
const Ruder = ({ px = 16 }: { px?: number }) => (
  <svg width={px} height={px} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 3h5a1 1 0 011 1v5a1 1 0 01-1 1H4a1 1 0 01-1-1V4a1 1 0 011-1zM15 3h5a1 1 0 011 1v5a1 1 0 01-1 1h-5a1 1 0 01-1-1V4a1 1 0 011-1zM4 14h5a1 1 0 011 1v5a1 1 0 01-1 1H4a1 1 0 01-1-1v-5a1 1 0 011-1zM15 14h5a1 1 0 011 1v5a1 1 0 01-1 1h-5a1 1 0 01-1-1v-5a1 1 0 011-1z" />
  </svg>
);

/** Namnet med det sökta i fetstil. Delarna kommer färdiga från sökningen. */
const Navn = ({ v }: { v: Vareforslag }) => <>{v.dele ? v.dele.map((d, i) => (i % 2 === 1 ? <b key={i}>{d}</b> : d)) : v.navn}</>;
const pris = (v: Vareforslag) => `${v.fran ? "Fra " : ""}${kr(v.pris)}`;

/** Ett sökförslag: det kunden inte har skrivit än står i fetstil. */
function Tillaeg({ ord, skrevet }: { ord: string; skrevet: string }) {
  const sidste = skrevet.trim().toLowerCase().split(/\s+/).pop() ?? "";
  const fra = ord.lastIndexOf(" ") + 1;
  const i = sidste ? ord.toLowerCase().indexOf(sidste, fra) : -1;
  if (i < 0) return <>{ord}</>;
  return (
    <>
      {ord.slice(0, fra)}
      {i > fra && <b>{ord.slice(fra, i)}</b>}
      {ord.slice(i, i + sidste.length)}
      <b>{ord.slice(i + sidste.length)}</b>
    </>
  );
}

const soegeside = (q: string) => `/soeg?q=${encodeURIComponent(q)}`;

export function Soegefelt({ slags = "menu", vedValg }: { slags?: Slags; vedValg?: () => void }) {
  // null: kunden har inte skrivit något än. På söksidan står då det sökta i fältet.
  const [skrevet, setTekst] = useState<string | null>(null);
  const iAdressen = useSyncExternalStore(ingenting, sokordet, () => "");
  const tekst = skrevet ?? iAdressen;
  const [svar, setSvar] = useState<Forslag | null>(null);
  const [fejl, setFejl] = useState(false);
  const [aaben, setAaben] = useState(false);
  const [valgt, setValgt] = useState(-1);
  const [maal, setMaal] = useState<string | null>(null);
  const [paaVej, begynd] = useTransition();
  const boks = useRef<HTMLDivElement>(null);
  const felt = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const medPil = useRef(false);
  const router = useRouter();
  const id = useId();
  const smal = useSyncExternalStore(lytSmal, () => window.matchMedia(SMAL).matches, () => false);
  const q = tekst.trimStart();
  const spurgt = q.trim().length >= 2 ? q : "";
  const lag = slags === "mobil" && aaben && smal;
  const max = ANTAL[slags];

  useEffect(() => {
    if (!aaben) return;
    return spoerg(spurgt, max, (f) => {
      if (f) setSvar(f);
      setFejl(!f);
    });
  }, [aaben, spurgt, max]);

  const luk = () => {
    setAaben(false);
    setValgt(-1);
  };
  // Panelen står kvar med det tryckta kortet nedtryckt tills den nya sidan är framme.
  const varPaaVej = useRef(false);
  useEffect(() => {
    if (varPaaVej.current && !paaVej) {
      setMaal(null);
      setAaben(false);
      setValgt(-1);
      felt.current?.blur();
      vedValg?.();
    }
    varPaaVej.current = paaVej;
  }, [paaVej, vedValg]);

  useEffect(() => {
    if (!aaben) return;
    const ude = (e: PointerEvent) => !boks.current?.contains(e.target as Node) && setAaben(false);
    document.addEventListener("pointerdown", ude);
    return () => document.removeEventListener("pointerdown", ude);
  }, [aaben]);

  // Mobilen: remsan och loggans rad göms och sidan under låses, före mätningen nedan.
  useLayoutEffect(() => {
    if (!lag) return;
    const rod = document.documentElement;
    rod.setAttribute("data-sok-lage", "");
    const slip = lasSidan();
    const hoved = boks.current?.closest("header");
    const tilbage = hoved ? gorBakomInert(hoved, document.body) : null;
    return () => {
      rod.removeAttribute("data-sok-lage");
      slip();
      tilbage?.();
    };
  }, [lag]);
  // Datorn: sidan under skuggas.
  useLayoutEffect(() => {
    if (slags !== "bred" || !aaben) return;
    document.documentElement.setAttribute("data-sok-dator", "");
    return () => document.documentElement.removeAttribute("data-sok-dator");
  }, [slags, aaben]);

  // Var panelen står och hur stor den är (--sok-… i app/globals.css).
  useLayoutEffect(() => {
    const b = boks.current;
    if (!b || !aaben) return;
    const vv = window.visualViewport;
    const saet = () => {
      const r = b.getBoundingClientRect();
      if (lag) {
        b.style.setProperty("--sok-topp", `${Math.max(0, Math.round(r.bottom + 12))}px`);
        b.style.setProperty("--sok-kant", `${Math.max(0, Math.round(r.left))}px`);
        return;
      }
      if (vv) b.style.setProperty("--sok-max", `${Math.max(160, Math.round(vv.height + vv.offsetTop - r.bottom - 16))}px`);
      const raekke = slags === "bred" ? b.closest(".hrow") : null;
      if (!raekke) return;
      const h = raekke.getBoundingClientRect();
      const stil = getComputedStyle(raekke);
      b.style.setProperty("--sok-vanster", `${Math.round(r.left - h.left - parseFloat(stil.paddingLeft))}px`);
      b.style.setProperty("--sok-bredd", `${Math.round(h.width - parseFloat(stil.paddingLeft) - parseFloat(stil.paddingRight))}px`);
    };
    if (lag) b.style.setProperty("--sok-vh", `${window.innerHeight}px`);
    saet();
    vv?.addEventListener("resize", saet);
    window.addEventListener("scroll", saet, { passive: true });
    window.addEventListener("resize", saet);
    return () => {
      vv?.removeEventListener("resize", saet);
      window.removeEventListener("scroll", saet);
      window.removeEventListener("resize", saet);
    };
  }, [aaben, lag, slags]);

  useEffect(() => {
    if (valgt >= 0 && medPil.current) document.getElementById(`${id}-${valgt}`)?.scrollIntoView({ block: "nearest" });
    medPil.current = false;
  }, [valgt, id]);

  const gaaTil = (href: string) => {
    setMaal(href);
    begynd(() => router.push(href));
  };
  const soeg = (ord?: string) => {
    const t = (ord ?? tekst).trim();
    if (!t) return;
    setTekst(t);
    gaaTil(soegeside(t));
  };
  const hentSiden = (href: string) => router.prefetch(href);

  const kategorier = svar?.kategorier ?? [];
  const varer = svar?.varer ?? [];
  // I mobilmenyns lista står kategorierna som rader före varorna.
  const iListe = slags === "menu" ? kategorier.length : 0;
  const raekker = [...(slags === "menu" ? kategorier.map((k) => k.href) : []), ...varer.map((v) => v.href)];
  const populaer = svar?.populaer === true;
  const henter = !svar && !fejl;

  const vedTast = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      luk();
      return;
    }
    if (!arPil(e.key) || !aaben) return;
    const n = nastaIRutnat(valgt, e.key, raekker.length, slags === "bred" ? KOLONNER : 1);
    if (n === null || (slags !== "bred" && (e.key === "ArrowLeft" || e.key === "ArrowRight"))) return;
    e.preventDefault();
    medPil.current = true;
    setValgt(n);
  };
  // Ett drag i listan fäller tangentbordet: då syns sex varor i stället för två.
  const vedDrag = (e: TouchEvent) => {
    const fra = drag.current, t = e.touches[0];
    if (!fra || !t || document.activeElement !== felt.current) return;
    const dy = Math.abs(t.clientY - fra.y);
    if (dy > 12 && dy > Math.abs(t.clientX - fra.x)) felt.current?.blur();
  };

  const link = (href: string) => ({
    href,
    onTouchStart: () => hentSiden(href),
    onClick: (e: { preventDefault(): void; metaKey?: boolean; ctrlKey?: boolean }) => {
      if (e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      gaaTil(href);
    },
  });
  const paa = (href: string) => (paaVej && maal === href ? " pavag" : "");

  const kortet = (v: Vareforslag, i: number): ReactNode => (
    <a
      key={v.href}
      id={`${id}-${i}`}
      role="option"
      aria-selected={i === valgt}
      className={`sugg-kort${i === valgt ? " active" : ""}${paa(v.href)}`}
      {...link(v.href)}
      onPointerEnter={(e) => e.pointerType === "mouse" && hentSiden(v.href)}
      onMouseEnter={slags === "bred" ? () => setValgt(i) : undefined}
    >
      <span className="sugg-kort-bild">{v.bild && <Image src={bildAdress({ id: v.bild })} alt="" fill sizes={SIZES[slags]} loading={slags === "bred" || i < BILLEDER_STRAKS ? "eager" : "lazy"} />}</span>
      <span className="sugg-kort-namn">
        <Navn v={v} />
      </span>
      <span className="sugg-kort-pris">{pris(v)}</span>
      {!v.iLager && <span className="sugg-kort-slut">Udsolgt</span>}
    </a>
  );
  const raekken = (v: Vareforslag, i: number): ReactNode => (
    <a key={v.href} id={`${id}-${i}`} role="option" aria-selected={i === valgt} className={`sugg-item${i === valgt ? " active" : ""}${paa(v.href)}`} {...link(v.href)} onPointerEnter={() => setValgt(i)}>
      <span className="sugg-img">{v.bild && <Image src={bildAdress({ id: v.bild })} alt="" width={46} height={46} sizes={SIZES.menu} />}</span>
      <span className="sugg-name">
        <Navn v={v} />
        {!v.iLager && <span className="sugg-oos">Udsolgt</span>}
      </span>
      <span className="sugg-price">{pris(v)}</span>
    </a>
  );

  const alle = svar && !populaer && svar.antal > varer.length ? svar.antal.toLocaleString("da-DK") : null;
  const rubrik = varer.length > 0 && (
    <div className="sugg-rubrik">
      <span className="sugg-rubrik-text">{populaer ? "Populære varer" : "Varer"}</span>
      {alle && (
        <button type="button" className="sugg-alla-lank" onClick={() => soeg()}>
          Vis alle {alle} →
        </button>
      )}
    </div>
  );
  const besked = svar?.besked && spurgt && (
    <div className="sugg-fortsatt" role="status">
      {svar.besked}
    </div>
  );
  const fod = fejl ? (
    <>
      <div className="sugg-empty">Forslagene kunne ikke hentes lige nu.</div>
      {spurgt && (
        <button type="button" className="sugg-all" onClick={() => soeg()}>
          Søg efter ”{q.trim()}” i hele butikken →
        </button>
      )}
    </>
  ) : henter ? (
    <div className="sugg-empty">Søger …</div>
  ) : varer.length > 0 ? (
    !populaer && (
      <button type="button" className="sugg-all" onClick={() => soeg()}>
        Vis alle {alle ? `${alle} ` : ""}resultater for ”{q.trim()}” →
      </button>
    )
  ) : (
    <div className="sugg-empty">
      {!svar?.besked && <>Ingen varer matcher ”{q.trim()}”.</>}
      <span className="sugg-tips">{svar?.besked ? "Søg uden prisen for at se dem alle." : "Prøv et kortere ord eller varens type, for eksempel ”lænestol”."}</span>
      <span className="sugg-vagar">
        <a {...link("/kategorier")}>Se alle kategorier</a>
        <a {...link("/kundeservice")}>Spørg os om varen</a>
      </span>
    </div>
  );
  const oplaest = !svar || fejl || populaer || !spurgt ? "" : svar.antal === 0 ? "Ingen resultater" : `${svar.antal} ${svar.antal === 1 ? "resultat" : "resultater"}`;
  const skelet = henter && (
    <div className="sugg-skelett" aria-hidden="true">
      {Array.from({ length: slags === "bred" ? 8 : 4 }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
  const ordene = svar?.ord ?? [];
  const chips = (ordene.length > 0 || kategorier.length > 0) && slags !== "bred" && (
    <div className="sugg-chiprad" role="group" aria-label={populaer ? "Søg for eksempel" : "Søgeforslag"}>
      {ordene.map((o) => (
        <button type="button" key={o} className="sugg-chip sugg-chip-sok" onClick={() => soeg(o)}>
          <Lup />
          <span>{populaer ? o : <Tillaeg ord={o} skrevet={q} />}</span>
        </button>
      ))}
      {slags === "mobil" &&
        kategorier.map((k) => (
          <a key={k.href} className={`sugg-chip sugg-chip-kat${paa(k.href)}`} {...link(k.href)}>
            <Kategoribillede id={kategoriSlug(k.href) ?? ""} reserve={<Ruder px={14} />} />
            {k.navn}
          </a>
        ))}
    </div>
  );

  return (
    <div className="searchwrap" ref={boks} onBlur={(e) => !lag && e.relatedTarget && !boks.current?.contains(e.relatedTarget as Node) && luk()}>
      <form
        className="search"
        action="/soeg"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (valgt >= 0 && raekker[valgt]) gaaTil(raekker[valgt]);
          else soeg();
        }}
      >
        <Lup px={17} />
        <input
          ref={felt}
          name="q"
          value={tekst}
          placeholder="Søg efter varer"
          aria-label="Søg efter varer"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={aaben}
          aria-controls={`${id}-liste`}
          aria-activedescendant={aaben && valgt >= 0 ? `${id}-${valgt}` : undefined}
          onPointerEnter={varmSoegning}
          onTouchStart={varmSoegning}
          onFocus={() => setAaben(true)}
          onChange={(e) => {
            setTekst(e.target.value);
            setValgt(-1);
            setAaben(true);
          }}
          onKeyDown={vedTast}
        />
        {tekst && (
          <button
            type="button"
            className="search-rensa"
            aria-label="Ryd søgefeltet"
            onClick={() => {
              setTekst("");
              setValgt(-1);
              felt.current?.focus();
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        )}
      </form>
      {lag && (
        <button
          type="button"
          className="search-stang"
          onClick={() => {
            luk();
            felt.current?.blur();
          }}
        >
          Luk
        </button>
      )}

      {aaben && slags === "bred" && (
        <div className="sugg sugg-bred" data-pavag={paaVej ? "" : undefined} aria-busy={paaVej || undefined}>
          <div className="sugg-bred-v">
            {ordene.length > 0 && (
              <div className="sugg-bred-grupp">
                <div className="sugg-head">{populaer ? "Søg for eksempel" : "Søgeforslag"}</div>
                {ordene.map((o) => (
                  <button type="button" key={o} className="sugg-bred-rad" onClick={() => soeg(o)}>
                    <Lup />
                    <span>{populaer ? o : <Tillaeg ord={o} skrevet={q} />}</span>
                  </button>
                ))}
              </div>
            )}
            {kategorier.length > 0 && (
              <div className="sugg-bred-grupp">
                <div className="sugg-head">Kategorier</div>
                {kategorier.map((k) => (
                  <a key={k.href} className={`sugg-bred-rad sugg-bred-kat${paa(k.href)}`} {...link(k.href)} onPointerEnter={() => hentSiden(k.href)}>
                    <Kategoribillede id={kategoriSlug(k.href) ?? ""} reserve={<Ruder />} />
                    <span>{k.navn}</span>
                    <span className="sugg-bred-pil" aria-hidden="true">
                      →
                    </span>
                  </a>
                ))}
              </div>
            )}
            {ordene.length === 0 && kategorier.length === 0 && (
              <div className="sugg-bred-grupp">
                <div className="sugg-head">Tip</div>
                <button type="button" className="sugg-bred-rad" onClick={() => soeg("sofa under 3000 kr")}>
                  <Lup />
                  <span>
                    Skriv en pris: <b>sofa under 3000 kr</b>
                  </span>
                </button>
                <a className="sugg-bred-rad sugg-bred-kat" {...link("/kategorier")}>
                  <Ruder />
                  <span>Se alle kategorier</span>
                  <span className="sugg-bred-pil" aria-hidden="true">
                    →
                  </span>
                </a>
              </div>
            )}
          </div>
          <div className="sugg-bred-h">
            {besked}
            {rubrik}
            <div role="listbox" id={`${id}-liste`} aria-label="Forslag" className="sugg-bred-rutnat">
              {varer.map(kortet)}
            </div>
            <div className="sr-only" role="status" aria-live="polite">
              {oplaest}
            </div>
            {skelet}
            {varer.length > 0 && (
              <div className="sugg-tangenter" aria-hidden="true">
                <span>
                  <kbd>←</kbd>
                  <kbd>↑</kbd>
                  <kbd>↓</kbd>
                  <kbd>→</kbd> bladr
                </span>
                <span>
                  <kbd>Enter</kbd> vælg
                </span>
                <span>
                  <kbd>Esc</kbd> luk
                </span>
              </div>
            )}
            {fod}
          </div>
        </div>
      )}

      {aaben && slags !== "bred" && (
        <div
          className="sugg"
          data-pavag={paaVej ? "" : undefined}
          aria-busy={paaVej || undefined}
          onTouchStart={(e) => {
            const t = e.touches[0];
            drag.current = t ? { x: t.clientX, y: t.clientY } : null;
          }}
          onTouchMove={vedDrag}
        >
          {populaer && ordene.length > 0 && <div className="sugg-head">Søg for eksempel</div>}
          {chips}
          {besked}
          {rubrik}
          <div role="listbox" id={`${id}-liste`} aria-label="Forslag">
            {slags === "menu" &&
              kategorier.map((k, i) => (
                <a key={k.href} id={`${id}-${i}`} role="option" aria-selected={i === valgt} className={`sugg-item sugg-kat${i === valgt ? " active" : ""}${paa(k.href)}`} {...link(k.href)}>
                  <Kategoribillede
                    id={kategoriSlug(k.href) ?? ""}
                    klasse="sugg-img sugg-kat-bild"
                    px={46}
                    reserve={
                      <span className="sugg-kat-ikon" aria-hidden="true">
                        <Ruder px={18} />
                      </span>
                    }
                  />
                  <span className="sugg-name">{k.navn}</span>
                  <span className="sugg-kat-pil" aria-hidden="true">
                    →
                  </span>
                </a>
              ))}
            {varer.map((v, i) => (slags === "mobil" ? kortet(v, i) : raekken(v, i + iListe)))}
          </div>
          <div className="sr-only" role="status" aria-live="polite">
            {oplaest}
          </div>
          {skelet}
          {fod}
        </div>
      )}
    </div>
  );
}
