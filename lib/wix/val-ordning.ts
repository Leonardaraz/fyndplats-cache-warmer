// Ordningen på en options val: från minst till störst (Leonard 2026-12-09).
//
// Butiken visar valen i den ordning Wix har dem. Sammanslagningarna lade
// givarens värde SIST, oavsett storlek, och importen tog familjens ordning
// rakt av, så 2026-12-09 hade 25 publicerade sidor ett val i fel ordning:
// längden 1200, 1000, 800 mm, förpackningen 100, 50, 30 st, storleken
// 58, 25, 32 mm. Kunden såg det största först.
//
// Det här är ren logik utan importer, så den används på samma sätt av importen
// (`deriveOptions` i lib/import/pipeline.ts), av båda sammanslagningarna och av
// omsorteringen av befintliga sidor (lib/wix/valordning-kor.ts).
//
// ☠️ HELLRE ORÖRD ÄN FEL. Ett värde som inte går att läsa säkert ("15 och
// 30 cm", "Metall 40 tum", "4 par, 1–4 kg", "16,4 fot (sidostolpe)") gör att
// HELA optionen lämnas i sin ordning. En option sorteras bara när varje värde
// är ett mått eller ett antal av samma slag och med lika många led.
//
// ☠️ ETT VAL ÄR MINDRE BARA NÄR VARJE LED ÄR LIKA ELLER MINDRE (2026-12-09).
// Första versionen jämförde ytan eller volymen. Mätt mot katalogen samma
// kväll gav det ordningar som såg fel ut för en kund: "1212x610x838,
// 1400x726x864, 1372x737x878 mm" (volymerna skiljer en procent), "40 × 150"
// före "60 × 100 cm" (lika yta), och en rad mattor där 914 × 1219 hamnade före
// 762 × 1524 mm. Nu rättas bara det som är fel för alla: ett val som är större
// i varje led står före ett som är mindre. Två val där det ena är längre och
// det andra bredare går inte att jämföra, och de behåller sin ordning. Längder
// och antal har ett led, så där blir det en vanlig sortering.
//
// Ordningen som byggs är den som ligger närmast den gamla: ta alltid det
// tidigaste valet som inget återstående val är mindre än. En option som redan
// står rätt får exakt samma ordning tillbaka.
//
// Står måttet både i tum och mm ("4 tum / 100 mm", "18x12x14 tum (≈46 × 30 ×
// 36 cm)") räknas det metriska. Färgaxlar sorteras aldrig.

/** Ett värdes storlek: slaget (längd, antal eller rackenheter) och leden, längder i mm. */
export interface Storleksnyckel {
  kategori: "langd" | "antal" | "rack";
  matt: number[];
}

/** Färg- och mönsteraxlar har ingen storleksordning. */
export const FARGAXEL = /färg|colou?r|kulör|mönster/i;

const MM_PER: Record<string, number> = { mm: 1, cm: 10, m: 1000, tum: 25.4, in: 25.4, fot: 304.8, ft: 304.8 };
const METRISKA = new Set(["mm", "cm", "m"]);

const TAL = String.raw`\d+(?:[.,]\d+)?`;
/** Ett mått med ett, två eller tre led och en enhet: "3352 mm", "2,44 x 3,05 m", "18x12x14 tum". */
const LANGD = new RegExp(
  String.raw`(${TAL})(?:\s*x\s*(${TAL}))?(?:\s*x\s*(${TAL}))?\s*(mm|cm|m|tum|in|fot|ft)(?![a-zåäö0-9])`,
  "g",
);
/** Ett antal: "100 st", "6-pack", "2 pack", "56-delars", "1-delad", "4 kärl", "10 nivåer", "1 förpackning". */
const ANTAL =
  /(\d+)\s*-?\s*(stycken|st|pack|delars|delar|delad|delat|par|kärl|nivåer|förpackningar|förpackning)(?![a-zåäö])/g;
/** Rackenheter: "12U". */
const RACK = /^(\d+)\s*u$/;
/** Ord som får stå kvar runt ett antal: "Set med 60 delar", "56-delars set". */
const FYLLORD = new Set(["set", "med"]);

function tal(s: string): number {
  return parseFloat(s.replace(",", "."));
}

