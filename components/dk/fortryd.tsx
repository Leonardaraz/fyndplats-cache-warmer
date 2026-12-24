"use client";
// Två steg, som lagen kräver: kunden skriver sina uppgifter, och bekräftar sedan med en
// knapp som bara heter "Bekræft fortrydelse".

import { useEffect, useRef, useState } from "react";
import s from "../../app/kassa/kassa.module.css";
import { provFortrydelse, type Feltfejl, type Felter } from "../../lib/dk/fortrydelse";

const FELTER: { navn: keyof Felter; etiket: string; auto?: string; type?: string }[] = [
  { navn: "navn", etiket: "Navn", auto: "name" },
  { navn: "mejl", etiket: "E-mail, som kvitteringen sendes til", auto: "email", type: "email" },
  { navn: "ordre", etiket: "Ordrenummer, for eksempel DK7K3QFP" },
  { navn: "varer", etiket: "Hvilke varer? (valgfrit, ellers hele ordren)" },
];

export function Fortryd({ mejl }: { mejl: string }) {
  const [f, setF] = useState<Felter>({ navn: "", mejl: "", ordre: "", varer: "", besked: "" });
  const [fejl, setFejl] = useState<Feltfejl>({});
  const [trin, setTrin] = useState<"skriv" | "bekraeft" | "faerdig">("skriv");
  const [arbejder, setArbejder] = useState(false);
  const [besked, setBesked] = useState("");
  const [svar, setSvar] = useState<{ nummer: string; tidspunkt: string; sendt: boolean } | null>(null);
  const overskrift = useRef<HTMLHeadingElement>(null);
  // Orderns sida länkar hit med numret efter #, så att adressen är en och samma.
  useEffect(() => {
    const nr = decodeURIComponent(location.hash.slice(1)).slice(0, 40);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- adressen finns bara i webbläsaren
    if (/^[A-Z0-9]{6,12}$/i.test(nr)) setF((x) => (x.ordre ? x : { ...x, ordre: nr.toUpperCase() }));
  }, []);
  const skift = (t: typeof trin) => {
    setTrin(t);
    setBesked("");
    requestAnimationFrame(() => overskrift.current?.focus());
  };

  async function bekraeft() {
    setArbejder(true);
    setBesked("");
    try {
      const r = await fetch("/api/fortryd", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const j = (await r.json().catch(() => null)) as null | { ok?: boolean; nummer?: string; tidspunkt?: string; sendt?: boolean; fejl?: Feltfejl };
      if (j?.ok && j.nummer && j.tidspunkt) {
        setSvar({ nummer: j.nummer, tidspunkt: j.tidspunkt, sendt: j.sendt !== false });
        return skift("faerdig");
      }
      if (j?.fejl) {
        setFejl(j.fejl);
        return skift("skriv");
      }
      setBesked(`Vi kunne ikke modtage din fortrydelse lige nu. Prøv igen, eller skriv til ${mejl}. Så gælder den fra det tidspunkt, du sender e-mailen.`);
    } catch {
      setBesked(`Vi fik ikke forbindelse. Prøv igen, eller skriv til ${mejl}.`);
    } finally {
      setArbejder(false);
    }
  }

  if (trin === "faerdig" && svar) {
    return (
      <div className="callout" role="status">
        <h2 ref={overskrift} tabIndex={-1}>
          Vi har modtaget din fortrydelse
        </h2>
        <p>
          Modtaget {svar.tidspunkt}. Dit sagsnummer er <strong>{svar.nummer}</strong>.
        </p>
        <p>{svar.sendt ? `Vi har sendt en kvittering til ${f.mejl}.` : `Kvitteringen er på vej til ${f.mejl}. Gem gerne sagsnummeret.`} Har du fået varen, sender vi returadressen inden for 1 hverdag. Send ikke varen før.</p>
      </div>
    );
  }
  if (trin === "bekraeft") {
    return (
      <div className="callout">
        <h2 ref={overskrift} tabIndex={-1}>
          Vil du fortryde aftalen?
        </h2>
        <p>
          Ordre: <strong>{f.ordre.toUpperCase()}</strong>
          <br />
          Varer: {f.varer || "Hele ordren"}
          <br />
          Navn: {f.navn}
          <br />
          Kvittering til: {f.mejl}
        </p>
        {besked && (
          <p className={s.betalFel} role="alert">
            {besked}
          </p>
        )}
        <div className="dk-knapper">
          <button type="button" className="btn btn-primary" onClick={bekraeft} disabled={arbejder} aria-busy={arbejder}>
            Bekræft fortrydelse
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => skift("skriv")} disabled={arbejder}>
            Ret oplysningerne
          </button>
        </div>
      </div>
    );
  }
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const p = provFortrydelse(f);
        if (!p.ok) return setFejl(p.fejl);
        setFejl({});
        skift("bekraeft");
      }}
    >
      <h2 ref={overskrift} tabIndex={-1}>
        Dine oplysninger
      </h2>
      {FELTER.map((x) => {
        const besk = fejl[x.navn as keyof Feltfejl];
        return (
          <div key={x.navn} className={s.falt}>
            <div className={`${s.faltRam}${besk ? ` ${s.faltRamFel}` : ""}`}>
              <input
                className={s.input}
                id={`f-${x.navn}`}
                name={x.navn}
                type={x.type ?? "text"}
                autoComplete={x.auto ?? "off"}
                placeholder=" "
                value={f[x.navn]}
                aria-invalid={besk ? true : undefined}
                aria-describedby={besk ? `ff-${x.navn}` : undefined}
                onChange={(e) => {
                  setF({ ...f, [x.navn]: e.target.value });
                  setFejl({ ...fejl, [x.navn]: undefined });
                }}
              />
              <label className={s.etikett} htmlFor={`f-${x.navn}`}>
                {x.etiket}
              </label>
            </div>
            {besk && (
              <p className={s.felText} id={`ff-${x.navn}`} role="alert">
                {besk}
              </p>
            )}
          </div>
        );
      })}
      <button type="submit" className="btn btn-primary">
        Fortsæt
      </button>
    </form>
  );
}
