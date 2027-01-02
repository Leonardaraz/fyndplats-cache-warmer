// Tal og enheder i varernes tekster, som en dansk kunde læser dem. Ren modul.
//
// Producenterne skriver "35 gallon", "500 psi" og "4–10 CFM", og tusinder står både "2200",
// "2 200" og "2.200". Her bliver det liter, bar og m³/t, og tusinder skrives på én måde.

type Slags = "volumen" | "flow" | "tryk" | "fart" | "vaegt" | "moment";

/** Enhed → [slags, faktor til liter, l/min, bar, km/t, kg eller Nm]. Længste navn først. */
const AMERIKANSKE: [string, Slags, number][] = [
  [String.raw`ft[.·-]? ?lbs?`, "moment", 1.3558],
  [String.raw`in[.·-] ?lbs?`, "moment", 0.11298],
  [String.raw`gallons?(?: pr\. minut| i minuttet|\/min)`, "flow", 3.7854],
  [String.raw`gallons?(?: pr\. time| i timen|\/[ht])`, "flow", 3.7854 / 60],
  [String.raw`(?:US |amerikanske )?gallons?`, "volumen", 3.7854],
  ["GPM|gpm", "flow", 3.7854],
  ["CFM|cfm", "flow", 28.3168],
  ["psi|PSI", "tryk", 0.0689476],
  ["mph", "fart", 1.60934],
  ["lbs?|pund", "vaegt", 0.453592],
];
const METRISKE: [string, Slags, number][] = [
  [String.raw`(?:m³|kubikmeter)(?: i minuttet| pr\. minut|\/min)`, "flow", 1000],
  [String.raw`(?:m³|kubikmeter)(?: i timen| pr\. time|\/[ht])`, "flow", 1000 / 60],
  [String.raw`(?:liter|[lL])(?: i minuttet| pr\. minut|\/min)`, "flow", 1],
  [String.raw`(?:liter|[lL])(?: i timen| pr\. time|\/[ht])`, "flow", 1 / 60],
  ["m³", "volumen", 1000],
  ["ml", "volumen", 0.001],
  ["liter|[lL]", "volumen", 1],
  ["bar", "tryk", 1],
  ["MPa|Mpa", "tryk", 10],
  ["[kK]Pa", "tryk", 0.01],
  [String.raw`km\/[th]`, "fart", 1],
  [String.raw`m\/s`, "fart", 3.6],
  ["kg", "vaegt", 1],
  ["g", "vaegt", 0.001],
  ["tons?|[tT]", "vaegt", 1000],
  ["Nm", "moment", 1],
];

const SLUT = String.raw`(?![\wæøå/])`;
const ET_TAL = String.raw`\d{1,3}(?:[  ]\d{3})+(?!\d)|\d+(?:[.,]\d+)*`;
/** "87 til 116", "0–300", "3 og 5", "20, 32, 44 og 55". */
const TALLENE = String.raw`(?:(?:${ET_TAL})(?:, (?:${ET_TAL}))+ (?:og|eller) (?:${ET_TAL})|(?:${ET_TAL})(?:(?: ?[–-] ?| til | og | eller )(?:${ET_TAL}))?)`;
const navne = (l: [string, Slags, number][]) => l.map(([n]) => `(?:${n})`).join("|");
const AMERIKANSK = new RegExp(String.raw`(?<![\d.,/])(${TALLENE})[  -]?(${navne(AMERIKANSKE)})${SLUT}`);
const METRISK = String.raw`((?:ca\. |cirka )?)(${TALLENE})[  ]?(${navne(METRISKE)})${SLUT}`;
const FOER = new RegExp(String.raw`(?<![\d.,])${METRISK}( \(|, | \/ |\/| og | eller )$`);
const EFTER = new RegExp(String.raw`^( \(|, | \/ |\/| og | eller )${METRISK}`);

const tal = (s: string) => Number((/^\d{1,3}(?:[.  ]\d{3})+$/.test(s) ? s.replace(/[.  ]/g, "") : s).replace(",", "."));
const alle = (s: string) => [...s.matchAll(new RegExp(ET_TAL, "g"))].map((m) => tal(m[0]));
const find = (l: [string, Slags, number][], navn: string) => l.find(([n]) => new RegExp(`^(?:${n})$`).test(navn))!;
const naer = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.12 * Math.max(a, b), 0.06);
const ens = (a: number[], b: number[]) => (a.length === b.length ? a.every((x, i) => naer(x, b[i])) : naer(a.at(-1)!, b.at(-1)!));
const skriv = (n: number) => (n >= 10 || n === 0 ? String(Math.round(n)) : n.toFixed(n >= 0.1 ? 1 : 2).replace(/0+$/, "").replace(/\.$/, "")).replace(".", ",");

