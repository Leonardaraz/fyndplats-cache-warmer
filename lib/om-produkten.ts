// "Om produkten" och nyckelfakta på produktsidan (Leonard 2026-12-06).
//
// Beskrivningens första stycke syns, och resten ligger bakom "Läs mer" som
// fäller ut. Ingen text ändras eller tas bort: resten står kvar i sidans HTML
// (dold med hidden), så Google och sökningen i sidan läser den som förut.
//
// Nyckelfakta-rutan vid priset visar de fyra första punkterna under
// "Egenskaper", ordagrant. Finns ingen sådan lista visas ingen ruta.
//
// Ren modul utan importer: node --test kör den direkt.

/** Block som kan innehålla ett stycke. Ett stycke inuti dem är inte på
 *  toppnivå, och där delas aldrig: halva taggen hamnade annars på var sida. */
const BEHALLARE = new Set(["div", "section", "article", "ul", "ol", "table", "blockquote", "details", "figure"]);

/**
 * Beskrivningen delad efter första stycket på toppnivå. `forsta` är allt fram
 * till och med första `</p>` (en rubrik före den följer med), `resten` allt
 * efter. Saknas ett stycke på toppnivå, eller är resten tom, står hela texten i
 * `forsta` och `resten` är tom: då visas ingen "Läs mer".
 */
export function delaBeskrivning(html: string): { forsta: string; resten: string } {
  const s = html || "";
  const tagg = /<(\/?)([a-z][a-z0-9]*)\b[^>]*?(\/?)>/gi;
  let djup = 0;
  let m: RegExpExecArray | null;
  while ((m = tagg.exec(s)) !== null) {
    const stang = m[1] === "/";
    const namn = m[2].toLowerCase();
    if (m[3] === "/") continue;
    if (BEHALLARE.has(namn)) {
      djup += stang ? -1 : 1;
      if (djup < 0) djup = 0;
      continue;
    }
    if (stang && namn === "p" && djup === 0) {
      const slut = m.index + m[0].length;
      const resten = s.slice(slut);
      if (!synligText(resten)) break;
      return { forsta: s.slice(0, slut), resten };
    }
  }
  return { forsta: s, resten: "" };
}

const ENTITETER: Record<string, string> = {
  amp: "&", nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", times: "×", ndash: "–", mdash: "—",
  ouml: "ö", auml: "ä", aring: "å", Ouml: "Ö", Auml: "Ä", Aring: "Å", eacute: "é", deg: "°",
};

function avkoda(s: string): string {
  return s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (hel, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : hel;
    }
    return ENTITETER[e] ?? hel;
  });
}

const textUr = (html: string) => avkoda(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const synligText = (html: string) => textUr(html).length > 0;

/** Fet stil: `<strong>`, `<b>` eller en tagg med font-weight bold eller 600–900.
 *  Wix-redigeraren skriver fet text som `<span style="font-weight: 700">`. */
const FET = /<(?:strong|b)\b|font-weight\s*:\s*(?:bold|[6-9]00)\b/i;

/** Rubriken "Egenskaper" som h2–h6. */
const EGENSKAPER_H = /<(h[2-6])\b[^>]*>\s*(?:<[^>]+>\s*)*egenskaper\s*:?\s*(?:<\/[^>]+>\s*)*<\/\1>/i;
/** Ett stycke med bara ordet "Egenskaper" inuti taggar. Räknas när en av taggarna är fet. */
const EGENSKAPER_P = /<p\b[^>]*>\s*((?:<[a-z][^>]*>\s*)+)egenskaper\s*:?\s*(?:<\/[a-z][a-z0-9]*>\s*)+<\/p>/gi;
/** Ett stycke där hela texten är en enda fet bit: en rubrik i form av ett stycke. */
const FET_STYCKE = /<p\b[^>]*>\s*((?:<[a-z][^>]*>\s*)+)[^<]+(?:<\/[a-z][a-z0-9]*>\s*)+<\/p>/gi;

function forstaFeta(re: RegExp, s: string): { index: number; langd: number } | null {
  for (const m of s.matchAll(re)) if (FET.test(m[1])) return { index: m.index ?? 0, langd: m[0].length };
  return null;
}

/**
 * Upp till `antal` punkter ur listan under rubriken "Egenskaper", ordagrant
 * (taggarna bort, tecknen avkodade). Bara den första listan efter rubriken
 * räknas, och bara om den kommer före nästa rubrik (h1–h6 eller ett stycke med
 * bara fet text). Tom lista när rubriken eller listan saknas.
 *
 * ☠️ Rubriken kan vara fet på tre sätt: `<strong>`, `<b>` och Wix-redigerarens
 * `<span style="font-weight: 700">`. Det sista missades förut, och rutan saknades
 * på 6 av 150 slumpvisa produktsidor på www fast listan fanns (2026-12-07).
 */
export function forstaEgenskaper(html: string, antal = 4): string[] {
  const s = html || "";
  const h = EGENSKAPER_H.exec(s);
  const p = forstaFeta(EGENSKAPER_P, s);
  const rubrik = h && (!p || h.index <= p.index) ? { index: h.index, langd: h[0].length } : p;
  if (!rubrik) return [];
  const efter = s.slice(rubrik.index + rubrik.langd);
  const lista = /<ul\b[^>]*>([\s\S]*?)<\/ul>/i.exec(efter);
  if (!lista) return [];
  const fore = efter.slice(0, lista.index);
  if (/<h[1-6]\b/i.test(fore) || forstaFeta(FET_STYCKE, fore)) return [];
  const punkter: string[] = [];
  for (const [, li] of lista[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
    const t = textUr(li);
    if (t) punkter.push(t);
    if (punkter.length >= antal) break;
  }
  return punkter;
}
