// Teksten, som kunden ser den: et tal må ikke stå alene sidst på linjen med enheden på den
// næste. Ren modul, også til browseren. Tallene selv rettes i rens.ts, når rækken læses.

import { hartMellanslag } from "../hart-mellanslag.ts";

const EFTER = "kr\\.|stk\\.?|tommer?|timer?|minutter|dage?|hverdage|uger?|måneder?|år|personer|voksne|børn|dele|fod|watt|pladser|hylder|skuffer|trin|varer|gange";
const ENHEDER = new RegExp(`(\\d) (?=(?:${EFTER})(?![\\wæøå]))`, "g");
const DATO = /(\d)\. (?=(?:januar|februar|marts|april|maj|juni|juli|august|september|oktober|november|december)(?![\wæøå]))/g;
/** "Momsnr. SE…" og "org.nr. 559282-3164". */
const NUMMER = /(nr\.) (?=[\dA-Z])/g;
/** "(L × D × H)": bogstaverne siger intet hver for sig. */
const BOGSTAVER = /\((?:[LBDHØ](?: × )?){2,4}\)/g;

/** Hårde mellemrum i løbende tekst. Kun udseendet: det, der går til Google, er som det er skrevet. */
export function daTekst(s: string): string {
  return hartMellanslag(s).replace(ENHEDER, "$1\u00a0").replace(DATO, "$1.\u00a0").replace(NUMMER, "$1\u00a0").replace(BOGSTAVER, (m) => m.replaceAll(" ", "\u00a0"));
}
/** Afsnit på en enkelt kort sætning er en liste og ikke brødtekst. */
const KORT_AFSNIT = 70;
export const erKort = (stycken: readonly (readonly [string, string])[] | undefined): boolean =>
  Boolean(stycken?.length) && stycken!.every(([, a]) => a.length <= KORT_AFSNIT);
