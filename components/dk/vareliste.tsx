"use client";
// Listan på kategorisidan och söksidan: sortering och "Vis flere". Alla kort finns i
// sidans data, och de första ritas av servern.

import { useMemo, useState } from "react";
import type { Kort } from "../../lib/dk/katalog";
import { Varekort } from "./varekort";

const PER_SIDE = 48;
type Orden = "anbefalet" | "billigst" | "dyrest";
const SORTERING: Record<Orden, string> = { anbefalet: "Anbefalet", billigst: "Laveste pris", dyrest: "Højeste pris" };

export function Vareliste({ kort }: { kort: Kort[] }) {
  const [orden, setOrden] = useState<Orden>("anbefalet");
  const [antal, setAntal] = useState(PER_SIDE);
  const lista = useMemo(() => {
    if (orden === "anbefalet") return kort;
    // De utsålda står sist oavsett sortering.
    return [...kort].sort((a, b) => Number(b.iLager) - Number(a.iLager) || (orden === "billigst" ? a.pris - b.pris : b.pris - a.pris));
  }, [kort, orden]);
  return (
    <>
      <div className="shopbar">
        <span className="shopcount">{kort.length === 1 ? "1 vare" : `${kort.length} varer`}</span>
        {kort.length > 2 && (
          <label className="sortsel shopbar-sort">
            <span>Sortér</span>
            <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
              {Object.entries(SORTERING).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="prodgrid listgrid">
        {lista.slice(0, antal).map((k, i) => (
          <Varekort key={k.id} k={k} forst={i < 2} />
        ))}
      </div>
      {antal < lista.length && (
        <div className="dk-flere">
          <button type="button" className="btn btn-ghost" onClick={() => setAntal(antal + PER_SIDE)}>
            Vis flere varer
          </button>
        </div>
      )}
    </>
  );
}
