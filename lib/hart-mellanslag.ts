// Hårda mellanslag i löptext, så att ett tal aldrig delas mellan två rader: "5 / 000 kr",
// "212 / cm", "3– / 6 arbetsdagar", "+46 73 663 / 09 90" (granskningen 2027-01-01).
//
// Bara utseendet: texten görs om där den ritas. Den som går till Google, till ett mejl eller
// sparas ska stå som den är skriven. En hel sida: hartNod i lib/hart-nod.ts.

const ENHET = "kr|km/h|mm/s|cm|mm|km|m²|m³|m|kg|g|dl|cl|ml|liter|lux|lumen|kWh|Wh|kW|W|V|Ah|A|MHz|Hz|K|Nm|bar|hk|tum|ton|°C|°|%|st|delar|personer|kronor|(?:minuter|timmar|dagar|arbetsdagar|veckor|månader|år)s?";
/** "1000 kr" i en mall bredvid "1 000 kr" i en annan: på sidan står beloppet på ett sätt. */
const HOPSKRIVET = /(^|[^\d.,:\u00a0 ]|[^\d][ \u00a0])(\d{1,3})(\d{3}) kr(?![\wåäöÅÄÖ])/g;
const TUSENTAL = /(\d) (?=\d{3}(?![\wåäöÅÄÖ]))/g;
const TAL_ENHET = new RegExp(`(\\d) (?=(?:${ENHET})(?![\\wåäöÅÄÖ]))`, "g");
/** "11 januari" och "mån 11". */
const DATUM = /(\d) (?=(?:januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december|jan|feb|aug|sept?|okt|nov|dec)(?![\wåäöÅÄÖ]))/g;
const VECKODAG = /(^|[^\wåäöÅÄÖ])(mån|tis|ons|tors|fre|lör|sön) (?=\d)/gi;
const TELEFON = /\+46[\d ]+\d/g;
/** Ett osynligt tecken som förbjuder radbrytning (word joiner). Utan det bryts raden efter
 *  tankstrecket i "3–6". */
const INTERVALL = /(\d)–(?=\d)/g;
/** "183 × 98 cm". Ett längre mått får brytas, men bara efter gångertecknet. */
const GANGER = /\d[\d.,]*(?: [×x] \d[\d.,]*)+(?: (?:cm|mm|m|tum)(?![\wåäöÅÄÖ]))?/g;
const LANGSTA_MATT = 20;
const ORD_FORE_TAL = /(^|[^\wåäöÅÄÖ])(dag|punkt|kl\.?|ø) (?=\d)/gi;

/** "140 x 91 cm" i ett namn bredvid "140 × 91 cm" i ett annat. Bara ett x som står fritt mellan
 *  två tal: "4x4" är ingen storlek. */
export const gangertecken = (text: string): string => text.replace(/(\d) x (?=\d)/g, "$1 × ");

/** "e-postadress" och "EU-lager" bröts efter strecket. Tecknet syns inte och förbjuder
 *  brytningen. Bara de här orden: ett sökord som "LED-belysning" ska stå som det är skrivet. */
const KORT_FORLED = /(^|[^\wåäöÅÄÖ])([eE]|EU|IP)-(?=[a-zåäö]{3})/g;

export function hartMellanslag(rad: string): string {
  // Svenska skrivs med kort tankstreck. En del varutexter har ett långt.
  const text = gangertecken(rad.replaceAll(" — ", " – ").replace(KORT_FORLED, "$1$2-\u2060"));
  if (!/\d/.test(text)) return text;
  return text
    .replace(TELEFON, (n) => n.replaceAll(" ", "\u00a0"))
    .replace(GANGER, (m) => (m.length <= LANGSTA_MATT ? m.replaceAll(" ", "\u00a0") : m.replace(/ ([×x]) /g, "\u00a0$1 ")))
    .replace(HOPSKRIVET, "$1$2 $3 kr")
    .replace(TUSENTAL, "$1\u00a0")
    .replace(TAL_ENHET, "$1\u00a0")
    .replace(DATUM, "$1\u00a0")
    .replace(VECKODAG, "$1$2\u00a0")
    .replace(INTERVALL, "$1–\u2060")
    .replace(ORD_FORE_TAL, "$1$2\u00a0");
}

/** Samma sak i en html-text: taggarna och innehållet i script och style rörs inte. */
export function hartHtml(html: string): string {
  return html.replace(/<(script|style)\b[\s\S]*?<\/\1>|<[^>]*>|[^<]+/gi, (del) => (del[0] === "<" ? del : hartMellanslag(del)));
}
