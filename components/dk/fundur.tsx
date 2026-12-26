"use client";
// Hvornår prisen på et af dagens fund falder igen. Siden er gemt, så uret går i browseren,
// og når prisen er faldet, hentes siden på ny.
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { fundTider } from "../../lib/dk/fund";

const TAKT = 10_000;
const abonner = (nyt: () => void) => {
  const t = setInterval(nyt, TAKT);
  return () => clearInterval(t);
};
const omMinutter = (ms: number) => {
  const min = Math.max(1, Math.ceil(ms / 60_000));
  return min >= 60 ? "om en time" : min === 1 ? "om 1 minut" : `om ${min} minutter`;
};

export function Fundur({ naeste, til }: { naeste?: number; til: number }) {
  const router = useRouter();
  const nu = useSyncExternalStore(abonner, () => Math.floor(Date.now() / TAKT) * TAKT, () => null);
  const frist = naeste ?? til;
  const passeret = nu !== null && nu >= frist;
  useEffect(() => {
    if (!passeret) return;
    // Siden bygges om et par minutter efter faldet. Derefter viser den den nye tid.
    const t = setInterval(() => router.refresh(), 45_000);
    return () => clearInterval(t);
  }, [passeret, router]);
  if (passeret) return <>Ny pris om et øjeblik.</>;
  return (
    <>
      {naeste ? `Prisen falder igen kl. ${fundTider(naeste)}` : `Laveste pris i dag. Slutter kl. ${fundTider(til)}`}
      {nu !== null && `, ${omMinutter(frist - nu)}`}
      {naeste ? ", hvis ingen køber før." : "."}
    </>
  );
}
