"use client";
// "Passer godt til" under varerne i kurven.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { bildAdress } from "../../lib/dk/billede";
import type { Kort, Raknad } from "../../lib/dk/katalog";
import { kr } from "../../lib/dk/pris";
import { useKurv } from "./kurv";
import { NamnText } from "../namn-text";

export function Passer({ raknad }: { raknad: Raknad }) {
  const { setAaben } = useKurv();
  const id = [...new Set(raknad.rader.filter((r) => r.adress).map((r) => r.v))].sort().join(",");
  const [svar, setSvar] = useState<{ id: string; kort: Kort[] }>({ id: "", kort: [] });
  useEffect(() => {
    if (!id) return;
    const stop = new AbortController();
    fetch(`/api/passer?id=${id}`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((kort: Kort[]) => setSvar({ id, kort }))
      .catch(() => {});
    return () => stop.abort();
  }, [id]);
  // Mens nye forslag hentes, bliver de gamle stående, så listen ikke hopper.
  const kort = id ? svar.kort.filter((k) => !id.includes(k.id)) : [];
  if (!kort.length) return null;
  return (
    <div className="cart-recos">
      <h2 className="cart-recos-head">Passer godt til</h2>
      {kort.map((k) => (
        <Link className="cart-reco" key={k.id} href={`/produkt/${k.adress}`} prefetch={false} onClick={() => setAaben(false)}>
          {k.bild ? <Image className="cart-reco-img" src={bildAdress(k.bild)} alt="" width={48} height={48} sizes="48px" /> : <span className="cart-reco-img" />}
          <span className="cart-reco-info">
            <span className="cart-reco-name"><NamnText text={k.namn} /></span>
            <span className="cart-reco-price">
              {k.fran ? "Fra " : ""}
              {kr(k.pris)}
            </span>
          </span>
          <span className="cart-reco-arr" aria-hidden="true">
            →
          </span>
        </Link>
      ))}
    </div>
  );
}
