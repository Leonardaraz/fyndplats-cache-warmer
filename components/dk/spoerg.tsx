"use client";
// Spørgsmål til kundeservice. Kommer kunden fra en vareside, står varen klar.

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import s from "../../app/kassa/kassa.module.css";
import { bildAdress } from "../../lib/dk/billede";
import type { Kort } from "../../lib/dk/katalog";
import { provSpoergsmaal, vareAf, type Spoergefejl } from "../../lib/dk/spoerg";
import { Felt } from "./felt";
import { Kryss } from "../kryss";
import { NamnText } from "../namn-text";

const FELTER = [
  { navn: "navn", etiket: "Navn", auto: "name" },
  { navn: "mejl", etiket: "E-mail, som vi svarer på", auto: "email", type: "email" },
  { navn: "ordre", etiket: "Ordrenummer (valgfrit)" },
  { navn: "besked", etiket: "Dit spørgsmål", langt: true },
] as const;
const TOM = { navn: "", mejl: "", ordre: "", besked: "", hp: "" };

const abonner = (f: () => void) => {
  window.addEventListener("hashchange", f);
  return () => window.removeEventListener("hashchange", f);
};

export function Spoerg({ mejl }: { mejl: string }) {
  const link = useSyncExternalStore(abonner, () => vareAf(location.hash), () => "");
  const [fjernet, setFjernet] = useState("");
  const vare = link === fjernet ? "" : link;
  const [kort, setKort] = useState<Kort | null>(null);
  const [f, setF] = useState(TOM);
  const [fejl, setFejl] = useState<Spoergefejl>({});
  const [stand, setStand] = useState<"klar" | "sender" | "sendt">("klar");
  const [besked, setBesked] = useState("");
  const top = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!vare) return;
    top.current?.scrollIntoView();
    const stop = new AbortController();
    fetch(`/api/kort?adresse=${vare}`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then(([k]: Kort[]) => setKort(k ?? null))
      .catch(() => {});
    return () => stop.abort();
  }, [vare]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (stand === "sender") return;
    const p = provSpoergsmaal({ ...f, vare });
    if (!p.ok) {
      setFejl(p.fejl);
      const foerste = FELTER.find((x) => x.navn in p.fejl);
      return form.current?.querySelector<HTMLElement>(`[name="${foerste?.navn}"]`)?.focus();
    }
    setStand("sender");
    setBesked("");
    try {
      const r = await fetch("/api/spoerg", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...p.s, hp: f.hp }) });
      const j = (await r.json().catch(() => null)) as null | { ok?: boolean; kode?: string; fejl?: Spoergefejl };
      if (j?.ok) {
        setStand("sendt");
        requestAnimationFrame(() => top.current?.focus());
        return;
      }
      if (j?.fejl) setFejl(j.fejl);
      else setBesked(j?.kode === "for_mange" ? "Du har sendt flere spørgsmål på kort tid. Vent lidt, og prøv igen." : `Vi kunne ikke sende dit spørgsmål lige nu. Prøv igen, eller skriv til ${mejl}.`);
    } catch {
      setBesked(`Vi fik ikke forbindelse. Prøv igen, eller skriv til ${mejl}.`);
    }
    setStand("klar");
  }

  if (stand === "sendt")
    return (
      <div className="callout" role="status">
        <h2 ref={top} tabIndex={-1}>
          Tak for dit spørgsmål
        </h2>
        <p>Vi svarer på {f.mejl.trim()}, normalt inden for 1–2 hverdage.</p>
      </div>
    );
  return (
    <form ref={form} className="dk-spoerg" noValidate onSubmit={send}>
      <h2 ref={top} id="skriv">
        Skriv til os
      </h2>
      {vare && kort?.adress === vare && (
        <div className="dk-spoerg-vare">
          {kort.bild && <Image src={bildAdress(kort.bild)} alt="" width={56} height={56} sizes="56px" />}
          <p>
            <span>Spørgsmålet gælder</span>
            <a href={`/produkt/${vare}`}><NamnText text={kort.namn} /></a>
          </p>
          <button type="button" onClick={() => setFjernet(vare)} aria-label={`Fjern ${kort.namn} fra spørgsmålet`}>
            <Kryss storlek={18} />
          </button>
        </div>
      )}
      {FELTER.map((x) => (
        <Felt
          key={x.navn}
          id={`s-${x.navn}`}
          {...x}
          vaerdi={f[x.navn]}
          fejl={fejl[x.navn as keyof Spoergefejl]}
          skift={(v) => {
            setF({ ...f, [x.navn]: v });
            setFejl({ ...fejl, [x.navn]: undefined });
          }}
        />
      ))}
      {/* Kun robotter udfylder feltet. Navnet siger intet, så browserens autofyld går udenom. */}
      <input className="dk-hp" name="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={f.hp} onChange={(e) => setF({ ...f, hp: e.target.value })} />
      {besked && (
        <p className={s.betalFel} role="alert">
          {besked}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={stand === "sender"} aria-busy={stand === "sender"}>
        Send spørgsmål
      </button>
    </form>
  );
}
