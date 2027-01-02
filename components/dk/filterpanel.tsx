"use client";
// Filtren på kategorisidan: pris, farve, materiale och lager. Samma klasser som den
// svenska panelen, så att de ser likadana ut: ett lager på mobil, en spalt på dator.

import { useEffect, useRef, useState } from "react";
import { FARVER, laesBeloeb, medGraenser, type Facetter, type Valg } from "../../lib/dk/filter";
import { kr } from "../../lib/dk/pris";
import { lasSidan } from "../../lib/las-sidan";
import { Kryss } from "../kryss";

const FARVER_FOERST = 8;
const stort = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Skriv grænsen i stedet for at trække. Den gælder, når feltet forlades, eller med Enter. */
function Graensefelt({ navn, vaerdi, ledetekst, saet }: { navn: string; vaerdi: number | null; ledetekst: number; saet: (n: number | null) => void }) {
  // Kladden lever kun, mens feltet har fokus. Ellers vises grænsen.
  const [kladde, setKladde] = useState<string | null>(null);
  const tekst = kladde ?? vaerdi?.toLocaleString("da-DK") ?? "";
  const faerdig = () => {
    if (kladde === null) return;
    setKladde(null);
    const n = laesBeloeb(kladde);
    if (n !== undefined) saet(n);
  };
  return (
    <label className="gr-ruta">
      <span className="gr-etikett">{navn}</span>
      <span className="gr-varde">
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className="gr-input"
          value={tekst}
          placeholder={ledetekst.toLocaleString("da-DK")}
          aria-label={`${navn} pris i kroner`}
          onFocus={(e) => {
            setKladde(tekst);
            e.currentTarget.select();
          }}
          onChange={(e) => setKladde(e.target.value)}
          onBlur={faerdig}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        <span className="gr-enhet">kr.</span>
      </span>
    </label>
  );
}

function Prisfilter({ f, valg, saet }: { f: Facetter; valg: Valg; saet: (v: Valg) => void }) {
  const g = f.pris;
  // Medan man drar ändras bara reglaget. Listan räknas om när man släpper.
  const [drag, setDrag] = useState<[number, number] | null>(null);
  if (!g) return null;
  const [lav, hoj] = drag ?? [valg.lav ?? g.min, valg.hoj ?? g.max];
  const hoejest = Math.max(1, ...f.soejler);
  const pct = (n: number) => ((n - g.min) / (g.max - g.min)) * 100;
  const faerdig = () => {
    if (!drag) return;
    saet(medGraenser(valg, g, ...drag));
    setDrag(null);
  };
  const faelles = { min: g.min, max: g.max, step: g.trin, onPointerUp: faerdig, onKeyUp: faerdig, onBlur: faerdig };
  return (
    <div className="filter-group">
      <span className="filter-label">Pris</span>
      <div className="pricerange">
        <div className="pr-hist" aria-hidden="true">
          {f.soejler.map((n, i) => {
            const midt = g.min + ((i + 0.5) / f.soejler.length) * (g.max - g.min);
            // Roten jämnar ut: en hög stapel ska inte göra de andra osynliga.
            return <div key={i} className={`pr-bar${midt >= lav && midt <= hoj ? " on" : ""}`} style={{ height: `${n ? 4 + Math.round(34 * Math.sqrt(n / hoejest)) : 0}px` }} />;
          })}
        </div>
        <div className="pr-base" aria-hidden="true" />
        <div className="pr-track">
          <div className="pr-fill" style={{ left: `${pct(lav)}%`, right: `${100 - pct(hoj)}%` }} />
        </div>
        <input type="range" {...faelles} className="pr-input pr-lo" value={lav} onChange={(e) => setDrag([Math.min(Number(e.target.value), hoj - g.trin), hoj])} aria-label="Laveste pris" aria-valuetext={kr(lav)} />
        <input type="range" {...faelles} className="pr-input pr-hi" value={hoj} onChange={(e) => setDrag([lav, Math.max(Number(e.target.value), lav + g.trin)])} aria-label="Højeste pris" aria-valuetext={kr(hoj)} />
      </div>
      <div className="gr-rad">
        <Graensefelt navn="Min" vaerdi={lav > g.min ? lav : null} ledetekst={g.min} saet={(n) => saet(medGraenser(valg, g, n ?? g.min, hoj))} />
        <span className="gr-streck" aria-hidden="true">–</span>
        <Graensefelt navn="Maks" vaerdi={hoj < g.max ? hoj : null} ledetekst={g.max} saet={(n) => saet(medGraenser(valg, g, lav, n ?? g.max))} />
      </div>
    </div>
  );
}