const findes = (s: string, slags: Slags) => METRISKE.some(([n, art]) => art === slags && new RegExp(String.raw`\d[  ]?(?:${n})${SLUT}`).test(s));
const GRADER = String.raw`(?:[Mm]inus |[±−–-])?(?:${ET_TAL})`;
/** Står °C ved siden af, er det nok. Ellers regnes der om, og minus hører kun til det første tal. */
const celsius = (s: string) =>
  s
    .replace(/(°C) \((?:minus |[±−–-])?[^()°]*°F\)/g, "$1")
    .replace(new RegExp(String.raw`(${GRADER})(?: ?°F)?(?:(?: til | ?[–-] ?)${GRADER})? ?°F \(([^()]*°C[^()]*)\)`, "g"), (_, f: string, c: string) =>
      /^M/.test(f) ? c.charAt(0).toUpperCase() + c.slice(1) : c,
    )
    .replace(new RegExp(String.raw`([−–-]?)(${TALLENE}) ?°F\b`, "g"), (_, minus: string, t: string) => {
      let i = 0;
      return `${t.replace(new RegExp(ET_TAL, "g"), (n) => String(Math.round(((tal(n) * (minus && i++ === 0 ? -1 : 1) - 32) * 5) / 9)).replace("-", "−"))} °C`;
    });

/** Omregnet til dansk enhed. CFM er luftforbrug i l/min på værktøj og m³ i timen på ventilatorer. */
function omregn(tallene: string, slags: Slags, faktor: number, navn: string): string {
  const store = Math.max(...alle(tallene));
  const [f, enhed] =
    slags === "flow" && /^cfm$/i.test(navn) && store >= 20
      ? [1.69901, "m³/t"]
      : [faktor, { volumen: "liter", flow: "l/min", tryk: "bar", fart: "km/t", vaegt: "kg", moment: "Nm" }[slags]];
  return `${tallene.replace(new RegExp(ET_TAL, "g"), (t) => skriv(tal(t) * f))} ${enhed}`;
}

/**
 * Amerikanske enheder bliver til danske. Står det danske tal allerede ved siden af, bliver det
 * amerikanske fjernet, og ellers regnes der om.
 */
