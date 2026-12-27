// lib/sok-index.ts
//
// Sökfilen (/api/sokfil, förut /api/search-index), hämtad en gång per sidbesök och delad av
// sidhuvudets sökruta (components/searchbox.tsx) och kontaktformulärets
// produktväljare (components/kontakt-produkt.tsx). Utbrutet ur searchbox.tsx
// 2026-11-07, med skälen kvar nedan. Rankningen av förslagen: lib/sok-rankning.ts.

import { lasKategoriRad, lasSokexempel, type SokKat } from "./sok-begrepp";
import { taEmotSokfil, type ForradIFil } from "./sok-fil";
import { tidsgransSignal } from "./tidsgrans-signal";

// o = slutsåld (sätts bara på slutsålda produkter, se /api/search-index).
// k = varans kategorier, som platser i kategoritabellen (lib/sok-begrepp.ts).
// x = varans namnnycklar: jämförelsesajtens namn på varan, som enkelriktade
//     summor (lib/search.ts, namnnyckel). Bara på de rader som har några.
export type SokTraff = { n: string; s: string; i: string; p: string; o?: 1; k?: number[]; x?: string[] };

/** Kortare sökningar än så rankas inte (sidhuvudet visar populära, formuläret ingenting). */
export const KORTASTE_SOKNING = 2;

// ☠️ INGEN SÖKMOTOR HÄR (2026-11-19). Den här modulen laddas med sidhuvudet på
// varje sida, och rankningen (lib/search.ts, 18 kB minifierat, 7,6 kB gzip)
// behövs först när någon rör sökrutan. Rankningen av förslagen ligger därför
// i lib/sok-rankning.ts, som sökrutan hämtar vid avsikt tillsammans med
// indexet. Importera aldrig ./search härifrån: då är den tillbaka på varje sida.

// Module-level cache so the header + mobile SearchBox share ONE fetch of the index.
//
// HÄMTNINGEN STARTAR PÅ AVSIKT, INTE PÅ FOKUS. Förr kallades laddaSokIndex() först
// i onFocus, och onFocus väntade in svaret innan listan öppnades — så hela
// nätverksrundan låg mellan tryckningen och första förslaget. Uppmätt i
// produktion 2026-08-28: 0,29–0,92 s bara för /api/search-index, som dessutom
// aldrig CDN-cachades (se huvudet i rutten). Det är den paus Leonard beskrev.
//
// Nu startar hämtningen redan på pointerenter/touchstart — händelser som fyrar
// FÖRE focus — så indexet oftast ligger i `cache` när fokus väl kommer och
// listan kan öppnas direkt. Kostar ingenting för den som aldrig går nära rutan.
let cache: SokTraff[] | null = null;
let inflight: Promise<SokTraff[] | null> | null = null;
// Kategoritabellen, som står sist i indexet (app/api/search-index/route.ts).
// Tom för ett index utan den: sökningen söker då bara i namnen.
let kategorier: readonly SokKat[] = [];
// Den tomma rutans sökexempel, som står i samma rad. Tom för ett index utan dem.
let exempel: readonly string[] = [];
// Ordförrådet som servern räknat (lib/sok-fil.ts). null för den äldre filen:
// då byggs det ur namnen, som förut.
let forrad: ForradIFil | null = null;
// Löftet om bilderna, och de som vill rita om när de kommit.
let bilder: Promise<boolean> = Promise.resolve(true);
const lyssnare = new Set<() => void>();

