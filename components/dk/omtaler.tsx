"use client";
// Producentens samlede karakter på varesiden, og købernes tekster, når vi har dem på dansk.
import Image from "next/image";
import { useState } from "react";
import { bildAdress } from "../../lib/dk/billede";
import { snitTekst, type Omtale, type Omtalesum } from "../../lib/dk/omtaler";
import { Stjerner } from "./stjerner";

const FOERSTE = 6;
const dato = (d: string) => {
  const [aar, maaned] = d.split("-");
  return `${["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"][Number(maaned) - 1]} ${aar}`;
};

export function Omtaler({ omtaler, sum }: { omtaler: Omtale[]; sum: Omtalesum }) {
  const [alle, setAlle] = useState(false);
  const viste = alle ? omtaler : omtaler.slice(0, FOERSTE);
  return (
    <section className="pdp-section dk-omtaler" id="omtaler">
      <h2>Omtaler</h2>
      <p className="dk-omtaler-sum">
        <Stjerner snit={sum.snit} /> <strong>{snitTekst(sum.snit)} af 5</strong> ud fra {sum.antal.toLocaleString("da-DK")} {sum.antal === 1 ? "bedømmelse" : "bedømmelser"}
      </p>
      <p className="dk-omtaler-kilde">
        Karakteren kommer fra producenten og er givet af købere i flere lande, også af varens andre størrelser og farver. Både gode og dårlige karakterer tæller med.
        {omtaler.length > 0 && " Teksterne er oversat til dansk, og de længste er forkortet. Vi viser alle dem, vi har fået, som handler om varen."}
      </p>
      {viste.length > 0 && (
        <ul className="dk-omtaleliste">
          {viste.map((o, i) => (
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
      )}
      {viste.length < omtaler.length && (
        <button type="button" className="btn-quiet" onClick={() => setAlle(true)}>
          Vis alle {omtaler.length}
        </button>
      )}
    </section>
  );
}
