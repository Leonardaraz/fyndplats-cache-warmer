// Bredden og højden til billedet med målelinjer, læst i varens egen tabel. Ren modul.
//
// ☠️ Er det ikke sikkert, hvilket tal der er højden, eller om tallene gælder hele varen,
// tegnes der ingenting. Tabellen står der altid.

const MAAL = /^(?:mål|produktmål|samlede mål|udvendige mål|udvendigt mål|mål i alt|produktstørrelse)(?:\s*\(|$)/i;
const TAL = String.raw`\d+(?:[.,]\d+)?`;
const DEL = String.raw`([a-zøæå]*)\s*(${TAL})(?:\s*(?:–|-|til)\s*(${TAL}))?\s*(?:mm|cm|m)?`;
const TRE = new RegExp(String.raw`^${DEL}\s*[×x]\s*${DEL}\s*[×x]\s*${DEL}\s*(?:\(([^)]*)\))?\.?$`, "i");
const FAKTOR = { mm: 0.1, cm: 1, m: 100 } as const;

const tal = (s: string) => Number(s.replace(",", "."));
const vis = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const erHoejde = (s: string) => /^h(?:øjde)?$/i.test(s.trim());
const forklaring = (s: string | undefined): string[] => {
  const d = (s ?? "").split(/\s*[×x]\s*/).map((x) => x.trim());
  return d.length === 3 && d.every((x) => /^(?:[bdhl]|bredde|dybde|højde|længde)$/i.test(x)) ? d : [];
};

export interface Skitsemaal {
  etikett: string;
  text: string;
  cm: number;
}
export interface Skitse {
  forsta: Skitsemaal;
  andra: Skitsemaal;
  hojd: Skitsemaal;
}

export function skitse(mal: readonly [string, string][]): Skitse | null {
  const raekke = mal.find(([k, v]) => MAAL.test(k.trim()) && /\d/.test(v));
  if (!raekke) return null;
  const [navn, vaerdi] = raekke;
  const m = TRE.exec(vaerdi.trim());
  const enhed = /\d\s*(mm|cm|m)\b/i.exec(vaerdi)?.[1].toLowerCase() as keyof typeof FAKTOR | undefined;
  if (!m || !enhed) return null;
  const dele = [0, 1, 2].map((i) => {
    const [a, b] = [m[i * 3 + 2], m[i * 3 + 3]].map((x) => (x ? tal(x) * FAKTOR[enhed] : undefined));
    return { bogstav: m[i * 3 + 1], cm: b === undefined ? a! : (a! + b) / 2, text: `${vis(a!)}${b === undefined ? "" : `–${vis(b)}`} cm` };
  });
  const bogstaver = dele.map((d) => d.bogstav);
  // Står der andet end bogstaverne for bredde, dybde, højde og længde, er det ikke de tre mål.
  const ord = bogstaver.some(Boolean) ? forklaring(bogstaver.join("×")) : forklaring(/\(([^)]*)\)/.exec(navn)?.[1]).concat(forklaring(m[10])).slice(0, 3);
  if (bogstaver.some(Boolean) && !ord.length) return null;
  const h = ord.length ? ord.findIndex(erHoejde) : 2;
  if (h < 0) return null;
  const [forsta, andra] = dele.filter((_, i) => i !== h);
  const til = ({ text, cm }: { text: string; cm: number }, etikett: string) => ({ etikett, text, cm });
  return { forsta: til(forsta, "Bredde"), andra: til(andra, "Dybde"), hojd: til(dele[h], "Højde") };
}

/** Viser hovedbilledet én hel vare i én størrelse? */
export const kanTegnes = (navn: string, valg: readonly string[]): boolean =>
  !/sæt\b|\b\d+\s*(?:stk|dele)\b|fodskammel|\bmed (?:to|tre|fire|fem|seks|\d+) (?:\p{L}+ )?(?:stole|bænke|skamler|taburetter)\b/iu.test(navn) && valg.every((v) => /^(?:farve|mønster)$/i.test(v));
