// Sidhuvudet och sidfoten i den danska butiken. Samma klasser som i Sverige
// (components/site.tsx), så att butikerna ser likadana ut.

import Link from "next/link";
import { mobilnavn } from "../../lib/dk/betalsaet";
import { bolag } from "../../lib/dk/butik";
import type { Menyavdelning } from "../../lib/dk/menu";
import { Mark } from "../mark";
import { Betalingsmaerker } from "./betalingsmaerker";
import { FavoritKnap } from "./favoritter";
import { KurvKnap } from "./kurv";
import { Hovedmenu, Mobilmenu } from "./menu";
import { Soegefelt } from "./soegefelt";

export function Sidehoved({ traad, kop, oppnar }: { traad: Menyavdelning[]; kop: boolean; oppnar: string }) {
  return (
    <>
      <aside className="promo" aria-label="Levering og betaling">
        <div className="container promorow">
          <span className="promotext">
            {kop ? (
              <>
                <b>Gratis levering</b> · Betal med {mobilnavn()}, kort eller Klarna
              </>
            ) : (
              <>
                Åbner <b>{oppnar}</b>
              </>
            )}
          </span>
        </div>
      </aside>
      <header className="sidhuvud">
        <div className="container hrow">
          <Link className="brand" href="/">
            <Mark />
            Fyndplats
          </Link>
          <Soegefelt />
          <span className="dk-hojre">
            <FavoritKnap />
            {kop && <KurvKnap />}
            <Mobilmenu traad={traad} />
          </span>
        </div>
        <div className="hsearch-mobile">
          <div className="container">
            <Soegefelt />
          </div>
        </div>
        <div className="container hnav">
          <Hovedmenu traad={traad} />
        </div>
      </header>
    </>
  );
}

export function Sidefod({ traad }: { traad: Menyavdelning[] }) {
  const b = bolag();
  return (
    <footer>
      <div className="container fgrid">
        <div className="fbrandblock">
          <div className="fbrand">
            <Mark size={30} idPrefix="fpmk-fod" />
            Fyndplats
          </div>
          <p className="dk-fod-tekst">Møbler, have og udstyr til hjemmet. Priserne er i danske kroner med moms og levering.</p>
        </div>
        <nav className="fcol" aria-label="Afdelinger">
          <div className="fhead">Køb</div>
          {traad.map((a) => (
            <Link key={a.adresse} prefetch={false} href={`/kategori/${a.adresse}`}>
              {a.navn}
            </Link>
          ))}
        </nav>
        <nav className="fcol" aria-label="Hjælp">
          <div className="fhead">Hjælp</div>
          <Link prefetch={false} href="/kundeservice">
            Kundeservice
          </Link>
          <Link prefetch={false} href="/levering">
            Levering
          </Link>
          <Link prefetch={false} href="/returnering">
            Fortrydelse og returnering
          </Link>
          <Link prefetch={false} href="/fortryd-aftale">
            Fortryd aftale
          </Link>
          <Link prefetch={false} href="/reklamation">
            Reklamation
          </Link>
          <Link prefetch={false} href="/blog">
            Guider og gode råd
          </Link>
          <Link prefetch={false} href="/om-os">
            Om os
          </Link>
        </nav>
        <div className="fcol">
          <div className="fhead">Kontakt</div>
          <a href={`mailto:${b.mejl}`}>{b.mejl}</a>
          <a href={`tel:${b.telefon.replace(/ /g, "")}`}>{b.telefon}</a>
          <div className="fpay">
            <span className="fsocial-rubrik">Betal trygt</span>
            <Betalingsmaerker />
          </div>
        </div>
      </div>
      <div className="fbar">
        <span className="fbar-info">
          © {b.namn} · {b.registrering}
        </span>
        <span className="fbar-prick" aria-hidden="true">
          {" · "}
        </span>
        <span className="fbar-lankar">
          <Link prefetch={false} href="/handelsbetingelser">
            Handelsbetingelser
          </Link>
          <span className="fbar-prick" aria-hidden="true">
            {" · "}
          </span>
          <Link prefetch={false} href="/privatlivspolitik">
            Privatlivspolitik
          </Link>
          <span className="fbar-prick" aria-hidden="true">
            {" · "}
          </span>
          <Link prefetch={false} href="/cookies">
            Cookies
          </Link>
        </span>
      </div>
    </footer>
  );
}
