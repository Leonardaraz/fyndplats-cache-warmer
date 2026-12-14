// lib/hellmann-source.ts
//
// Hellmann-källan för /sparning och leveranspollen: transportläget för ett
// kollinummer ur Hellmanns publika spårning. Regeln och tolkningen bor i
// lib/hellmann-track.ts (ren och testad). Här bor bara nätet, samma
// uppdelning som lib/gls-source.ts.
//
// Null i alla andra lägen: numret är inget kollinummer, Hellmann känner det
// inte (404), Hellmann svarar inte, eller svaret är ingen sändning. /sparning
// och pollen gör då som förut.
//
// Ett nummer Hellmann inte känner minns i 30 minuter, så att ett SSCC från ett
// annat bolag (PostNord har också sådana) inte frågas hos Hellmann vid varje
// uppslag. Uteblivna svar minns inte: nästa uppslag frågar igen.

import {
  hellmannKollinummer,
  hellmannSokUrl,
  hellmannSvaradeInte,
  tolkaHellmannSvar,
  type HellmannSparning,
} from "./hellmann-track";

const MISS_MS = 30 * 60 * 1000;
const MISS_MAX = 500;
const missar = new Map<string, number>();

function minnMiss(kolli: string): void {
  if (missar.size >= MISS_MAX) for (const k of [...missar.keys()].slice(0, 50)) missar.delete(k);
  missar.set(kolli, Date.now());
}

/**
 * Transportläget för ett kollinummer hos Hellmann, eller null när det inte går
 * att få. Kastar aldrig.
 */
export async function fetchHellmannSparning(sparningsnummer: string): Promise<HellmannSparning | null> {
  const kolli = hellmannKollinummer(sparningsnummer);
  if (!kolli) return null;
  const miss = missar.get(kolli);
  if (miss !== undefined && Date.now() - miss < MISS_MS) return null;
  try {
    const res = await fetch(hellmannSokUrl(kolli), {
      headers: {
        Accept: "application/json",
        "User-Agent": "Fyndplats/1.0 (+https://www.fyndplats.se/sparning)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      if (!hellmannSvaradeInte(res.status)) minnMiss(kolli);
      // 404 är Hellmanns besked för ett nummer de inte känner, och det vanliga.
      if (res.status !== 404) console.warn(`[hellmann] ${kolli}: Hellmann svarade HTTP ${res.status}`);
      return null;
    }
    const sparning = tolkaHellmannSvar(await res.json());
    if (!sparning) {
      minnMiss(kolli);
      console.warn(`[hellmann] ${kolli}: svaret var ingen sändning`);
    }
    return sparning;
  } catch (err) {
    console.warn(`[hellmann] ${kolli}: föll: ${err instanceof Error ? err.name : "fel"}`);
    return null;
  }
}
