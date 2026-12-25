"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Kurvrader, Kurvsum, useKurv } from "./kurv";
import { Passer } from "./passer";
import { RetligGaranti } from "./retlig-garanti";

export function Kurvside() {
  const { rader, raknad, fejl, opdater } = useKurv();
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
        <>
          <p>Din kurv er tom.</p>
          <p>
            <Link className="btn btn-primary" href="/">
              Find varer
            </Link>
          </p>
        </>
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
              <RetligGaranti />
            </div>
            <Passer raknad={raknad} />
          </>
        )
      )}
    </>
  );
}
