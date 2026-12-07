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

/** Rubriken "Egenskaper" som h2–h4, eller som ett stycke med bara fet text. */
const EGENSKAPER = /<(h[2-4])\b[^>]*>\s*(?:<[^>]+>\s*)*egenskaper\s*:?\s*(?:<\/[^>]+>\s*)*<\/\1>|<p\b[^>]*>\s*<(strong|b)\b[^>]*>\s*egenskaper\s*:?\s*<\/\2>\s*<\/p>/i;

/**
 * Upp till `antal` punkter ur listan under rubriken "Egenskaper", ordagrant
 * (taggarna bort, tecknen avkodade). Bara den första listan efter rubriken och
 * före nästa rubrik räknas. Tom lista när rubriken eller listan saknas.
 */
export function forstaEgenskaper(html: string, antal = 4): string[] {
  const s = html || "";
  const rubrik = EGENSKAPER.exec(s);
  if (!rubrik) return [];
  const efter = s.slice(rubrik.index + rubrik[0].length);
  const nastaRubrik = efter.search(/<h[1-4]\b/i);
  const avsnitt = nastaRubrik >= 0 ? efter.slice(0, nastaRubrik) : efter;
  const lista = /<ul\b[^>]*>([\s\S]*?)<\/ul>/i.exec(avsnitt);
  if (!lista) return [];
  const punkter: string[] = [];
  for (const [, li] of lista[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
    const t = textUr(li);
    if (t) punkter.push(t);
    if (punkter.length >= antal) break;
  }
  return punkter;
}
