// En Wix-samling speglad i serverns minne: allt läses en gång, sedan bara det som ändrats.
//
// ☠️ INTE NEXTS DATACACHE. En sparad läsning (`unstable_cache`, `fetch` med märken) för över
// sin tid och sina märken till varje sida som använder den. Alla sidor använder katalogen, så
// 60 sekunder på en inställning gjorde varje sida en minut gammal, och ETT ändrat pris fick
// alla sidor att byggas om vid nästa besök (uppmätt 2026-12-25). Varje bygge kostar.
//
// Ren modul: vad som läses, och hur, kommer utifrån (data.ts).

export type Rad = Record<string, unknown>;
export interface Kalla {
  /** Hela samlingen. */
  alle: () => Promise<Rad[]>;
  /** Raderna som ändrats sedan dess. */
  siden: (ms: number) => Promise<Rad[]>;
}
export interface Spegelbild {
  /** Ändras aldrig efteråt: en ny läsning ger en ny karta. */
  rader: ReadonlyMap<string, Rad>;
  /** Byts när en rad ändrats. Samma version: samma rader. */
  version: number;
  /** Wix svarade inte, och raderna är från läsningen före. */
  gammel: boolean;
}

const MIN = 60_000;
/** Klockorna går olika, och Wix är inte alltid ikapp i samma sekund. */
const OVERLAPP = 2 * MIN;
/** Så ofta läses allt om. En borttagen rad syns inte bland de ändrade. */
const HELT = 360 * MIN;
/** Så länge väntar nästa försök när Wix inte svarade. */
const PAUS = 30_000;
/** Så länge ges samma fel när den allra första läsningen föll. Den har då redan försökt i tolv
 *  sekunder, och sidans huvud och sidan själv frågar var för sig: utan det väntade kunden dubbelt. */
const EFTER_FEL = 5_000;

export function spejl(kalla: Kalla, { friskMs, nu = Date.now }: { friskMs: number; nu?: () => number }): (frisk?: boolean) => Promise<Spegelbild> {
  let bild: Spegelbild | null = null;
  let helt = 0;
  let senast = 0;
  let nasta = 0;
  let igang: Promise<void> | null = null;
  let fel: { e: unknown; till: number } | null = null;

  async function las(): Promise<void> {
    const start = nu();
    try {
      if (!bild || start - helt >= HELT) {
        const alle = await kalla.alle();
        bild = { rader: new Map(alle.map((r) => [String(r._id), r] as const)), version: (bild?.version ?? 0) + 1, gammel: false };
        helt = start;
      } else {
        const { rader, version } = bild;
        const andrade = (await kalla.siden(senast - OVERLAPP)).filter((r) => JSON.stringify(rader.get(String(r._id))) !== JSON.stringify(r));
        bild = andrade.length ? { rader: new Map([...rader, ...andrade.map((r) => [String(r._id), r] as const)]), version: version + 1, gammel: false } : { rader, version, gammel: false };
      }
      senast = start;
      nasta = start + friskMs;
    } catch (e) {
      if (!bild) {
        fel = { e, till: nu() + EFTER_FEL };
        throw e;
      }
      bild = { ...bild, gammel: true };
      nasta = start + PAUS;
    }
  }

  return async (frisk = false) => {
    if (!frisk && !bild && fel && nu() < fel.till) throw fel.e;
    if (frisk || !bild || nu() >= nasta) await (igang ??= las().finally(() => (igang = null)));
    return bild!;
  };
}
