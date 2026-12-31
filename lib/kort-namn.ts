// Produktkortets namn i två delar (Leonard 2026-12-30, design nummer 1): vad
// varan är står fett, måtten och detaljerna i grått under. Förut stod hela
// namnet i samma vikt, i upp till fyra rader.
//
// Bara utseendet delas. Delarna är namnet tecken för tecken, skiljetecknet
// också: hjärtat läser varans namn ur kortet (components/wishlist.tsx), och
// länkens text är det Google läser om varan.

/** Så kort får första delen aldrig vara: "Viltvagn" ensamt säger för lite. */
const MINSTA_RUBRIK = 12;
/** Ett kommatecken med mellanslag efter, eller ett streck med mellanslag på
 *  båda sidor. "56,8 liter" och "220–265 cm" är inga skiljetecken. */
const SKILJETECKEN = /\s*,\s+(?=\S)|\s+[–—-]\s+(?=\S)/g;
/** Utan skiljetecken: vad varan är före "med", vad den har efter. */
const FORE_MED = /\s+(?=med\s+\S)/g;

export type KortNamn = { rubrik: string; skilje: string; detalj: string };

/** "(30, 35 och 40 cm)": ett skiljetecken inne i en parentes delar inget. */
const iParentes = (fore: string) => fore.lastIndexOf("(") > fore.lastIndexOf(")");

/** Texten i delar. Två sorters ord behöver hjälp när namnet bryts:
 *
 *  - `ihop`: ett tal med bindestreck ("2-i-1", "4-pack", "130-168") ska stå på
 *    en rad. Webbläsaren får annars bryta efter varje bindestreck.
 *  - `avstava`: ett ord på sjutton tecken eller fler kan vara bredare än kortet
 *    på en telefon. Det blir en egen ruta, och avstavas bara när det är det.
 *
 *  ☠️ Ingen lookbehind i uttrycket: Safari före 16.4 kan det inte, och då hade
 *  hela sidan stannat. */
export type NamnDel = { text: string; sort: "" | "ihop" | "avstava" };
export function radDelar(text: string): NamnDel[] {
  const ut: NamnDel[] = [];
  let fran = 0;
  for (const m of text.matchAll(/(^|[\s-])(\d+-\S{1,12}|[^\s-]{17,})(?=[\s-]|$)/g)) {
    const start = m.index + m[1].length;
    if (start > fran) ut.push({ text: text.slice(fran, start), sort: "" });
    ut.push({ text: m[2], sort: /^\d/.test(m[2]) ? "ihop" : "avstava" });
    fran = start + m[2].length;
  }
  if (fran < text.length || !ut.length) ut.push({ text: text.slice(fran), sort: "" });
  return ut;
}

export function delaNamn(namn: string): KortNamn {
  for (const monster of [SKILJETECKEN, FORE_MED]) {
    for (const m of namn.matchAll(monster)) {
      if (m.index < MINSTA_RUBRIK || iParentes(namn.slice(0, m.index))) continue;
      const slut = m.index + m[0].length;
      return { rubrik: namn.slice(0, m.index), skilje: m[0], detalj: namn.slice(slut) };
    }
  }
  return { rubrik: namn, skilje: "", detalj: "" };
}
