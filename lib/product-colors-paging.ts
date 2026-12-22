// Färgfacetten visade aldrig en enda färg. Produktionen loggade
// "[wix] färgval hämtade: 0 produkter har minst en färg" (2026-09-24), och
// felet låg i urvalet, inte i tolkningen.
//
// Frågan var ofiltrerad, gick nyast först och slutade efter 12 sidor, alltså
// vid de 1 200 senast skapade produkterna. Uppmätt mot skarpa V3 samma dag:
// katalogen har 6 067 produkter och 239 av dem har optioner. De 5 100 nyaste
// har NOLL, eftersom Aosom-varor har en variant och ingen option. Alla
// produkter med en färg att visa låg bakom sidtaket.
//
// Frågan filtrerar nu på `options.id` och får alla 239 på tre sidor. Uppmätt
// åt båda hållen: ett ofiltrerat svep över hela katalogen hittade samma 239,
// och filtret missade ingen av dem.
//
// Filtret skickas bara på FÖRSTA sidan. Markören bär frågan själv: sidorna
// två och tre med bara markören gav 100 och 39 produkter, alla med optioner.
// Filter plus markör svarar 400 INVALID_CURSOR ("Sort or filter can not be
// specified together with cursor"), uppmätt på products/query. Det är samma
// form som inventory-items/query, categories/query och products/search.
//
// Alla sidor eller ingen: ett fel på sida två ger fel antal i facetten, och
// det ser friskt ut. Därför kastar hämtningen i stället för att lämna ifrån sig
// en halv karta. Anroparen fångar felet och visar ingen facett alls.
//
// EN SIDA FÖRSÖKS OM INNAN DEN FÄLLER ALLT (2026-10-29). Frågan är nu 13 sidor
// (1 224 produkter med optioner), och produktionen loggade 8 fel på sex timmar,
// alla "HTTP 503 på sida 11–13", mot cirka 100 lyckade hämtningar. Varje fel
// tömde färgfiltret och kortens färgbilder: katalogen hämtas en gång per
// instans och räknas inte som degraderad när färgerna saknas, så felet levde
// hela instansens livstid och i varje sida den byggde. Nu försöks en sida om
// efter 0,5 och 2 sekunder på 429, 5xx och nätfel, samma steg som
// varianthämtningen till Google-flödet (fetchAllVariantsRaw i lib/products.ts).
// En annan 4xx (till exempel 400 INVALID_CURSOR) är inget tillfälligt fel och
// kastar direkt.

export const FARGVAL_FILTER = { "options.id": { $exists: true } };

/**
 * Sidor om 100. Katalogen har 1 999 produkter med optioner (2026-12-22), mot
 * 1 224 den 29 oktober. Bara en rundgångsspärr: 200 sidor är 20 000 produkter.
 */
export const FARGVAL_SIDTAK = 200;

/** Väntan före varje nytt försök på samma sida. Tre försök per sida. */
export const FARGVAL_OMFORSOK_MS = [500, 2_000];

const vantaMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export type FargvalSvar = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

type FargvalSida<O> = {
  products?: { id?: string; options?: O }[];
  pagingMetadata?: { hasNext?: boolean; cursors?: { next?: string } };
};

/** Kroppen till products/query: filtret på första sidan, sedan bara markören. */
export function fargvalKropp(cursor?: string) {
  return cursor
    ? { query: { cursorPaging: { limit: 100, cursor } } }
    : { query: { filter: FARGVAL_FILTER, cursorPaging: { limit: 100 } } };
}

export async function hamtaFargval<O>(
  post: (kropp: unknown) => Promise<FargvalSvar>,
  tolka: (options: O | undefined) => string[],
  sidtak: number = FARGVAL_SIDTAK,
  /** Valfri: läser mer ur samma svar (färgbilderna) utan en andra hämtning. */
  ocksa?: (id: string, options: O | undefined) => void,
  /** Pausen före ett nytt försök. Testerna byter ut den mot en som inte väntar. */
  vanta: (ms: number) => Promise<void> = vantaMs,
): Promise<{ farger: Map<string, string[]>; medOptioner: number; omforsok: number }> {
  const farger = new Map<string, string[]>();
  let medOptioner = 0;
  let omforsok = 0;
  let cursor: string | undefined;
  for (let sida = 1; ; sida++) {
    if (sida > sidtak) {
      throw new Error(
        `färgfrågan har fler än ${sidtak} sidor (${medOptioner} produkter med optioner hittills) — visar hellre ingen facett än fel antal`,
      );
    }
    const kropp = fargvalKropp(cursor);
    let res: FargvalSvar | null = null;
    let fel = "";
    for (let forsok = 0; ; forsok++) {
      try {
        res = await post(kropp);
        if (res.ok) break;
        fel = `HTTP ${res.status}`;
        if (res.status !== 429 && res.status < 500) break;
      } catch (e) {
        res = null;
        fel = `nätfel (${(e as Error).message})`;
      }
      if (forsok >= FARGVAL_OMFORSOK_MS.length) break;
      omforsok++;
      await vanta(FARGVAL_OMFORSOK_MS[forsok]);
    }
    if (!res?.ok) {
      throw new Error(`färgfrågan svarade ${fel} på sida ${sida} — visar hellre ingen facett än fel antal`);
    }
    const data = (await res.json()) as FargvalSida<O> | null;
    for (const p of data?.products || []) {
      if (!p?.id) continue;
      medOptioner++;
      const nycklar = tolka(p.options);
      if (nycklar.length) farger.set(p.id, nycklar);
      ocksa?.(p.id, p.options);
    }
    cursor = data?.pagingMetadata?.cursors?.next || undefined;
    if (!cursor || !data?.pagingMetadata?.hasNext) break;
  }
  return { farger, medOptioner, omforsok };
}
