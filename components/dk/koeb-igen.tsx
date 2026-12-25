"use client";
// Lægger varerne fra en tidligere ordre i kurven. Prisen og lageret er dem, der gælder nu.
import type { Korgrad } from "../../lib/dk/katalog";
import { useKurv } from "./kurv";

export function KoebIgen({ linjer, navn }: { linjer: Korgrad[]; navn?: string }) {
  const { kop, laeg } = useKurv();
  if (!kop) return null;
  return (
    <button type="button" className="btn btn-ghost" aria-label={navn ? `Køb varerne i ordre ${navn} igen` : undefined} onClick={() => linjer.forEach((l) => laeg(l.v, l.t, l.n))}>
      Køb igen
    </button>
  );
}
