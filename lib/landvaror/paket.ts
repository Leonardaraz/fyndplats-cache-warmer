// Paketets vikt och längsta sida, ur varans tabell. Butiken avgör med dem om varan
// kan returneras som vanligt paket, och vad kunden annars får räkna med att betala.
// Ren modul.
//
// Paketets egna mått används som de är. Saknas de räknas de ur varans egna mått i tabellen,
// och därefter ur den korta texten, med marginal för kartongen. Ett mått som inte går att läsa utelämnas: då säger butiken
// vad som gäller för en stor vara, i stället för att påstå något om just den här.

export interface Paket {
  kg?: number;
  cm?: number;
}

const KARTONG_VIKT = 1.15;
const KARTONG_CM = 10;
/** Längre än så är varan rullad, hopfälld eller i delar, och måttet säger inget om paketet. */
const ORIMLIG_CM = 300;

const PAKETVIKT = /^(pakkens vægt|vægt med (pakke|emballage)|fragtvægt)/i;
const VARUVIKT = /^((total |samlet )?(netto)?vægt|produktets vægt|produktvægt)( i alt| til sættet|, hele sættet)?(,? \(?(inklusive|med) [^)]*tilbehør\)?)?$/i;
const PAKETMATT = /^(pakkens mål|pakkestørrelse)/i;
const HOPFALLT = /foldet sammen|sammenfoldet/i;
const VARUMATT = /^(mål|produktmål|produktstørrelse|størrelse|samlede mål|udvendige mål|længde|total længde|længde i alt)( \([^)]*\))?$/i;

/** Varor som rullas eller viks ihop: längden utbredd är inte paketets. Det som står efter "med" eller "til" räknas inte. */
const RULLAS = /(strop|stropper|rem|remme|reb|slange|slanger|kabel|kabler|wire|kæde|kæder|dug|duge|tæppe|tæpper|folie|bånd|gardin|gardiner|net|overtræk|presenning|lærred|måtte|måtter|liner)$/i;
const rullas = (namn: string) => namn.split(/,| med | til | i | på /)[0].split(" ").some((o) => RULLAS.test(o));

const tal = (s: string) => parseFloat(s.replace(/[ .](?=\d{3})/g, "").replace(",", "."));
const avrunda = (n: number) => Math.round(n * 10) / 10;
const utanParentes = (s: string) => s.replace(/\([^)]*\)/g, " ");

function kilo(s: string): number {
  const v = [...utanParentes(s).matchAll(/(\d+(?:,\d+)?) ?(kg|g)\b/g)].map((m) => (m[2] === "g" ? tal(m[1]) / 1000 : tal(m[1])));
  return v.length ? Math.max(...v) : NaN;
}

/** Längsta sidan i centimeter. Enheten efter det sista talet gäller också talen före det. */
function langst(s: string, utanEnhet = 0): number {
  const m = [...utanParentes(s).matchAll(/(\d{1,3}(?: \d{3})+|\d+(?:,\d+)?) ?(mm|cm|m|tommer|"|fod|kg|g|liter)?(?![a-zæøå])/g)];
  const FAKTOR: Record<string, number> = { mm: 0.1, cm: 1, m: 100 };
  let enhet: string | undefined;
  const v: number[] = [];
  for (const x of m.reverse()) {
    enhet = x[2] ?? enhet;
    const f = enhet ? (FAKTOR[enhet] ?? NaN) : utanEnhet || NaN;
    if (Number.isFinite(f)) v.push(tal(x[1]) * f);
  }
  return v.length ? Math.max(...v) : NaN;
}

const forsta = (mal: readonly (readonly [string, string])[], re: RegExp, las: (s: string) => number) =>
  mal.filter(([k]) => re.test(k)).map(([, v]) => las(v)).filter(Number.isFinite).reduce((a, b) => Math.max(a, b), -Infinity);

/** "vejer 5 kg", men inte "vejer 5 kg hver": då är det en del av varan. */
const textvikt = (s: string) => forsta([["", (/\bvejer (?:cirka |kun )?\d+(?:,\d+)? k?g\b(?! (?:hver|stykket|pr\.))/.exec(s) ?? [""])[0]]], /^/, kilo);

export function paketAv(mal: readonly (readonly [string, string])[], intro = "", namn = ""): Paket {
  const eget = { kg: forsta(mal, PAKETVIKT, kilo), cm: forsta(mal, PAKETMATT, (s) => langst(s, 1)) };
  const hop = forsta(mal, HOPFALLT, langst);
  const [vikt, matt] = [forsta(mal, VARUVIKT, kilo), Number.isFinite(hop) ? hop : forsta(mal, VARUMATT, langst)];
  const vara = { kg: Number.isFinite(vikt) ? vikt : textvikt(intro), cm: Number.isFinite(matt) ? matt : langst(intro) };
  const kg = Number.isFinite(eget.kg) ? eget.kg : vara.kg * KARTONG_VIKT;
  const cm = Number.isFinite(eget.cm) ? eget.cm : rullas(namn) ? NaN : vara.cm + KARTONG_CM;
  return { ...(Number.isFinite(kg) && kg > 0 ? { kg: avrunda(kg) } : {}), ...(Number.isFinite(cm) && cm > 0 && cm <= ORIMLIG_CM ? { cm: avrunda(cm) } : {}) };
}
