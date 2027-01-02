"use client";
// Varusidans övre del: bilderna, valen, priset och köpknappen. De hänger ihop, för
// bilderna och priset följer den valda varianten.

import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type TouchEvent } from "react";
import { bildAdress, bildtekst } from "../../lib/dk/billede";
import type { Film } from "../../lib/dk/film";
import { HOGST_PER_RAD, type Bild, type Val, type Variant } from "../../lib/dk/katalog";
import { snitTekst } from "../../lib/dk/omtaler";
import { kr } from "../../lib/dk/pris";
import { returKort } from "../../lib/dk/retur";
import { svepRetning, type Punkt } from "../../lib/dk/svep";
import { billederFor, findVariant, startVariant, vaerdiStatus } from "../../lib/dk/variant";
import { Stjerner } from "./stjerner";
import { Betalingsmaerker } from "./betalingsmaerker";
import { Hjerte } from "./favoritter";
import { useFilm } from "./film";
import { Foerpris } from "./foerpris";
import { GivBesked } from "./giv-besked";
import { Fundur } from "./fundur";
import { useKurv } from "./kurv";
import { RetligGaranti } from "./retlig-garanti";
import { Kryss } from "../kryss";
import { NamnText } from "../namn-text";
import { daTekst } from "../../lib/dk/tekst";

export interface Visningsvare {
  id: string;
  navn: string;
  val: Val[];
  varianter: Variant[];
  bilder: Bild[];
  film?: Film;
  /** Pris och lager per variant, i varianternas ordning. */
  priser: { pris: number | null; lager: number; foer?: number }[];
  /** Varen er dagens fund lige nu. */
  fund?: { til: number; naeste?: number };
}
interface Props {
  vare: Visningsvare;
  omt?: { antal: number; snit: number };
  noegle: string[];
  kop: boolean;
  oppnar: string;
  leveranstid: string;
  returdage: number;
  /** Vad en retur av en för stor vara kostar, eller null när den går med posten. */
  returfragt: string | null;
  /** Linket, der lægger varen på en ønskeliste hos GoWish. */
  oenske: string;
}

const HOVED = "(min-width: 1180px) 542px, (min-width: 900px) 46vw, 100vw";

