// Sökningen i en egen tråd (Web Worker). Sökfilen läses och registret byggs här, så att
// skrivandet i fältet aldrig väntar på det, inte heller på en äldre telefon.
//
// In: { nr, q, max }. Ut: { nr, svar } eller { nr, fejl: true }. När bilderna har kommit
// skickas det senaste svaret en gång till, nu med bilder.

import { byggSokindex } from "../../lib/dk/sok";
import { lasBilder, lasSoegefil } from "../../lib/dk/soegefil";
import { forslagFor, type Forslag, type Soegekilde } from "../../lib/dk/soegesvar";

export type Spoergsmaal = { nr: number; q: string; max: number };
export type Svar = { nr: number; svar: Forslag } | { nr: number; fejl: true };

const traad = self as unknown as { onmessage: ((e: MessageEvent<Spoergsmaal>) => void) | null; postMessage: (s: Svar) => void };

let kilde: Promise<Soegekilde> | null = null;
let sidste: Spoergsmaal | null = null;

async function hent(): Promise<Soegekilde> {
  const r = await fetch("/api/soegefil", { signal: AbortSignal.timeout?.(20_000) });
  if (!r.ok || !r.body) throw new Error(String(r.status));
  // Första raden räcker för att söka. Bilderna kommer efter, i samma svar.
  const laeser = r.body.getReader();
  const afkod = new TextDecoder();
  let tekst = "";
  let brud = -1;
  for (;;) {
    const { done, value } = await laeser.read();
    const fra = tekst.length;
    tekst += done ? afkod.decode() : afkod.decode(value, { stream: true });
    brud = tekst.indexOf("\n", fra);
    if (brud >= 0 || done) break;
  }
  const fil = lasSoegefil(brud < 0 ? tekst : tekst.slice(0, brud));
  if (!fil) throw new Error("form");
  const k: Soegekilde = { index: byggSokindex(fil.poster, fil.kategorier), vare: (id) => fil.vare(Number(id)) };
  let rest = brud < 0 ? "" : tekst.slice(brud + 1);
  void (async () => {
    for (let b = await laeser.read(); !b.done; b = await laeser.read()) rest += afkod.decode(b.value, { stream: true });
    if (lasBilder(fil, rest) && sidste) traad.postMessage({ nr: sidste.nr, svar: forslagFor(k, sidste.q, sidste.max) });
  })().catch(() => undefined);
  return k;
}

traad.onmessage = async ({ data }) => {
  sidste = data;
  try {
    const k = await (kilde ??= hent());
    // Medan filen hämtades hann kunden skriva mer: bara den sista frågan besvaras.
    if (sidste.nr === data.nr) traad.postMessage({ nr: data.nr, svar: forslagFor(k, data.q, data.max) });
  } catch {
    // Ett tappat nät får inte bli kvar: nästa fråga försöker igen.
    kilde = null;
    traad.postMessage({ nr: data.nr, fejl: true });
  }
};
