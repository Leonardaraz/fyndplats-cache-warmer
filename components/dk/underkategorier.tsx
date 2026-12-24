"use client";
// Raden med kategorier överst på en kategorisida. Alla länkar finns i sidan från
// början. På datorn visas de första, och knappen visar resten.

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { bildAdress } from "../../lib/dk/billede";

const FOERST = 9;

export function Underkategorier({ navn, liste, alle }: { navn: string; liste: { adresse: string; navn: string; antal: number; billede?: string }[]; alle: boolean }) {
  const [vis, setVis] = useState(alle);
  const resten = liste.length - FOERST;
  return (
    <nav className={vis || resten <= 1 ? "subnav alla" : "subnav"} aria-label={navn}>
      <div className="subchips">
        {liste.map((k, i) => (
          <Link key={k.adresse} className={`subchip subchip-med-bild${i >= FOERST ? " subchip-mer" : ""}`} prefetch={false} href={`/kategori/${k.adresse}`}>
            {k.billede && <Image className="subchip-bild" src={bildAdress({ id: k.billede })} alt="" width={32} height={32} sizes="32px" />}
            {k.navn}
            <span className="subchip-n">{k.antal}</span>
          </Link>
        ))}
        {!vis && resten > 1 && (
          <button type="button" className="subchip subchip-fler" aria-expanded={false} onClick={() => setVis(true)}>
            Vis {resten} mere
          </button>
        )}
      </div>
    </nav>
  );
}