function Galleri({ navn, bilder, film, synlige, start }: { navn: string; bilder: Bild[]; film?: Film; synlige: number[]; start: number }) {
  const [valgt, setValgt] = useState(start);
  const [forra, setForra] = useState(synlige);
  const { flise, afspiller, spiller, stop } = useFilm(film, navn);
  // Kunden bytte färg: visa den färgens första bild.
  if (forra !== synlige && forra.join() !== synlige.join()) {
    setForra(synlige);
    setValgt(synlige[0]);
    if (spiller) stop();
  }
  const zoom = useRef<HTMLDialogElement>(null);
  const plads = Math.max(0, synlige.indexOf(valgt));
  const aktuel = synlige[plads];
  const gaa = (d: number) => setValgt(synlige[(plads + d + synlige.length) % synlige.length]);
  // Et svep bladrer, på siden og i fuld størrelse. Er billedet zoomet ind, flytter fingeren billedet.
  const fra = useRef<Punkt | null>(null);
  const svept = useRef(false);
  const svep = {
    onTouchStart: (e: TouchEvent) => {
      svept.current = false;
      const zoomet = (window.visualViewport?.scale ?? 1) > 1.05;
      fra.current = e.touches.length === 1 && !zoomet ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    },
    onTouchEnd: (e: TouchEvent) => {
      const start = fra.current;
      fra.current = null;
      if (!start || synlige.length < 2) return;
      const retning = svepRetning(start, { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY });
      if (!retning) return;
      svept.current = true;
      gaa(retning);
    },
  };
  const b = bilder[aktuel];
  const alt = bildtekst(navn, plads, synlige.length, b.alt);
  return (
    <div className="gallery">
      <button type="button" className="gmain" inert={spiller || undefined} {...svep} onClick={() => !svept.current && zoom.current?.showModal()} aria-label="Vis billedet i fuld størrelse">
        <Image key={b.id} src={bildAdress(b)} alt={alt} width={b.b} height={b.h} sizes={HOVED} priority={plads === 0} />
        <span className="gmain-zoom" aria-hidden="true" />
        {synlige.length > 1 && <span className="gmain-rakn" data-text={`${plads + 1} / ${synlige.length}`} aria-hidden="true" />}
      </button>
      {afspiller}
      {(synlige.length > 1 || flise) && (
        <div className="gtiles">
          {synlige.map((i, n) => {
            const vist = i === aktuel && !spiller;
            return (
              <Fragment key={bilder[i].id}>
                <button
                  type="button"
                  className={`gtile${vist ? " active" : ""}`}
                  aria-label={`Vis billede ${n + 1} af ${synlige.length}`}
                  aria-pressed={vist}
                  onClick={() => {
                    stop();
                    setValgt(i);
                  }}
                >
                  <Image src={bildAdress(bilder[i])} alt="" fill sizes="(min-width: 900px) 174px, 30vw" loading="lazy" />
                </button>
                {/* Nummer to i rækken: på mobilen ses kun de første fliser. */}
                {n === 0 && flise}
              </Fragment>
            );
          })}
        </div>
      )}
      <dialog
        ref={zoom}
        className="dk-zoom"
        aria-label={`Billeder af ${navn}`}
        {...svep}
        onClick={(e) => e.target === e.currentTarget && !svept.current && zoom.current?.close()}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") gaa(1);
          if (e.key === "ArrowLeft") gaa(-1);
        }}
      >
        <button type="button" className="dk-dialog-luk" onClick={() => zoom.current?.close()} aria-label="Luk">
          <Kryss storlek={18} />
        </button>
        <Image src={bildAdress(b)} alt={alt} width={b.b} height={b.h} sizes="100vw" loading="lazy" />
        {synlige.length > 1 && (
          <>
            <button type="button" className="dk-zoom-pil forrige" onClick={() => gaa(-1)} aria-label="Forrige billede">
              ‹
            </button>
            <button type="button" className="dk-zoom-pil naeste" onClick={() => gaa(1)} aria-label="Næste billede">
              ›
            </button>
            <span className="dk-zoom-nr" aria-live="polite">
              {plads + 1} / {synlige.length}
            </span>
          </>
        )}
      </dialog>
    </div>
  );
}

