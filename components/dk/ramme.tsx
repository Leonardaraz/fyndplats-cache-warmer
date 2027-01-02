// Sidhuvudet och sidfoten i den danska butiken. Samma klasser som i Sverige
// (components/site.tsx), så att butikerna ser likadana ut.

import Link from "next/link";
import { mobilnavn } from "../../lib/dk/betalsaet";
import { adresselinje, bolag } from "../../lib/dk/butik";
import type { Menyavdelning } from "../../lib/dk/menu";
import { HuvudGom } from "../huvud-gom";
import { Mark } from "../mark";
import { TillToppenLank } from "../till-toppen-lank";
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
      {/* Telefonens sidhuvud följer fingret, som i Sverige (components/huvud-gom.tsx). */}
      <HuvudGom />
      <div className="huvudspar">
      <header className="sidhuvud">
        <div className="container hrow">
          <Link className="brand" href="/">
            <Mark />
            Fyndplats
          </Link>
          <Soegefelt slags="bred" />
          <span className="dk-hojre">
            <Link className="cartbtn dk-kontoknap" href="/konto" prefetch={false} aria-label="Min konto">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20.5c1.2-3.8 4.3-5.5 8-5.5s6.8 1.7 8 5.5" />
              </svg>
            </Link>
            <FavoritKnap />
            {kop && <KurvKnap />}
            <Mobilmenu traad={traad} />
          </span>
        </div>
        <div className="hsearch-mobile">
          <div className="container">
            <Soegefelt slags="mobil" />
          </div>
        </div>
        <div className="container hnav">
          <Hovedmenu traad={traad} />
        </div>
      </header>
      </div>
    </>
  );
}

export function Sidefod({ traad, tilbud, fund }: { traad: Menyavdelning[]; tilbud: boolean; fund: boolean }) {
  const b = bolag();
  return (
    <footer>
      <div className="container fgrid">
        <div className="fbrandblock">
          <div className="fbrand">
            <Mark size={30} idPrefix="fpmk-fod" />
            Fyndplats
          </div>
          <p className="dk-fod-tekst">Møbler, have, værktøj og udstyr til hjemmet. Priserne er i danske kroner med moms og levering.</p>
        </div>
        <nav className="fcol fcol-handla" aria-label="Afdelinger">
          <div className="fhead">Køb</div>
          <Link prefetch={false} href="/kategorier">
            Alle kategorier
          </Link>
          {traad.map((a) => (
            <Link key={a.adresse} prefetch={false} href={`/kategori/${a.adresse}`}>
              {a.navn}
            </Link>
          ))}
          {tilbud && (
            <Link prefetch={false} href="/tilbud">
              Tilbud
            </Link>
          )}
          {fund && (
            <Link prefetch={false} href="/dagens-fund">
              Dagens fund
            </Link>
          )}
        </nav>
        <nav className="fcol fcol-hjalp" aria-label="Hjælp">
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
          <Link prefetch={false} href="/nyhedsbrev">
            Nyhedsbrev
          </Link>
          <Link prefetch={false} href="/om-os">
            Om os
          </Link>
        </nav>
        <div className="fcol fcol-kontakt">
          <div className="fkontakt">
            <div className="fhead">Kontakt</div>
            <a href={`mailto:${b.mejl}`}>{b.mejl}</a>
            <a href={`tel:${b.telefon.replace(/ /g, "")}`}>{b.telefon}</a>
          </div>
          <div className="fpay">
            <span className="fsocial-rubrik">Betal trygt</span>
            <Betalingsmaerker />
          </div>
        </div>
      </div>
      <div className="fbar">
        <span className="fbar-info">
          © {b.namn} · {adresselinje()} · {b.registrering} · {b.moms}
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
          <TillToppenLank text="Til toppen" />
        </span>
      </div>
    </footer>
  );
}
