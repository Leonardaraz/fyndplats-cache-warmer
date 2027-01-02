// Ramen om butikkens tekstsider. Samme hoved som de svenske informationssider: klasserne om-…
// i app/globals.css, med de korte tal under.
import type { Metadata } from "next";
import Link from "next/link";
import s from "../../app/kundtjanst/kundtjanst.module.css";
import { hamtaInstallningar } from "../../lib/dk/data";
import { broedkrummer, sideMeta } from "../../lib/dk/seo";
import { daNod } from "../../lib/dk/tekst-nod";
import { Schema } from "./broedkrummer";

export const tekstMeta = (sti: string, titel: string, beskrivelse: string) => async (): Promise<Metadata> =>
  sideMeta({ sti, titel, beskrivelse, lage: (await hamtaInstallningar()).lage });

export interface Faktum {
  /** "3–6 hverdage": tallet står stort og ordet lille. */
  tal: string;
  tekst: string;
}

export function Fakta({ fakta }: { fakta: Faktum[] }) {
  return (
    <section className="om-fakta" aria-label="Kort fortalt">
      <div className="container om-fakta-grid">
        {fakta.map(({ tal, tekst }) => {
          const i = tal.search(/ (?=\p{Ll}{3})/u);
          return (
            <div key={tekst} className="om-fakta-kort">
              <b>
                {i < 0 ? tal : tal.slice(0, i)}
                {i >= 0 && <small>{tal.slice(i)}</small>}
              </b>
              <span>{tekst}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function Hoved({ maerke, titel, led, knapper = [], kort }: { maerke: string; titel: string; led?: React.ReactNode; knapper?: [tekst: string, sti: string][]; kort?: React.ReactNode }) {
  return (
    <section className="om-hero">
      <div className={`container ${kort ? s.heroGrid : "dk-smal"}`}>
        <div>
          <div className="eyebrow">{maerke}</div>
          <h1>{titel}</h1>
          {led && <p className="om-lede">{led}</p>}
          {knapper.length > 0 && (
            <div className="om-cta">
              {knapper.map(([tekst, sti], i) => (
                <Link key={sti} className={`btn ${i ? "btn-ghost" : "btn-primary"}`} href={sti} prefetch={false}>
                  {tekst}
                </Link>
              ))}
            </div>
          )}
        </div>
        {kort}
      </div>
    </section>
  );
}

export function Side({ fakta, children, ...hoved }: Parameters<typeof Hoved>[0] & { fakta?: Faktum[]; children: React.ReactNode }) {
  return daNod(
    <>
      <Schema data={broedkrummer([{ navn: hoved.titel }])} />
      {/* Kaldt som funktioner: daNod når kun den tekst, der står her (lib/dk/tekst-nod.ts). */}
      {Hoved(hoved)}
      {fakta && Fakta({ fakta })}
      <section className="dk-side dk-tekstside">
        <div className="container dk-smal">
          <div className="prose">{children}</div>
        </div>
      </section>
    </>,
  );
}
