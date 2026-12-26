"use client";
// Sökfältet. Utan skript är det ett vanligt formulär till /soeg. Med skript visas
// varor och kategorier medan man skriver.

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { bildAdress } from "../../lib/dk/billede";
import { kr } from "../../lib/dk/pris";
import type { Forslag } from "../../lib/dk/soegesvar";

const Lup = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.6-3.6" />
  </svg>
);

export function Soegefelt({ vedValg }: { vedValg?: () => void }) {
  const [tekst, setTekst] = useState("");
  const [svar, setSvar] = useState<Forslag | null>(null);
  const [aaben, setAaben] = useState(false);
  const [valgt, setValgt] = useState(-1);
  const boks = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const id = useId();
  const q = tekst.trim();

  useEffect(() => {
    if (q.length < 2) return;
    const stop = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/soeg?q=${encodeURIComponent(q)}`, { signal: stop.signal })
        .then((r) => (r.ok ? (r.json() as Promise<Forslag>) : null))
        .then((f) => {
          if (!f) return;
          setSvar(f);
          setValgt(-1);
        })
        // Avbruten, eller utan nät: Enter går ändå till söksidan.
        .catch(() => undefined);
    }, 140);
    return () => {
      clearTimeout(t);
      stop.abort();
    };
  }, [q]);

  useEffect(() => {
    const ute = (e: PointerEvent) => !boks.current?.contains(e.target as Node) && setAaben(false);
    document.addEventListener("pointerdown", ute);
    return () => document.removeEventListener("pointerdown", ute);
  }, []);

  const raekker = svar && q.length >= 2 ? [...svar.kategorier.map((k) => ({ ...k, slags: "kategori" as const })), ...svar.varer.map((v) => ({ ...v, slags: "vare" as const }))] : [];
  const gaaTil = (href: string) => {
    setAaben(false);
    vedValg?.();
    router.push(href);
  };
  const alle = `/soeg?q=${encodeURIComponent(q)}`;
  const vises = aaben && q.length >= 2 && svar !== null;

  return (
    <div className="searchwrap" ref={boks}>
      <form
        className="search"
        action="/soeg"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (valgt >= 0 && raekker[valgt]) gaaTil(raekker[valgt].href);
          else if (q) gaaTil(alle);
        }}
      >
        <Lup />
        <input
          type="search"
          name="q"
          value={tekst}
          placeholder="Søg efter varer"
          aria-label="Søg efter varer"
          autoComplete="off"
          role="combobox"
          aria-expanded={vises}
          aria-controls={`${id}-liste`}
          aria-activedescendant={valgt >= 0 ? `${id}-${valgt}` : undefined}
          onChange={(e) => {
            setTekst(e.target.value);
            setAaben(true);
          }}
          onFocus={() => setAaben(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setAaben(false);
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            const n = raekker.length;
            if (n) setValgt((v) => (e.key === "ArrowDown" ? (v + 1) % n : (v - 1 + n) % n));
          }}
        />
      </form>
      {vises && (
        <div className="sugg">
          {raekker.length === 0 ? (
            <p className="sugg-empty">Ingen varer matcher ”{q}”.</p>
          ) : (
            <>
              <div id={`${id}-liste`} role="listbox" aria-label="Forslag">
                {raekker.map((r, i) => (
                  <div
                    key={r.href}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === valgt}
                    className={`sugg-item${r.slags === "kategori" ? " sugg-kat" : ""}${i === valgt ? " active" : ""}`}
                    onPointerEnter={() => setValgt(i)}
                    onClick={() => gaaTil(r.href)}
                  >
                    {r.slags === "kategori" ? (
                      <span className="sugg-kat-ikon" aria-hidden="true">
                        <Lup />
                      </span>
                    ) : (
                      <span className="sugg-img">{r.bild && <Image src={bildAdress(r.bild)} alt="" width={46} height={46} sizes="46px" />}</span>
                    )}
                    <span className="sugg-name">
                      {r.navn}
                      {r.slags === "vare" && !r.iLager && <span className="sugg-oos">Udsolgt</span>}
                    </span>
                    {r.slags === "vare" ? (
                      <span className="sugg-price">
                        {r.fran ? "Fra " : ""}
                        {kr(r.pris)}
                      </span>
                    ) : (
                      <span className="sugg-kat-pil" aria-hidden="true">
                        →
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <button type="button" className="sugg-all" onClick={() => gaaTil(alle)}>
                Vis alle {svar!.antal} resultater
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
