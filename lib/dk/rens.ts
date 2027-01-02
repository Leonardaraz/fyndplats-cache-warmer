// Varernes tekst og tal, rettet når rækken læses. Ren modul, og kun til serveren.
//
// Teksterne er skrevet efter producentens tal, og dem er der to slags fejl i, som kun ses på
// siden: "457x305x356 mm" ved siden af "457 × 305 × 356 mm", og amerikanske pund og grader.
//
// ☠️ IKKE I BROWSEREN. Mønstrene i enheder.ts har et bagudblik, og Safari før 16.4 kan ikke læse
// en fil med sådan et. Derfor ligger daTekst, som browseren bruger, for sig selv i tekst.ts.
// Bevogtes af lib/tidsgrans-signal.test.ts.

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