export function metrisk(s: string): string {
  let ud = (s.includes("°F") ? celsius(s) : s).replace(/(\d[  ]?)HP(?![\w/])/g, "$1hk");
  for (let i = 0; i < 20; i++) {
    const m = AMERIKANSK.exec(ud);
    if (!m) return ud;
    const [, slags, faktor] = find(AMERIKANSKE, m[2]);
    const vaerdier = alle(m[1]).map((n) => n * faktor);
    const foer = ud.slice(0, m.index);
    const efter = ud.slice(m.index + m[0].length);
    const nabo = (fund: RegExpExecArray | null, t: number, e: number) => {
      if (!fund) return false;
      const [, art, f] = find(METRISKE, fund[e]);
      const sammeSlags = art === slags || [art, slags].sort().join() === "flow,volumen";
      return sammeSlags && ens(alle(fund[t]).map((n) => n * f), vaerdier);
    };
    const a = FOER.exec(foer);
    const b = EFTER.exec(efter);
    if (nabo(a, 2, 3)) {
      const tegn = a![4];
      if (tegn !== " (") ud = foer.slice(0, -tegn.length) + efter;
      else if (efter.startsWith(")")) ud = foer.slice(0, -2) + efter.slice(1);
      else ud = foer + efter.replace(/^(?:, | \/ |\/)/, "");
    } else if (nabo(b, 3, 4)) {
      const rest = efter.slice(b![1].length);
      ud = foer + (b![1] === " (" ? rest.replace(")", "") : rest);
    } else if (/\((?:mindst |højst |ca\. |cirka )?$/.test(foer) && efter.startsWith(")") && findes(foer, slags)) {
      // "25 kg ±3 % (18 lbs)": det danske tal står der allerede, og parentesen siger ikke mere.
      ud = foer.replace(/ ?\([^()]*$/, "") + efter.slice(1);
    } else ud = `${foer}${omregn(m[1], slags, faktor, m[2])}${efter}`;
  }
  return ud;
}

const LED = String.raw`(?:[HBLDØ] ?)?(?:${ET_TAL})(?:[–-](?:${ET_TAL}))?`;
const MAAL = String.raw`(?<![\d.,/×x])(${LED}(?: ?[x×] ?${LED})*)`;
const MM: Record<string, number> = { mm: 1, cm: 10, m: 1000 };
const ligeStore = (a: string, b: string, enhed: string) => {
  const [x, y] = [alle(a).map((n) => n * 25.4), alle(b).map((n) => n * MM[enhed])];
  return x.length === y.length && ens(x, y);
};
/** Hjul og skærme er 8,5 eller 24 tommer. "47,2 tommer" er et mål i mm, som er regnet om. */
const omregnet = (a: string) => / ?[x×] ?/.test(a) || alle(a).some((n) => (n * 2) % 1 !== 0);
const TOMMER_SAA_MM = new RegExp(String.raw`${MAAL} tommer?(?: ± ?(?:${ET_TAL}) tommer?)?( ?\/ ?| \((?:ca\. )?)(${LED}(?: ?[x×] ?${LED})*) ?(mm|cm|m)(?![\wæøå])(\)?)`, "g");
const MM_SAA_TOMMER = new RegExp(String.raw`${MAAL} ?(mm|cm|m) ?\/ ?(${LED}(?: ?[x×] ?${LED})*) tommer?(?![\wæøå])`, "g");
/** "380 til 1000 mm (15 til 39,4 tommer)". */
const I_PARENTES = new RegExp(String.raw`(mm|cm|m) \((?:cirka |ca\. )?(?=[^()]*\d,\d)(?:${ET_TAL}|[HBLDØ]|[–/×x-]| |til|og|eller)+ tommer?\)`, "g");
/** "22 × 30 til 36 × 72 tommer": enheden gælder begge. */
const FRA_TIL_TOMMER = new RegExp(String.raw`(?<![\d.,/×x])(${LED}(?: ?[x×] ?${LED})+)( (?:til|og|eller) (?:${LED})(?: ?[x×] ?${LED})+ tommer)(?![\wæøå])`, "g");
const KUN_TOMMER = new RegExp(String.raw`(?<!\((?:cirka |ca\. )?)${MAAL} tommer?(?![\wæøå]| fod)`, "g");

/**
 * Tommer bliver stående, hvor en dansk kunde selv siger tommer: skærme, klinger, rør og gevind.
 * Et mål i mm ved siden af er nok alene, og en flade eller en kasse kun i tommer bliver til cm.
 */
export function tommer(s: string): string {
  if (!s.includes("tomme")) return s;
  return s
    .replace(I_PARENTES, "$1")
    .replace(TOMMER_SAA_MM, (hele: string, a: string, tegn: string, b: string, enhed: string, slut: string) =>
      omregnet(a) && ligeStore(a, b, enhed) && (tegn.includes("(") ? slut : true) ? `${b} ${enhed}${tegn.includes("(") ? "" : slut}` : hele,
    )
    .replace(MM_SAA_TOMMER, (hele: string, a: string, enhed: string, b: string) => (omregnet(b) && ligeStore(b, a, enhed) ? `${a} ${enhed}` : hele))
    .replace(FRA_TIL_TOMMER, "$1 tommer$2")
    .replace(KUN_TOMMER, (hele: string, a: string) => {
      const led = a.split(/ ?[x×] ?/);
      if (led.length < 2 || (led.length === 2 && alle(a).some((n) => n < 10))) return hele;
      return `${led.map((l) => l.replace(new RegExp(ET_TAL, "g"), (n) => skriv(tal(n) * 2.54))).join(" × ")} cm`;
    });
}

/** Fire cifre står uden punktum foran de her, som i varenavnene: "1200 W", "1400 mm", "3000 K". */
const UDEN = String.raw`mm|cm|W|K|VA|V|Hz|mAh|ml|N|A|g|omdr[\wæøå]*|[ori]\/min|l\/h|l\/t|l\/min|m³\/[ht]|k[Pp]a|BTU`;
const MED = "kg|tons?|liter|l|Nm|lumen|lm|timer|lodder|kWh|Wh|stk|m²|m³";
const TUSIND = String.raw`\d{1,3}(?:[  ]\d{3})+(?![  ]?\d)|\d{1,3}(?:\.\d{3})+(?!\d)|\d+(?:,\d+)?`;
const KAEDE = new RegExp(
  String.raw`(?<![\d.,]|\d[  ])(?:${TUSIND})(?:(?: ?[–/×-] ?|, | og | til | eller )(?:${TUSIND}))*(?:[  ]?(?:(${UDEN})|(${MED}))(?![\wæøå/]))?`,
  "g",
);
const punktum = (n: string) => n.replace(/\B(?=(?:\d{3})+$)/g, ".");

/** Tusinder på én måde: "2.200 kg", "30.000 timer" og "1400 mm". Aldrig med mellemrum. */
export function tusinder(s: string): string {
  if (!/\d{4}|\d[  .]\d{3}/.test(s)) return s;
  return s.replace(KAEDE, (hele, uden: string | undefined, med: string | undefined) => {
    const enhed = uden ?? med ?? "";
    const krop = enhed ? hele.slice(0, hele.length - enhed.length) : hele;
    const rene = [...krop.matchAll(new RegExp(TUSIND, "g"))].map((m) => m[0].replace(/[.  ]/g, ""));
    const lange = med !== undefined || rene.some((n) => /^\d{5,}$/.test(n));
    return (
      krop.replace(new RegExp(TUSIND, "g"), (n) => {
        const ren = n.replace(/[.  ]/g, "");
        if (!/^\d{4,}$/.test(ren)) return n;
        if (enhed) return lange ? punktum(ren) : ren;
        return /[  ]/.test(n) ? punktum(ren) : n;
      }) + enhed
    );
  });
}