function normalisera(namn: string): string {
  return namn
    .toLowerCase()
    .replace(/ /g, " ")
    .replace(/[×✕]/g, "x")
    .replace(/[″"]/g, " tum")
    .replace(/fötter/g, "fot")
    .replace(/≈/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Storleken ur ett valnamn, eller null när namnet inte går att läsa säkert.
 * Allt utom måttet eller antalet, skiljetecknen `/ ( )` och orden *set* och
 * *med* gör att svaret blir null.
 */
export function storleksnyckel(namn: string): Storleksnyckel | null {
  const s = normalisera(namn);
  if (!s) return null;
  const rack = RACK.exec(s);
  if (rack) return { kategori: "rack", matt: [Number(rack[1])] };

  let rest = s;
  const langder: { matt: number[]; metrisk: boolean }[] = [];
  for (const m of s.matchAll(LANGD)) {
    const enhet = m[4];
    const faktor = MM_PER[enhet];
    const matt = [m[1], m[2], m[3]].filter((x): x is string => !!x).map((x) => tal(x) * faktor);
    langder.push({ matt, metrisk: METRISKA.has(enhet) });
    rest = rest.replace(m[0], " ");
  }
  const antal: number[] = [];
  for (const m of s.matchAll(ANTAL)) {
    antal.push(Number(m[1]));
    rest = rest.replace(m[0], " ");
  }
  const kvar = rest.replace(/[()/]/g, " ").split(" ").filter(Boolean);
  if (kvar.some((ord) => !FYLLORD.has(ord))) return null;

  if (langder.length > 0 && antal.length > 0) return null;
  if (antal.length > 0) return antal.length === 1 ? { kategori: "antal", matt: [antal[0]] } : null;
  if (langder.length === 0) return null;
  const metriska = langder.filter((l) => l.metrisk);
  const vald = metriska.length === 1 ? metriska[0] : metriska.length === 0 && langder.length === 1 ? langder[0] : null;
  if (!vald) return null;
  // Samma mått i två enheter har lika många led; annars är det två olika mått.
  if (langder.some((l) => l.matt.length !== vald.matt.length)) return null;
  if (vald.matt.some((x) => !Number.isFinite(x) || x <= 0)) return null;
  return { kategori: "langd", matt: vald.matt };
}

/** Två led som borde vara lika (2 m och 200 cm, tum omräknat) kan skilja i sista decimalen. */
function lika(x: number, y: number): boolean {
  return Math.abs(x - y) <= 1e-9 * Math.max(x, y);
}

/** Är `a` mindre än `b`: inget led större, och minst ett mindre? */
function mindre(a: Storleksnyckel, b: Storleksnyckel): boolean {
  let nagotMindre = false;
  for (let i = 0; i < a.matt.length; i++) {
    if (lika(a.matt[i], b.matt[i])) continue;
    if (a.matt[i] > b.matt[i]) return false;
    nagotMindre = true;
  }
  return nagotMindre;
}

/**
 * Index i ordningen minst till störst, eller null när optionen inte ska
 * sorteras: en färgaxel, färre än två val, ett värde som inte går att läsa,
 * eller värden av olika slag (mått och antal) eller med olika många led.
 *
 * Ett val hamnar aldrig efter ett som är större i varje led. Lika val, och val
 * som inte går att jämföra (det ena längre, det andra bredare), behåller sin
 * inbördes ordning så långt det går.
 */
export function ordnadeIndex(axel: string, namn: readonly string[]): number[] | null {
  if (namn.length < 2 || FARGAXEL.test(axel)) return null;
  const nycklar = namn.map(storleksnyckel);
  if (nycklar.some((n) => n === null)) return null;
  const forsta = nycklar[0]!;
  if (nycklar.some((n) => n!.kategori !== forsta.kategori || n!.matt.length !== forsta.matt.length)) return null;
  // Ta alltid det tidigaste kvarvarande valet som inget kvarvarande val är
  // mindre än. "Mindre" är en strikt delordning, så ett sådant val finns alltid.
  const kvar = namn.map((_, i) => i);
  const ut: number[] = [];
  while (kvar.length > 0) {
    const plats = kvar.findIndex((i) => !kvar.some((j) => j !== i && mindre(nycklar[j]!, nycklar[i]!)));
    ut.push(kvar.splice(plats, 1)[0]);
  }
  return ut;
}

/** Sant när optionen redan står från minst till störst, eller inte går att sortera. */
export function iStorleksordning(axel: string, namn: readonly string[]): boolean {
  const idx = ordnadeIndex(axel, namn);
  return !idx || idx.every((v, i) => v === i);
}

/**
 * Listan i storleksordning (en ny lista), eller i sin ordning när optionen inte
 * ska sorteras. `namnAv` ger valets namn, så att hela valobjekt ur Wix (med
 * `linkedMedia` och id) kan sorteras utan att något annat i dem ändras.
 */
export function ordnaEfterStorlek<T>(axel: string, lista: readonly T[], namnAv: (t: T) => string): T[] {
  const idx = ordnadeIndex(
    axel,
    lista.map((t) => namnAv(t)),
  );
  return idx ? idx.map((i) => lista[i]) : [...lista];
}