export function Filterpanel({ f, valg, saet, antal, aaben, luk }: { f: Facetter; valg: Valg; saet: (v: Valg) => void; antal: number; aaben: boolean; luk: () => void }) {
  const [alleFarver, setAlleFarver] = useState(false);
  const stang = useRef<HTMLButtonElement>(null);
  // På mobilen ligger panelen över sidan: Escape stänger den, och sidan bakom står still.
  useEffect(() => {
    if (!aaben || !window.matchMedia("(max-width: 999px)").matches) return;
    const tast = (e: KeyboardEvent) => e.key === "Escape" && luk();
    document.addEventListener("keydown", tast);
    const slip = lasSidan();
    stang.current?.focus();
    return () => {
      document.removeEventListener("keydown", tast);
      slip();
    };
  }, [aaben, luk]);
  const skift = (felt: "farver" | "mat", x: string) => saet({ ...valg, [felt]: valg[felt].includes(x) ? valg[felt].filter((y) => y !== x) : [...valg[felt], x] });
  const { farver, mat } = f;
  const tomt = !valg.farver.length && !valg.mat.length && !valg.lager && valg.lav === undefined && valg.hoj === undefined;
  return (
    <div className="shopbar-panel" role="region" aria-label="Filter">
      <div className="panel-huvud">
        <span className="panel-titel">Filter</span>
        <button type="button" ref={stang} className="panel-kryss" onClick={luk} aria-label="Luk filter">
          <Kryss />
        </button>
      </div>
      <Prisfilter f={f} valg={valg} saet={saet} />
      {farver.length > 1 && (
        <div className="filter-group farg-grupp">
          <span className="filter-label">Farve</span>
          <div className="farg-rutor">
            {(alleFarver ? farver : farver.slice(0, FARVER_FOERST)).map(([navn, n]) => {
              const paa = valg.farver.includes(navn);
              return (
                <button key={navn} type="button" className={`farg-ruta${paa ? " on" : ""}${n === 0 && !paa ? " is-tom" : ""}`} aria-pressed={paa} disabled={n === 0 && !paa} onClick={() => skift("farver", navn)}>
                  <span className="farg-prick" style={{ background: FARVER[navn] ?? "#ddd" }} aria-hidden="true" />
                  <span className="farg-namn">{stort(navn)}</span>
                  <span className="farg-n">{n}</span>
                </button>
              );
            })}
          </div>
          {farver.length > FARVER_FOERST && (
            <button type="button" className="farg-fler" onClick={() => setAlleFarver(!alleFarver)} aria-expanded={alleFarver}>
              {alleFarver ? "Vis færre" : `Vis alle ${farver.length} farver`}
            </button>
          )}
        </div>
      )}
      {mat.length > 1 && (
        <div className="filter-group spec-grupp spec-val">
          <span className="filter-label">Materiale</span>
          <div className="filter-toggles spec-val-rad">
            {mat.map(([m, n]) => {
              const paa = valg.mat.includes(m);
              return (
                <label key={m} className={`toggle toggle-sm${paa ? " on" : ""}${n === 0 && !paa ? " is-tom" : ""}`}>
                  <input type="checkbox" checked={paa} disabled={n === 0 && !paa} onChange={() => skift("mat", m)} />
                  <span>{stort(m)}</span>
                  <span className="toggle-n">{n}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
      {f.udsolgte && (
        <div className="filter-group filter-group-tight">
          <span className="filter-label">Lager</span>
          <div className="filter-toggles">
            <label className={`toggle${valg.lager ? " on" : ""}`}>
              <input type="checkbox" checked={valg.lager} onChange={(e) => saet({ ...valg, lager: e.target.checked })} />
              <span>På lager</span>
            </label>
          </div>
        </div>
      )}
      <div className="panel-fot">
        <button type="button" className="panel-rensa" onClick={() => saet({ farver: [], mat: [], lager: false })} disabled={tomt}>
          Ryd alle
        </button>
        <button type="button" className="panel-visa" onClick={luk}>
          {antal === 1 ? "Vis 1 vare" : `Vis ${antal.toLocaleString("da-DK")} varer`}
        </button>
      </div>
    </div>
  );
}
