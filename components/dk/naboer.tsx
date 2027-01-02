// "Forrige" og "Næste" øverst på varens side. Samme klasser som i Sverige
// (components/product-browse.tsx). Kun det, varen er: mål og farve blev skåret over ("80 cm,…").

import Image from "next/image";
import Link from "next/link";
import { bildAdress } from "../../lib/dk/billede";
import type { Kort } from "../../lib/dk/katalog";
import type { Naboer } from "../../lib/dk/nabo";
import { delaNamn } from "../../lib/kort-namn";
import { NamnText } from "../namn-text";

const BILLEDE = 52;
type Vej = "forra" | "nasta";
type Hylde = { navn: string; adresse: string };

export function NaboRaekke({ naboer: n, hylde }: { naboer: Naboer; hylde: Hylde }) {
  if (!n.forrige && !n.naeste) return null;
  return (
    <nav className="pbrowse" aria-label={`Bladr i ${hylde.navn}`}>
      {n.forrige ? <Nabo vare={n.forrige} vej="forra" /> : <Alle hylde={hylde} vej="forra" />}
      <Link className="pbrowse-rakn" href={`/kategori/${hylde.adresse}`} prefetch={false}>
        {n.plads ? `${n.plads} af ${n.antal.toLocaleString("da-DK")} i ${hylde.navn}` : `Se ${hylde.navn}`}
      </Link>
      {n.naeste ? <Nabo vare={n.naeste} vej="nasta" /> : <Alle hylde={hylde} vej="nasta" />}
    </nav>
  );
}

function Nabo({ vare, vej }: { vare: Kort; vej: Vej }) {
  return (
    <Link className={`pbrowse-lank pbrowse-${vej}`} href={`/produkt/${vare.adress}`} rel={vej === "forra" ? "prev" : "next"} prefetch={false}>
      <span className="pbrowse-pil" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d={vej === "forra" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
        </svg>
      </span>
      {vare.bild && (
        <span className="pbrowse-thumb">
          <Image src={bildAdress(vare.bild)} alt="" width={BILLEDE} height={BILLEDE} sizes={`${BILLEDE}px`} />
        </span>
      )}
      <span className="pbrowse-txt">
        <span className="pbrowse-etikett">{vej === "forra" ? "Forrige" : "Næste"}</span>
        <span className="pbrowse-namn"><NamnText text={delaNamn(vare.namn).rubrik} /></span>
      </span>
    </Link>
  );
}

/** Rækkens ende: vejen til hele kategorien i stedet for et hul. */
function Alle({ hylde, vej }: { hylde: Hylde; vej: Vej }) {
  return (
    <Link className={`pbrowse-utgang pbrowse-${vej}`} href={`/kategori/${hylde.adresse}`} prefetch={false}>
      <span className="pbrowse-pil" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
        </svg>
      </span>
      <span className="pbrowse-txt">
        <span className="pbrowse-etikett">Se alle</span>
        <span className="pbrowse-namn">{hylde.navn}</span>
      </span>
    </Link>
  );
}
