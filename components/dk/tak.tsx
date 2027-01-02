// Siden lige efter købet. Samme udseende som tak-siden i Sverige (klasserne tack-… i
// app/globals.css): hvad der er købt, hvad der sker nu, og at pengene kun er reserveret.
import Image from "next/image";
import Link from "next/link";
import { bildAdress } from "../../lib/dk/billede";
import type { Ordre } from "../../lib/dk/kasse/flow";
import { kr } from "../../lib/dk/pris";
import { returKort } from "../../lib/dk/retur";
import { Ikon, Svg } from "../kundservice-ikoner";
import { NamnText } from "../namn-text";

export function Tak({ o, leveranstid, titel, tekst }: { o: Ordre; leveranstid: string; titel: string; tekst: string }) {
  const trin = [
    { ikon: Ikon.mejl, titel: "Bekræftelsen er sendt", tekst: "Se i din indbakke" },
    { ikon: Ikon.paket, titel, tekst: "Pakkens nummer kommer på e-mail" },
    { ikon: Ikon.frakt, titel: "Levering", tekst: `Normalt ${leveranstid}` },
  ];
  return (
    <section className="sec tack-sec">
      <div className="container-narrow">
        <div className="tack-wrap">
          <div className="tack-check" aria-hidden="true">
            <svg viewBox="0 0 100 100" width="84" height="84">
              <circle cx="50" cy="50" r="46" fill="none" stroke="#16804a" strokeWidth="6" strokeDasharray="289" strokeDashoffset="289" className="tack-circle" />
              <path d="M30 52 L45 67 L72 38" fill="none" stroke="#16804a" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="80" strokeDashoffset="80" className="tack-tick" />
            </svg>
          </div>
          <div className="eyebrow">Ordren er modtaget</div>
          <h1 className="tack-title">Tak for din ordre, {o.kunde.fornavn}!</h1>
          <div className="tack-orderno">
            <span className="tack-orderno-label">Ordrenummer</span>
            <span className="tack-orderno-val">{o._id}</span>
          </div>
          <p className="tack-lede">Vi har sendt ordrebekræftelsen til din e-mail. Se i mappen med uønsket post, hvis den ikke er kommet om et par minutter.</p>
          <section className="tack-order" aria-label="Din ordre">
            <h2 className="tack-order-title">Din ordre</h2>
            <ul className="tack-rader">
              {o.linjer.map((l) => (
                <li key={`${l.v}${l.t}`} className="tack-rad">
                  {l.billede ? <Image className="tack-rad-img" src={bildAdress({ id: l.billede })} alt="" width={56} height={56} sizes="56px" /> : <span className="tack-rad-img" aria-hidden="true" />}
                  <span className="tack-rad-text">
                    <strong>
                      <NamnText text={l.navn} />
                    </strong>
                    <span>{[...l.val.filter(Boolean), `${l.antal} stk.`].join(" · ")}</span>
                  </span>
                  <span className="tack-rad-belopp">{kr((l.prisOre * l.antal) / 100)}</span>
                </li>
              ))}
            </ul>
            <dl className="tack-summa">
              <div>
                <dt>Levering</dt>
                <dd className="fri">Gratis</dd>
              </div>
              <div className="tot">
                <dt>
                  I alt <small>inkl. moms</small>
                </dt>
                <dd>{kr(o.sumOre / 100)}</dd>
              </div>
            </dl>
            <p className="tack-leverans">
              <Svg d={Ikon.betalning} />
              <span>{tekst}</span>
            </p>
          </section>
          <div className="tack-next">
            {trin.map((x, i) => (
              <div key={x.titel} className={`tack-step${i ? "" : " done"}`}>
                <span className="om-ikon">
                  <Svg d={x.ikon} />
                </span>
                <div className="tack-step-text">
                  <strong>{x.titel}</strong>
                  <span>{x.tekst}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="tack-trust">
            {["Gratis levering", returKort(o.returdage), "2 års reklamationsret"].map((x) => (
              <span key={x}>
                <i className="dot" /> {x}
              </span>
            ))}
          </div>
          <div className="tack-actions">
            <Link className="btn btn-primary" href="/kategorier">
              Se flere varer
            </Link>
            <Link className="btn btn-ghost" href={`/ordre?o=${o._id}&k=${o.noegle}`} prefetch={false}>
              Se ordren
            </Link>
          </div>
          <p className="tack-help">
            Har du fortrudt? Brug <Link href={`/fortryd-aftale#${o._id}`}>Fortryd aftale</Link>. Har du spørgsmål, så skriv til os på <Link href="/kundeservice">kundeservice</Link>.
          </p>
        </div>
      </div>
    </section>
  );
}
