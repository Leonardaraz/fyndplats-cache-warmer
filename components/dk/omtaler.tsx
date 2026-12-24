"use client";
// Købernes omtaler på varesiden. De danske vises med det samme. De andre er på svensk og
// hentes, når kunden trykker på knappen.
import Image from "next/image";
import { useRef, useState } from "react";
import { bildAdress } from "../../lib/dk/billede";
import { snitTekst, type Omtale, type Omtalesum } from "../../lib/dk/omtaler";
import { Stjerner } from "./stjerner";

const FOERSTE = 6;
const dato = (d: string) => {
  const [aar, maaned] = d.split("-");
  return `${["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"][Number(maaned) - 1]} ${aar}`;
};
const omtaleord = (n: number) => (n === 1 ? "omtale" : "omtaler");

function Liste({ omtaler, sprog }: { omtaler: Omtale[]; sprog?: string }) {
  return (
    <ul className="dk-omtaleliste">
      {omtaler.map((o, i) => (
        <li key={i}>
          <p className="dk-omtale-top">
            <span className="sr-only">{o.stjerner} af 5 stjerner</span>
            <Stjerner snit={o.stjerner} />
            <strong>{o.navn}</strong>
            {o.dato && <span>{dato(o.dato)}</span>}
          </p>
          <p lang={sprog}>{o.tekst}</p>
          {o.billeder.length > 0 && (
            <div className="dk-omtale-billeder">
              {o.billeder.slice(0, 4).map((b) => (
                <Image key={b.id} src={bildAdress(b)} alt="Billede fra køberen" width={96} height={96} sizes="96px" loading="lazy" />
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Omtaler({ vareId, omtaler, sum }: { vareId: string; omtaler: Omtale[]; sum: Omtalesum }) {
  const [alle, setAlle] = useState(false);
  const [svenske, setSvenske] = useState<Omtale[] | null>(null);
  const [tilstand, setTilstand] = useState<"" | "henter" | "fejl">("");
  const listen = useRef<HTMLDivElement>(null);
  const resten = sum.antal - omtaler.length;
  const hent = async () => {
    setTilstand("henter");
    try {
      const r = await fetch(`/api/omtaler/${vareId}`);
      if (!r.ok) throw new Error(String(r.status));
      setSvenske((await r.json()) as Omtale[]);
      setTilstand("");
      // Knappen forsvinder, og tastaturet skal videre til det, den åbnede.
      requestAnimationFrame(() => listen.current?.focus());
    } catch {
      setTilstand("fejl");
    }
  };
  return (
    <section className="pdp-section dk-omtaler" id="omtaler">
      <h2>Omtaler</h2>
      <p className="dk-omtaler-sum">
        <Stjerner snit={sum.snit} /> <strong>{snitTekst(sum.snit)} af 5</strong> ud fra {sum.antal} {omtaleord(sum.antal)}
      </p>
      <p className="dk-omtaler-kilde">Omtalerne er skrevet af købere af varen, også hos andre forhandlere, og er oversat. Vi viser både gode og dårlige.</p>
      {omtaler.length > 0 && <Liste omtaler={alle ? omtaler : omtaler.slice(0, FOERSTE)} />}
      {!alle && omtaler.length > FOERSTE && (
        <button type="button" className="btn-quiet" onClick={() => setAlle(true)}>
          Vis alle {omtaler.length} på dansk
        </button>
      )}
      {svenske && (
        <div ref={listen} tabIndex={-1} role="group" aria-label="Omtaler på svensk">
          <Liste omtaler={svenske} sprog="sv" />
        </div>
      )}
      {!svenske && resten > 0 && (
        <button type="button" className="btn-quiet" onClick={() => void hent()} disabled={tilstand === "henter"}>
          {tilstand === "fejl" ? "Kunne ikke hente omtalerne. Prøv igen" : `Læs ${omtaler.length ? `${resten} til` : `${resten === 1 ? "omtalen" : `de ${resten} omtaler`}`} på svensk`}
        </button>
      )}
    </section>
  );
}
