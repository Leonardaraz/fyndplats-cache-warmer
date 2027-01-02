// Vägen från sökrutan till sökningen. Frågan går till tråden (soege-arbejder.ts), och till
// /api/soeg när den inte svarar: en gammal webbläsare, eller en fil som inte kom.
// Sidans alla sökrutor delar tråden, och den startas först när någon rör en av dem.

import type { Forslag } from "../../lib/dk/soegesvar";
import type { Svar } from "./soege-arbejder";

type Modtager = (f: Forslag | null) => void;
let traad: Worker | null | undefined;
let naeste = 0;
const venter = new Map<number, { q: string; max: number; modtag: Modtager }>();

function hentTraad(): Worker | null {
  if (traad !== undefined) return traad;
  try {
    traad = new Worker(new URL("./soege-arbejder.ts", import.meta.url), { type: "module" });
    traad.onmessage = ({ data }: MessageEvent<Svar>) => {
      const v = venter.get(data.nr);
      if (!v) return;
      if ("svar" in data) v.modtag(data.svar);
      else reserve(data.nr);
    };
    traad.onerror = () => {
      traad?.terminate();
      traad = null;
      for (const nr of venter.keys()) reserve(nr);
    };
  } catch {
    traad = null;
  }
  return traad;
}

function reserve(nr: number): void {
  const v = venter.get(nr);
  if (!v) return;
  fetch(`/api/soeg?max=${v.max}&q=${encodeURIComponent(v.q)}`)
    .then((r) => (r.ok ? (r.json() as Promise<Forslag>) : null))
    .catch(() => null)
    .then((f) => venter.has(nr) && v.modtag(f));
}

/** Startar hämtningen innan kunden hunnit skriva: pekaren eller fingret är på väg. */
export const varmSoegning = (): void => {
  if (traad === undefined) hentTraad()?.postMessage({ nr: -1, q: "", max: 1 });
};

/** Frågar, och svarar med hur man slutar vänta. Svaret kan komma två gånger: utan bilder och med. */
export function spoerg(q: string, max: number, modtag: Modtager): () => void {
  const nr = naeste++;
  venter.set(nr, { q, max, modtag });
  const t = hentTraad();
  // Utan tråd går varje bokstav över nätet: vänta tills kunden stannar upp.
  const ur = t ? undefined : setTimeout(() => reserve(nr), 140);
  t?.postMessage({ nr, q, max });
  return () => {
    clearTimeout(ur);
    venter.delete(nr);
  };
}
