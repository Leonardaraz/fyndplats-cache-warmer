"use client";
// Varukortets två bilder. På en pekskärm sveper man till nästa och prickarna visar var man
// är; med mus byter bilden. Samma klasser som i Sverige (components/card-gallery.tsx).
//
// Den andra bilden läggs in först när kunden rört sidan (components/kort-andra-bild.tsx),
// annars läser Google den som en bild på den här sidan.

import Image from "next/image";
import { useState } from "react";
import { KortAndraBild } from "../kort-andra-bild";

export function Kortbilleder({ billede, naeste, bredde, forst }: { billede: string; naeste?: string; bredde: string; forst: boolean }) {
  const [paaNaeste, setPaaNaeste] = useState(false);
  return (
    <>
      <div className={naeste ? "pimg-track pimg-track-swipe" : "pimg-track"} onScroll={naeste ? ({ currentTarget: r }) => setPaaNaeste(r.scrollLeft > r.clientWidth / 2) : undefined}>
        <div className="pimg-slide">
          <Image className="pimg-main dk-kort-bild" src={billede} alt="" fill sizes={bredde} priority={forst} />
        </div>
        {naeste && (
          <div className="pimg-slide">
            <KortAndraBild src={naeste} sizes={bredde} />
          </div>
        )}
      </div>
      {naeste && (
        <div className="pimg-dots" aria-hidden="true">
          <span className={paaNaeste ? "" : "on"} />
          <span className={paaNaeste ? "on" : ""} />
        </div>
      )}
    </>
  );
}