const Ikon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export function Varevisning({ vare, omt, noegle, kop, oppnar, leveranstid, returdage, returfragt, oenske }: Props) {
  const lager = (id: string) => vare.priser[vare.varianter.findIndex((v) => v.id === id)]?.lager ?? 0;
  const [variant, setVariant] = useState(() => startVariant(vare.varianter, lager));
  const [antal, setAntal] = useState(1);
  const { laeg } = useKurv();
  const knap = useRef<HTMLDivElement>(null);
  const [knapSes, setKnapSes] = useState(true);

  // En länk från Google eller ett flöde kan peka ut varianten: ?variant=<id>.
  useEffect(() => {
    const onskad = new URLSearchParams(location.search).get("variant");
    const v = onskad && vare.varianter.find((x) => x.id === onskad);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- adressen finns bara i webbläsaren
    if (v) setVariant(v);
  }, [vare.varianter]);

  // Köpraden längst ner på mobilen visas när den vanliga knappen är utanför skärmen.
  useEffect(() => {
    if (!knap.current) return;
    const o = new IntersectionObserver(([e]) => setKnapSes(e.isIntersecting));
    o.observe(knap.current);
    return () => o.disconnect();
  }, []);

  // Er kunden logget ind, hentes medlemsprisen bagefter: siden er den samme for alle.
  const [medlem, setMedlem] = useState<{ priser: Record<string, number>; niveau?: string }>({ priser: {} });
  useEffect(() => {
    if (!document.cookie.includes("fp_medlem_inne=")) return;
    const stop = new AbortController();
    fetch(`/api/konto/pris?v=${vare.id}`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setMedlem)
      .catch(() => undefined);
    return () => stop.abort();
  }, [vare.id]);

  const nr = vare.varianter.findIndex((v) => v.id === variant.id);
  const minPris = medlem.priser[variant.id ?? ""];
  const { pris, lager: paaLager, foer } = vare.priser[nr] ?? { pris: null, lager: 0, foer: undefined };
  const hogst = Math.min(paaLager, HOGST_PER_RAD);
  const koebbar = kop && pris !== null && hogst > 0;
  const synlige = billederFor(vare.bilder.length, vare.val, variant.val);
  const flerePriser = new Set(vare.priser.map((p) => p.pris)).size > 1;
  const koeb = () => laeg(vare.id, variant.id, Math.min(antal, hogst));

  return (
    <div className="pdp">
      <Galleri navn={vare.navn} bilder={vare.bilder} film={vare.film} synlige={synlige} start={variant.bild !== undefined && synlige.includes(variant.bild) ? variant.bild : synlige[0]} />
      <div className="pinfo">
        <h1><NamnText text={vare.navn} /></h1>
        {omt && (
          <a className="dk-omt-link" href="#omtaler">
            <Stjerner snit={omt.snit} /> {snitTekst(omt.snit)} af 5 · {omt.antal.toLocaleString("da-DK")} {omt.antal === 1 ? "bedømmelse" : "bedømmelser"}
          </a>
        )}
        {pris !== null && (
          <p className="pdp-price">
            {kr(pris)} <small className="dk-moms">inkl. moms og levering</small>
          </p>
        )}
        {foer && <Foerpris foer={foer} />}
        {vare.fund && (
          <p className="dk-fund">
            <Link href="/dagens-fund" prefetch={false}>
              Dagens fund
            </Link>{" "}
            <Fundur {...vare.fund} />
          </p>
        )}
        {pris !== null && minPris !== undefined && (
          <p className="dk-medlemspris">
            Din medlemspris: <strong>{kr(minPris)}</strong> <span>Niveau {medlem.niveau}</span>
          </p>
        )}
        {noegle.length > 0 && (
          <ul className="pdp-nyckel">
            {noegle.map((p) => (
              <li key={p}>
                <Ikon d="M5 12.5l4.5 4.5L19 7.5" />
                {daTekst(p)}
              </li>
            ))}
          </ul>
        )}
        {vare.val.length > 0 && (
          <div className="pdp-variants">
            {vare.val.map((akse, i) => (
              <div className="pdp-axis" key={akse.namn} role="group" aria-label={akse.namn}>
                <div className="varhead">
                  <span className="varhead-key">{akse.namn}</span>
                  <strong className="varhead-val"><NamnText text={variant.val[i] ?? ""} /></strong>
                </div>
                <div className="varcards">
                  {akse.varden.map((v) => {
                    const status = vaerdiStatus(vare.varianter, variant.val, i, v.namn, lager);
                    const til = findVariant(vare.varianter, variant.val, i, v.namn);
                    const billede = v.bilder?.length ? vare.bilder[v.bilder[0]] : undefined;
                    const p = til ? vare.priser[vare.varianter.indexOf(til)]?.pris : null;
                    return (
                      <button
                        key={v.namn}
                        type="button"
                        className={`varcard${billede ? " has-media" : ""}${variant.val[i] === v.namn ? " active" : ""}${status === "ok" ? "" : " oos"}`}
                        aria-pressed={variant.val[i] === v.namn}
                        disabled={!til}
                        onClick={() => {
                          if (!til) return;
                          setVariant(til);
                          setAntal(1);
                        }}
                      >
                        {billede ? (
                          <span className="varcard-thumb">
                            <Image src={bildAdress(billede)} alt="" width={46} height={46} sizes="46px" />
                          </span>
                        ) : (
                          <span className="varcard-radio" aria-hidden="true" />
                        )}
                        <span className="varcard-main">
                          <span className="varcard-label"><NamnText text={v.namn} /></span>
                          {status === "udsolgt" && <span className="varcard-oos">Udsolgt</span>}
                        </span>
                        {flerePriser && p ? <span className="varcard-price">{kr(p)}</span> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="buybox pdp-actions" ref={knap}>
          {!kop ? (
            <p className="dk-aabner">Åbner {oppnar}</p>
          ) : koebbar ? (
            <>
              <div className="pdp-qty">
                <span className="pdp-qty-label" id="antal">
                  Antal
                </span>
                <div className="dk-antal" role="group" aria-labelledby="antal">
                  <button type="button" disabled={antal <= 1} onClick={() => setAntal(antal - 1)} aria-label="Én færre">
                    −
                  </button>
                  <span aria-live="polite">{Math.min(antal, hogst)}</span>
                  <button type="button" disabled={antal >= hogst} onClick={() => setAntal(antal + 1)} aria-label="Én mere">
                    +
                  </button>
                </div>
              </div>
              <button type="button" className="buy dk-buy" onClick={koeb}>
                Læg i kurv
              </button>
              <div className="delivery-callout">
                <svg className="delivery-callout-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 6.5h11v9H3zM14 9.5h3.6L21 13v2.5h-7z" />
                  <circle cx="7.5" cy="17.5" r="1.8" />
                  <circle cx="17" cy="17.5" r="1.8" />
                </svg>
                <span className="delivery-callout-text">
                  <span>
                    <span className="delivery-callout-stock">✓ På lager</span>
                    {paaLager <= 5 ? ` · kun ${paaLager} tilbage` : ""}
                  </span>
                  <strong>{daTekst(`Levering på ${leveranstid}`)}</strong>
                </span>
              </div>
            </>
          ) : (
            <>
              <button type="button" className="buy dk-buy" disabled>
                Udsolgt
              </button>
              <GivBesked v={vare.id} t={variant?.id ?? null} />
            </>
          )}
          <div className="dk-gem">
            <Hjerte id={vare.id} navn={vare.navn} stor />
            {kop && koebbar && (
              <a className="dk-oenske" href={oenske} target="_blank" rel="noopener noreferrer nofollow">
                <svg viewBox="0 0 26 16" width="26" height="16" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.6 6.26c-.6 0-1.2.06-1.75.28.16-.4.24-.83.23-1.25a3.27 3.27 0 0 0-3.23-3.28c-1.06 0-2.05.53-2.66 1.41C14.07 2.01 11.92 0 9.5 0 4.73 0 3.88 5.1 4.73 6.54 3.13 6.12 0 7.24 0 10.71c0 2.46 2.38 4.06 4.42 4.49 2.15.44 12.43.98 17.17 0C23.39 14.83 26 13.67 26 10.73c0-2.45-2.24-4.48-4.4-4.47z"
                  />
                </svg>
                Tilføj til GoWish
              </a>
            )}
          </div>
          <div className="pdp-trust">
            <span>
              <Ikon d="M4 12v8h16v-8M2.5 7.5h19V12h-19zM12 7.5V20M12 7.5S10.5 3 8 3.6 8 7.5 12 7.5zM12 7.5S13.5 3 16 3.6 16 7.5 12 7.5z" />
              Gratis levering
            </span>
            <span>
              <Ikon d="M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-4" />
              <a href="/returnering">{returKort(returdage)}</a>
            </span>
          </div>
          {returfragt && <p className="dk-returfragt">{daTekst(returfragt)}</p>}
          <RetligGaranti />
          <Betalingsmaerker />
        </div>
      </div>
      {koebbar && (
        <div className={`sticky-buy-mobile${knapSes ? " is-gomd" : ""}`}>
          <div className="sticky-buy-inner">
            <div className="sticky-buy-info">
              <div className="sticky-buy-price">{kr(pris!)}</div>
              <div className="sticky-buy-name">{vare.navn}</div>
            </div>
            <button type="button" className="buy sticky-buy-btn" onClick={koeb}>
              Læg i kurv
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
