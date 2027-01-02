"use client";
import Link from "next/link";
import { useEffect } from "react";
import { laesKurvlink } from "../../lib/dk/kurvlink";
import { Kurvikon, Kurvrader, Kurvsum, useKurv } from "./kurv";
import { Kurvtryghed, type Tryghed } from "./kurvtryghed";
import { Passer } from "./passer";
import { RetligGaranti } from "./retlig-garanti";
import { Tomt } from "./tomt";

export function Kurvside(tryghed: Tryghed) {
  const { rader, raknad, fejl, opdater, saet } = useKurv();
  // Linket i påmindelsen lægger varerne tilbage. Det, der allerede ligger der, bliver.
  useEffect(() => {
    const fra = laesKurvlink(location.hash);
    if (fra.length === 0) return;
    history.replaceState(history.state, "", "/kurv");
    for (const l of fra) saet(l.v, l.t, Math.max(l.n, rader.find((r) => r.v === l.v && r.t === l.t)?.n ?? 0));
  }, [rader, saet]);
  useEffect(() => {
    void opdater();
  }, [rader, opdater]);
  return (
    <>
      <h1 className="dk-h1">Din kurv</h1>
      {fejl && (
        <p className="drawer-fel" role="alert">
          {fejl}
        </p>
      )}
      {rader.length === 0 ? (
        <Tomt ikon={<Kurvikon />} titel="Din kurv er tom">
          Det, du lægger i kurven, ligger her, også næste gang du kommer.
        </Tomt>
      ) : (
        raknad && (
          <>
            <Kurvrader raknad={raknad} />
            <div className="dk-kurvside-sum">
              <Kurvsum raknad={raknad} />
              {raknad.antal > 0 && (
                <Link className="buy dk-buy" href="/kasse">
                  Til kassen
                </Link>
              )}
              <Kurvtryghed {...tryghed} />
              <RetligGaranti />
            </div>
            <Passer raknad={raknad} />
          </>
        )
      )}
    </>
  );
}
