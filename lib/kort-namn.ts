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

/** Ett mått: "212 cm", "62–82 cm", "72 × 60 cm", "13 km/h". Bara måttenheter: "3 med"
 *  är inget mått, och enheten ska följas av mellanslag, skiljetecken eller slut. */
const TAL = "(?:\\d{1,3}(?: \\d{3})+|\\d+(?:[.,/]\\d+)?)";
const ENHET = "(?:km\\/h|mm\\/s|m\\/s|l\\/min|cm|mm|km|m²|m³|m|kg|g|dl|cl|ml|liter|l|L|kWh|Wh|kW|W|V|Ah|A|MHz|Hz|Nm|bar|PSI|MPa|hk|tum|ton|lm|°C|°|%|st|delar|personer)";
const MATT = `(?:${TAL}\\s?[×x]\\s?)*${TAL}(?:[–-]${TAL})?\\s${ENHET}`;
const DELAS = new RegExp(`(^|[\\s(-])(?:(${MATT})(?=[\\s,.;:)–-]|$)|(\\d+-\\S{1,12}|[A-Za-zÅÄÖåäö]{1,3}-[a-zåäö]{2,10}(?=[\\s,.;:)]|$)|[^\\s-]{17,})(?=[\\s,.;:)-]|$))`, "g");
/** Ett längre mått kan vara bredare än kortet på en smal telefon. */
const LANGSTA_MATT = 16;

/** Texten i delar. Tre sorters ord behöver hjälp när namnet bryts:
 *
 *  - `ihop`: ett tal med bindestreck ("2-i-1", "4-pack", "130-168") ska stå på
 *    en rad. Webbläsaren får annars bryta efter varje bindestreck.
 *  - `ihop`: ett mått bryts inte mellan talet och enheten ("212 / cm"). Ett långt
 *    ("103 × 43 × 162,5 cm") får brytas efter ett gångertecken.
 *  - `ihop`: ett kort förled står kvar hos sitt ord ("X-rygg", "LED-list").
 *  - `avstava`: ett ord på sjutton tecken eller fler kan vara bredare än kortet
 *    på en telefon. Det blir en egen ruta, och avstavas bara när det är det.
 *
 *  ☠️ Ingen lookbehind i uttrycket: Safari före 16.4 kan det inte, och då hade
 *  hela sidan stannat. */
export type NamnDel = { text: string; sort: "" | "ihop" | "avstava" };
export function radDelar(text: string): NamnDel[] {
  const ut: NamnDel[] = [];
  let fran = 0;
  for (const m of text.matchAll(DELAS)) {
    let start = m.index + m[1].length;
    const slut = start + (m[2] ?? m[3]).length;
    if (m[2] && m[2].length > LANGSTA_MATT) {
      const sista = Math.max(m[2].lastIndexOf("×"), m[2].lastIndexOf("x"));
      if (sista >= 0) start += sista + (/\s/.test(m[2][sista + 1]) ? 2 : 1);
    }
    if (start > fran) ut.push({ text: text.slice(fran, start), sort: "" });
    ut.push({ text: text.slice(start, slut), sort: m[2] || m[3].includes("-") ? "ihop" : "avstava" });
    fran = slut;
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
