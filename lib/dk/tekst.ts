// Varernes tekst og tal, som kunden ser dem. Ren modul.
//
// Teksterne er skrevet efter producentens tal, og dem er der tre slags fejl i, som kun ses på
// siden: "457x305x356 mm" ved siden af "457 × 305 × 356 mm", amerikanske pund og grader i
// parentes, og et tal, der står alene sidst på linjen med enheden på den næste.

import { hartMellanslag } from "../hart-mellanslag.ts";
import { metrisk, tommer, tusinder } from "./enheder.ts";
import type { Varutext } from "./katalog.ts";

const TAL = String.raw`\d+(?:[.,]\d+)?`;
/** "457x305x356" foran en enhed, også når enheden først kommer efter det næste mål. */
const RAEKKE = new RegExp(String.raw`${TAL}(?:x${TAL})+(?:(?:,| og| eller| til) ${TAL}(?:x${TAL})+)*(?= ?(?:cm|mm|m)\b)`, "g");
/** "185cm x 94cm x 150cm". */
const HVER_ENHED = new RegExp(String.raw`(${TAL}) ?(cm|mm|m)((?: ?x ?${TAL} ?\2)+)(?![\wæøå])`, "g");

export function maalTegn(s: string): string {
  if (!/\d ?(?:cm|mm|m)? ?x ?\d/.test(s)) return s;
  return s
    .replace(HVER_ENHED, (_, a: string, enhed: string, resten: string) => `${[a, ...resten.matchAll(new RegExp(TAL, "g"))].join(" × ")} ${enhed}`)
    .replace(RAEKKE, (m) => m.replaceAll("x", " × "));
}

const AMERIKANSK = new RegExp(String.raw`(kg|g|cm|mm|m|l|liter|ml|°C|ton) \((?:cirka |ca\. |maks\. )?[−–-]?${TAL}[^()]*?(?:lbs?|pund|gallons?|°F|fl\.? oz|oz)\.?\)`, "gi");
const TAL_TOMMER = /\((?:cirka |ca\. )?(?:\d+,\d+(?:[–-]\d+(?:,\d+)?)?|[\d.,/]+(?:[–-][\d.,/]+)?(?: × [\d.,/]+(?:[–-][\d.,/]+)?)+) tommer?\)/;
const OMREGNET = new RegExp(String.raw`(cm|mm|m) ${TAL_TOMMER.source}`, "g");
const FOD = new RegExp(String.raw`(cm|mm|m) \(${TAL} fod\)`, "g");

/** Tallene uden de amerikanske omregninger. "(3/8 tomme)" bliver: rør og bolte købes i tommer. */
export function rensMaal(s: string): string {
  let ud = maalTegn(s.replaceAll(" — ", " – "));
  if (ud.includes("("))
    ud = ud
      .replace(AMERIKANSK, "$1")
      .replace(OMREGNET, "$1")
      .replace(FOD, "$1")
      .replace(/(\(\d[\d/]* tommer?) × \d+(?:,\d+)? fod\)/g, "$1)");
  return tusinder(metrisk(tommer(ud))).replace(/(^|[^\d.,/])(1|\d+\/\d+) tommer\b/g, "$1$2 tomme");
}

/** Varens navn og størrelser: samme tal og enheder som i teksten. */
export const rensNavn = (s: string): string => tusinder(metrisk(tommer(maalTegn(s))));

export function rensTekst(t: Varutext): Varutext {
  const par = (l: [string, string][]) => l.map(([a, b]) => [rensMaal(a), rensMaal(b)] as [string, string]);
  return {
    ...t,
    intro: rensMaal(t.intro),
    ...(t.stycken ? { stycken: par(t.stycken) } : {}),
    punkter: t.punkter.map(rensMaal),
    mal: par(t.mal),
    ...(t.skotsel ? { skotsel: rensMaal(t.skotsel) } : {}),
    fragor: par(t.fragor),
    sakerhet: t.sakerhet.map(rensMaal),
  };
}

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
