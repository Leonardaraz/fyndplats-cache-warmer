"use client";
// Lægger varerne fra en tidligere ordre i kurven. Prisen og lageret er dem, der gælder nu.
import type { Korgrad } from "../../lib/dk/katalog";
import { useKurv } from "./kurv";

export function KoebIgen({ linjer, navn, klasse = "btn btn-ghost" }: { linjer: Korgrad[]; navn?: string; klasse?: string }) {
  const { kop, laeg } = useKurv();
  if (!kop) return null;
  return (
    <button type="button" className={klasse} aria-label={navn ? `Køb igen: ordre ${navn}` : undefined} onClick={() => linjer.forEach((l) => laeg(l.v, l.t, l.n))}>
      Køb igen
    </button>
  );
}
