"use client";
// Købernes omtaler på varesiden. De første vises, resten bag en knap.
import Image from "next/image";
import { useState } from "react";
import { bildAdress } from "../../lib/dk/billede";
import { snitTekst, type Omtale } from "../../lib/dk/omtaler";
import { Stjerner } from "./stjerner";

const FOERSTE = 6;
const dato = (d: string) => {
  const [aar, maaned] = d.split("-");
  return `${["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"][Number(maaned) - 1]} ${aar}`;
};

export function Omtaler({ omtaler, snit }: { omtaler: Omtale[]; snit: number }) {
  const [alle, setAlle] = useState(false);
  const vises = alle ? omtaler : omtaler.slice(0, FOERSTE);
  return (
    <section className="pdp-section dk-omtaler" id="omtaler">
      <h2>Omtaler</h2>
      <p className="dk-omtaler-sum">
        <Stjerner snit={snit} /> <strong>{snitTekst(snit)} af 5</strong> ud fra {omtaler.length} {omtaler.length === 1 ? "omtale" : "omtaler"}
      </p>
      <p className="dk-omtaler-kilde">Omtalerne er skrevet af købere af varen, også hos andre forhandlere, og er oversat til dansk. Vi viser både gode og dårlige.</p>
      <ul className="dk-omtaleliste">
        {vises.map((o, i) => (
          <li key={i}>
            <p className="dk-omtale-top">
              <span className="sr-only">{o.stjerner} af 5 stjerner</span>
              <Stjerner snit={o.stjerner} />
              <strong>{o.navn}</strong>
              {o.dato && <span>{dato(o.dato)}</span>}
            </p>
            <p>{o.tekst}</p>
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
      {!alle && omtaler.length > FOERSTE && (
        <button type="button" className="btn-quiet" onClick={() => setAlle(true)}>
          Vis alle {omtaler.length} omtaler
        </button>
      )}
    </section>
  );
}