// ETT MISSLYCKANDE FICK INTE BLI PERMANENT. Förr satte .catch() inflight till
// ett löst löfte om [] — och eftersom `cache` bara sätts i lyckade fallet var
// `inflight` kvar som icke-null för alltid. En enda skakig hämtning på mobilen
// dödade alltså sökrutan för hela sidbesöket: varje nytt anrop fick tillbaka
// samma tomma lista, utan att någonsin försöka igen. Det är den "ibland buggar
// den"-symptom Leonard rapporterade 2026-08-29.
//
// Nu nollställs inflight vid fel, så nästa tangenttryck gör ett nytt försök.
//
// TIMEOUT, av samma skäl. fetch utan gräns kan hänga i minuter på ett dåligt
// mobilnät, och await:et i onType/onFocus hänger med — panelen förblir tom
// utan att någonsin ge upp.
//
// ☠️ 6 s RÄCKTE INTE, OCH ETT FEL SÅG UT SOM "INGA TRÄFFAR" (2026-10-14).
// Indexet har vuxit till 4 184 produkter, 1,08 MB JSON och 270 kB över nätet.
// Uppmätt på en långsam mobilanslutning: 5,9 s. Med gränsen på 6 s avbröts det
// mitt i, löftet löstes med en tom lista, och panelen sa "Inga produkter
// matchade 'uppresningsfåtölj'" om en vara vi har 33 av (Leonards "det
// buggade"). Nu är gränsen 20 s, ett fel svarar null i stället för [], och
// panelen erbjuder sökningen på /sok, som inte behöver indexet, både medan vi
// väntar och när hämtningen fallit.
const TIMEOUT_MS = 20_000;
export function laddaSokIndex(): Promise<SokTraff[] | null> {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetch("/api/sokfil", { signal: tidsgransSignal(TIMEOUT_MS) })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        // Raderna kommer så snart sökningen går att göra; bilderna fylls på i dem strax efter.
        return taEmotSokfil(r, (klart) => {
          bilder = klart;
          void klart.then(() => { for (const f of [...lyssnare]) f(); });
        });
      })
      .then((fil) => {
        if (!fil) throw new Error("form");
        kategorier = fil.kat;
        exempel = fil.exempel;
        forrad = fil.forrad;
        cache = fil.rader;
        return fil.rader;
      })
      .catch(gamlaFilen)
      .catch(() => {
        inflight = null; // låt nästa anrop försöka igen
        return null; // ett fel, inte en tom katalog
      });
  }
  return inflight;
}

/**
 * Den äldre filen (/api/search-index), när den nya inte går att läsa: en flik
 * som är nyare än servern den pratar med (en deploy som backats). Ett avbrutet
 * eller tappat nät är inget skäl att hämta 1 MB till.
 */
function gamlaFilen(fel: unknown): Promise<SokTraff[]> {
  if (!(fel instanceof Error) || !/^(?:404|form)$/.test(fel.message)) throw fel;
  return fetch("/api/search-index", { signal: tidsgransSignal(TIMEOUT_MS) })
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((d: SokTraff[]) => {
        // Sista raden är kategoritabellen, ingen vara: den lyfts ur.
        const tabell = Array.isArray(d) && d.length > 0 ? lasKategoriRad(d[d.length - 1]) : null;
        if (tabell) {
          exempel = lasSokexempel(d[d.length - 1]);
          d.pop();
          kategorier = tabell;
        }
        cache = d;
        return d;
      });
}

/**
 * Bilderna i sökfilen kommer efter raderna (lib/sok-fil.ts). Den som ritar rader
 * ur indexet ritar om när de är framme. Svarar med hur man slutar lyssna.
 */
export function narSokbilderna(f: () => void): () => void {
  lyssnare.add(f);
  return () => { lyssnare.delete(f); };
}

/** Indexet när också bilderna är framme (eller har fallit): för den som visar en vara och inte ritar om. */
export async function laddaSokIndexMedBilder(): Promise<SokTraff[] | null> {
  const idx = await laddaSokIndex();
  await bilder;
  return idx;
}

/** Ordförrådet som kom med sökfilen, eller null när det får byggas ur namnen. */
export function sokForradHamtat(): ForradIFil | null {
  return forrad;
}

/** Indexet om det redan är hämtat, annars null. Hämtar inget. */
export function sokIndexHamtat(): SokTraff[] | null {
  return cache;
}

/** Sökexemplen ur det hämtade indexet. Tom tills indexet är hämtat, och för ett index utan dem. */
export function sokExempelHamtade(): readonly string[] {
  return exempel;
}

/** Kategoritabellen ur det hämtade indexet. Tom tills indexet är hämtat, och för ett index utan tabell. */
export function sokKategorierHamtade(): readonly SokKat[] {
  return kategorier;
}
