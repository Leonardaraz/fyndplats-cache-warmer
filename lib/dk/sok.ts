// Sökningen i den danska butiken. Ren modul: samma kod i webbläsaren och på servern.
//
// Den första motorn var skriven för några hundra varor. Med hela varulistan visade "sofa"
// en hundramp "til sofa og seng" först, "lampe" en verkstadsbräda med LED-lampa, och "sofa
// med sovefunktion" ingenting. Reglerna här är de som den svenska sökningen har mätt fram,
// skrivna för danska:
//
//   • Varan före varan som nämner den. Namnets huvuddel (före "med", "til", komma …)
//     säger vad varan är. Sist i ett sammansatt ord är huvudet: en "hjørnesofa" är en sofa.
//   • Ett ord är samma ord i alla böjningar (former): sofa, sofaer, sofaen.
//   • Bokstäver som råkar stå inne i ett annat ord är ingen träff: "skuffegreb" är inget reb.
//   • Ordets egen kategori först, sedan det som är mest omtyckt, det slutsålda sist.
//   • Finns inget med alla ord stryks det som betyder minst, med besked. Aldrig varan själv.
//
// FARTEN: namnen är skrivna med några tusen olika ord. Orden slås upp, inte namnen: en
// sökning går igenom de varor som har ordet och inga andra.

export interface Sokpost {
  id: string;
  namn: string;
  /** Kategorins adress. */
  kategori: string;
  /** Färger och valens namn: "Hvid", "120 cm". */
  val: string[];
  iLager: boolean;
  /** Antalet omdömen, när snittet är bra. Bara för ordningen. */
  omtalt: number;
  /** Lägsta priset i kronor, för "sofa under 3000". */
  pris?: number;
}
export interface Sokkategori {
  id: string;
  namn: string;
  /** Ord som kunder söker på men som inte står i namnet, som "natbord" för sengeborde. */
  sokord: string[];
  avdelning: string | null;
}
export interface Soksvar {
  /** Varornas id, bäst först. */
  ids: string[];
  /** Ord som ingen vare har sammen med de andra, som kunden skrev dem. */
  strukket?: string[];
  /** Ordet som träffarna gäller, när det skrivna var felstavat eller inte finns. */
  rettet?: string;
  /** Priset i frågan, och hur många varor som finns när inget är inom det. */
  pris?: Prisgranser;
  utenPris?: number;
}
export interface Prisgranser { min?: number; max?: number }

// ── Ord ──────────────────────────────────────────────────────
// Orden jämförs som de skrivs, med æ, ø og å: "børn" är inte böjt av "bor". Den som saknar
// tangenterna skriver "hojbed" eller "hoejbed": då gäller ordet som är samma utan dem.
export const enkel = (ord: string) => ord.replace(/ae|æ/g, "a").replace(/oe|ø/g, "o").replace(/aa|å/g, "a");
const siffra = (c: number) => c >= 48 && c <= 57;
const bokstav = (c: number) => (c >= 97 && c <= 122) || c === 230 || c === 248 || c === 229;
/**
 * Orden i texten, och hur många som börjar före `slut`. "216cm" är ett tal och en enhet.
 * Läst tecken för tecken: hela varulistan läses i kundens telefon när hen rör sökrutan.
 */
function lasOrd(text: string, slut = Infinity): { ord: string[]; fore: number } {
  let t = text.toLowerCase();
  // ä, ö och accenter blir de danska bokstäverna. Tecken för tecken, så att platserna stämmer.
  if (/[\u00c0-\uffff]/.test(t)) t = t.replace(/[^\x00-\x7fæøå×–]/g, (c) => (c === "ä" ? "æ" : c === "ö" ? "ø" : c.normalize("NFD")[0]));
  const ord: string[] = [];
  let fore = 0;
  for (let i = 0; i < t.length; ) {
    const borjan = i;
    while (i < t.length && bokstav(t.charCodeAt(i))) i++;
    while (i < t.length && siffra(t.charCodeAt(i))) i++;
    if (i > borjan) {
      let ordet = t.slice(borjan, i);
      // "2.000 kg" er samme tal som "2000 kg".
      if (ordet.length <= 3 && siffra(ordet.charCodeAt(0)))
        while (t[i] === "." && siffra(t.charCodeAt(i + 1)) && siffra(t.charCodeAt(i + 2)) && siffra(t.charCodeAt(i + 3)) && !siffra(t.charCodeAt(i + 4))) {
          ordet += t.slice(i + 1, i + 4);
          i += 4;
        }
      ord.push(ordet);
    }
    else {
      const c = t[i++];
      if (c === "×") ord.push("x");
      else if (c === "&") ord.push("og");
      else continue;
    }
    if (borjan < slut) fore = ord.length;
  }
  return { ord, fore };
}
export const ordI = (text: string): string[] => lasOrd(text).ord;

const ANDELSER = ["ernes", "erne", "ere", "ene", "ens", "ers", "ets", "er", "en", "et", "es", "e", "r", "n", "t", "s"];
const TAL = /^\d+$/;
/** Flertal med omljud: de har inget med orden utan prickar att göra ("børn" och "bor"). */
const OMLJUD: Record<string, string> = { børn: "barn", tænder: "tand", hænder: "hånd", fødder: "fod", bøger: "bog", mænd: "mand", gæs: "gås", tænger: "tang", stænger: "stang", køer: "ko" };
/** Ändelserna som ordet kan ha. Ett ensamt n eller r böjer bara ord på e (lampe, lampen, lamper): "barn" är ingen bar. */
const kanHaAndelse = (ord: string, a: string) => ord.length - a.length >= 3 && ord.endsWith(a) && (a === "n" || a === "r" ? ord.at(-2) === "e" : a !== "s" || ord.length > 4);
const formminne = new Map<string, string[]>();
/**
 * Ordet i de former det kan vara böjt av: "sofaer" → sofa, "tæpper" → tæppe och tæp,
 * "møbler" → møbl (som "møbel" också ger). Två ord är samma ord när de delar en form.
 */
export function former(ord: string): string[] {
  const har = formminne.get(ord);
  if (har) return har;
  const ut = [ord];
  const lagg = (f: string) => { if (!ut.includes(f)) ut.push(f); };
  if (OMLJUD[ord]) ut.push(OMLJUD[ord]);
  else if (!TAL.test(ord)) {
    for (const a of ANDELSER) {
      if (!kanHaAndelse(ord, a)) continue;
      const stam = ord.slice(0, -a.length);
      lagg(stam);
      if (stam.length > 3 && stam.at(-1) === stam.at(-2)) lagg(stam.slice(0, -1));
    }
    // "møbel" → "møbler", "cykel" → "cykler": e:et faller i flertal, och dubbla konsonanter med det.
    const m = /^(.+[^aeiouyæøå])e([lnr])$/.exec(ord);
    if (m) lagg((m[1].at(-1) === m[1].at(-2) ? m[1].slice(0, -1) : m[1]) + m[2]);
    // "børneseng" är barnets seng.
    for (const f of [...ut]) if (OMLJUD[f]) lagg(OMLJUD[f]);
  }
  if (formminne.size > 60_000) formminne.clear();
  formminne.set(ord, ut);
  return ut;
}

// Ord i frågan som inte säger vad varan är.
export const SMAORD = new Set("til med og i på for en et den det de af som der ved fra mod over under samt eller min mit mine køb købe billig billige billigt pris priser tilbud bedste god gode kr kroner online butik fyndplats".split(" "));
// Färg, storlek, antal och mått: får stå var som helst i namnet eller i valen, och stryks först.
const EGENSKAPER = new Set("hvid sort grå beige brun rød grøn blå gul rosa lyserød lysegrå mørkegrå antracit sølv guld natur cremehvid orange lilla turkis klar gennemsigtig lille stor smal bred høj lav rund firkantet rektangulær oval lang kort moderne foldbar justerbar bærbar stabelbar vendbar låsbar udendørs indendørs to tre fire fem seks syv otte ni ti tolv cm mm m kg l liter v w kw stk personers".split(" ").map(enkel));
export const arEgenskap = (ord: string) => TAL.test(ord) || former(ord).some((f) => EGENSKAPER.has(enkel(f)));
/** Kundens ord för varor som i våra namn heter något annat. */
const SYNONYMER: Record<string, string[]> = { sovefunktion: ["sovesofa", "sovestol"], couch: ["sofa"], skrivebordsstol: ["kontorstol"], løbebånd: ["gåbånd"], vægtbænk: ["træningsbænk"] };
/** Ord som är en kategoris varor fast de heter något annat: en säng säljs som sengeramme. */
export const KATEGORIORD: Record<string, string[]> = { seng: ["sengerammer"] };

// Namnets huvuddel säger vad varan är: "Hunderampe til sofa og seng" är en ramp.
const HUVUD_SLUT = / (?:med|til|for|i|på|som|under|over|af|mod|ved|fra|uden|inkl\.?) |[,:(] ?| [–—-] /;

// ── Index ────────────────────────────────────────────────────
export const EGET = 3, HUVUD = 2, FORLED = 1;
export interface Sokindex {
  ids: string[];
  iLager: boolean[];
  pris: Int32Array;
  kat: Int32Array;
  /** Orden, och orden utan æ, ø och å. */
  ord: string[];
  enkla: string[];
  /** Ord utan æ, ø och å → det vanligaste ordet som skrivs så. */
  urEnkel: Map<string, number>;
  /** Ordens nummer i bokstavsordning utan æ, ø och å, för det som är halvskrivet. */
  sorterat: Int32Array;
  /** Ordform → [ordets nummer × 4 + EGET, HUVUD eller FORLED]. */
  former: Map<string, number[]>;
  /** Ord w står i raderna rad[start[w] .. start[w + 1]): radens nummer × 2, + 1 i huvuddelen. */
  start: Int32Array;
  rad: Int32Array;
  /** Valens ord → raderna. */
  val: Map<string, number[]>;
  kategorier: (Sokkategori & { andra: boolean })[];
  avdelningar: Sokkategori[];
  /** Orden i kategoriernas namn, sedan avdelningarnas, för det som är halvskrivet. */
  katNamn: string[][];
  katRader: number[][];
  /** Kategorins varor som heter som kategorin. */
  katEgna: Set<number>[];
  /** Ordform → [kategorins nummer × 4 + 3 (heter så), 2 (sökord eller huvud), 1 (sista led) eller 0 (förled)]. */
  katFormer: Map<string, number[]>;
  /** Namn och sökord på flera ord ("stoppet afløb") → kategorierna. */
  fraser: Map<string, number[]>;
  /** Ordform → avdelningarna som heter så ("bad" är Badeværelse), och avdelningens rader. */
  avdFormer: Map<string, number[]>;
  avdRader: number[][];
}

/** Orden som en nyckel: utan småord, i sin kortaste form och i bokstavsordning. */
export const frasnyckel = (orden: string[]): string => orden.filter((o) => !SMAORD.has(o)).map((o) => former(enkel(o)).reduce((a, b) => (b.length < a.length ? b : a))).sort().join(" ");

const lagg = <K>(m: Map<K, number[]>, k: K, v: number) => {
  const l = m.get(k);
  if (!l) m.set(k, [v]);
  else if (!l.includes(v)) l.push(v);
};
/** Som lagg, för listor som bara växer uppåt: samma tal kommer alltid i följd. */
const laggSist = <K>(m: Map<K, number[]>, k: K, v: number) => {
  const l = m.get(k);
  if (!l) m.set(k, [v]);
  else if (l[l.length - 1] !== v) l.push(v);
};

export function byggSokindex(poster: Sokpost[], allaKategorier: Sokkategori[]): Sokindex {
  const kategorierna = allaKategorier.filter((k) => k.avdelning !== null);
  const avdelningarna = allaKategorier.filter((k) => k.avdelning === null);
  // Det mest omtyckta först: ordningen avgör bland lika bra träffar.
  const rader = poster.map((p, i) => ({ p, i })).sort((a, b) => b.p.omtalt - a.p.omtalt || a.i - b.i).map((x) => x.p);
  const nummer = new Map<string, number>();
  const ord: string[] = [];
  const nr = (o: string) => {
    let n = nummer.get(o);
    if (n === undefined) { nummer.set(o, (n = ord.length)); ord.push(o); }
    return n;
  };
  const perOrd: number[][] = [];
  const val = new Map<string, number[]>();
  const valord = new Map<string, string[]>();
  rader.forEach((p, r) => {
    const slut = p.namn.search(HUVUD_SLUT);
    const { ord: orden, fore } = lasOrd(p.namn, slut < 0 ? Infinity : slut);
    orden.forEach((o, n) => {
      const w = nr(o);
      (perOrd[w] ??= []).push(r * 2 + (n < fore ? 1 : 0));
    });
    for (const v of p.val) {
      let f = valord.get(v);
      if (!f) valord.set(v, (f = [...new Set(ordI(v).flatMap(former))]));
      for (const x of f) laggSist(val, x, r);
    }
  });
  // Kategoriernas ord räknas som kända också när inget namn har dem.
  const kanda = new Set([...ord, ...avdelningarna.flatMap((a) => ordI(a.namn))]);
  const fraser = new Map<string, number[]>();
  kategorierna.forEach((k, i) => {
    for (const t of [k.namn, ...k.sokord]) {
      const o = ordI(t);
      for (const x of o) kanda.add(x);
      const n = frasnyckel(o);
      if (n.includes(" ")) lagg(fraser, n, i);
      else if (o.length === 1) perOrd[nr(o[0])] ??= [];
    }
  });
  const dela = delare([...kanda].filter((o) => o.length >= 3 && !/\d/.test(o)));

  const former_ = new Map<string, number[]>();
  ord.forEach((o, w) => {
    for (const f of former(o)) laggSist(former_, f, w * 4 + EGET);
    if (o.length < 6 || /\d/.test(o)) return;
    for (const [fore, sist] of dela(o)) {
      for (const f of former(sist)) if (!former(o).includes(f)) laggSist(former_, f, w * 4 + HUVUD);
      // Förledets eget sista led också: "udekøkkenmodul" har med køkken att göra.
      const led = [fore, fore.replace(/[se]$/, "")];
      for (const f of new Set([...led, ...led.flatMap((x) => (x.length >= 6 ? dela(x).map((d) => d[1]) : []))].flatMap(former))) laggSist(former_, f, w * 4 + FORLED);
    }
  });
  const start = new Int32Array(ord.length + 1);
  for (let w = 0; w < ord.length; w++) start[w + 1] = start[w] + (perOrd[w]?.length ?? 0);
  const rad = new Int32Array(start[ord.length]);
  perOrd.forEach((l, w) => rad.set(l, start[w]));

  const plats = new Map(kategorierna.map((k, i) => [k.id, i]));
  const katRader: number[][] = kategorierna.map(() => []);
  const kat = Int32Array.from(rader, (p, r) => {
    const k = plats.get(p.kategori) ?? -1;
    if (k >= 0) katRader[k].push(r);
    return k;
  });
  const katFormer = new Map<string, number[]>();
  const katEgna: Set<number>[] = [];
  kategorierna.forEach((k, i) => {
    // Som i varans namn säger huvuddelen vad kategorin är: "Overtræk til havemøbler" är overtræk.
    const huvudet = ordI(k.namn.split(HUVUD_SLUT)[0]).filter((o) => !SMAORD.has(o));
    // "Sofaer" är hela ordet. "Skabe til brandfarlige væsker" är bara en sorts skabe.
    const helt = ordI(k.namn).filter((o) => !SMAORD.has(o)).length === 1;
    for (const o of huvudet) {
      for (const f of former(o)) lagg(katFormer, f, i * 4 + (helt ? 3 : 2));
      for (const [fore, sist] of o.length >= 6 ? dela(o) : []) {
        for (const f of former(sist)) lagg(katFormer, f, i * 4 + 1);
        for (const f of new Set([...former(fore), ...former(fore.replace(/[se]$/, ""))])) lagg(katFormer, f, i * 4);
      }
    }
    // Varorna som heter som kategorin först när kunden skrev ett sökord: "kattetræ"
    // visar kradsetræerne före kattens löphjul i samma kategori.
    const egna = new Set<number>();
    for (const o of huvudet) for (const x of [o, ...(o.length >= 6 ? dela(o).map((d) => d[1]) : [])]) for (const f of former(x)) for (const y of former_.get(f) ?? []) if ((y & 3) >= HUVUD) {
      const w = y >> 2;
      for (let n = start[w]; n < start[w + 1]; n++) if ((rad[n] & 1) === 1 && kat[rad[n] >> 1] === i) egna.add(rad[n] >> 1);
    }
    katEgna.push(egna);
    for (const s of k.sokord) {
      const o = ordI(s);
      if (o.length !== 1) continue;
      for (const f of former(o[0])) lagg(katFormer, f, i * 4 + 2);
      for (const [fore] of o[0].length >= 6 ? dela(o[0]) : []) for (const f of new Set([...former(fore), ...former(fore.replace(/[se]$/, ""))])) lagg(katFormer, f, i * 4);
    }
  });
  const avdFormer = new Map<string, number[]>();
  const avdRader = avdelningarna.map((a, i) => {
    for (const t of [a.namn, ...a.sokord.filter((s) => a.namn.toLowerCase().startsWith(s.toLowerCase()))]) for (const o of ordI(t)) if (!SMAORD.has(o)) for (const f of former(o)) lagg(avdFormer, f, i);
    return kategorierna.flatMap((k, n) => (k.avdelning === a.id ? katRader[n] : []));
  });
  const enkla = ord.map(enkel);
  const urEnkel = new Map<string, number>();
  enkla.forEach((e, w) => { const har = urEnkel.get(e); if (har === undefined || perOrd[w].length > perOrd[har].length) urEnkel.set(e, w); });
  const sorterat = Int32Array.from(ord.keys()).sort((a, b) => (enkla[a] < enkla[b] ? -1 : 1));
  return {
    ids: rader.map((p) => p.id), iLager: rader.map((p) => p.iLager), pris: Int32Array.from(rader, (p) => p.pris ?? 0), kat, ord, enkla, urEnkel, sorterat, former: former_, start, rad, val,
    // Djurens och barnens möbler går efter de andra när kunden inte har skrivit hund eller barn.
    kategorier: kategorierna.map((k) => ({ ...k, andra: k.avdelning === "kaeledyr" || /^(?:boerne|legetoej)/.test(k.id) })),
    avdelningar: avdelningarna, katNamn: [...kategorierna, ...avdelningarna].map((k) => ordI(k.namn).filter((o) => !SMAORD.has(o))), katRader, katEgna, katFormer, fraser, avdFormer, avdRader,
  };
}

/** Så många sammansättningar gör ett ord på fyra bokstäver till ett säkert sista led: skab, stol, seng, telt. */
const SAKERT_LED = 6;
/** Ändelser som också är ord: foldbar, opbevaring, fritstående, kunstig. Och lyserød är inte rød. */
const INGET_LED = /^(?:kunsti|krafti)g|(?:bar|bart|bare|ring|ende|lige|mede|lede|mel|let|ster|sivt|skop|magnet|lyserød|lyserøde|lyserødt)$/;
/** Korta ord som bara råkar sluta andra: huller, minder, ventil. */
const INTE_SIST = new Set(["ler", "der", "den", "det", "til"]);
/**
 * Hur orden är sammansatta, ur orden själva: [förled, sista led], och sista ledet delat
 * igen ("hjørne|sovesofa" → sovesofa och sofa). Ett förled är ett ord ("hunde|sofa", med
 * foge-s eller foge-e), eller en början som går igen i minst tre ord vars slut är ett ord
 * ("spise|bord", "spise|stue", "spise|bænk"), för många förled står aldrig för sig. Är
 * sista ledet fem bokstäver eller fler räcker det att det är ett ord, och på fyra att det
 * är sista led i många andra ("medicin|skab").
 *
 * Går ordet att dela på flera ställen gäller det där båda delarna är ord som de står:
 * "redskabs|telt", inte "redskab|stelt". Annars det första: "skive|stænger" är stænger,
 * inte "skives|tænger".
 */
function delare(orden: string[]): (o: string) => [string, string][] {
  const egna = new Set(orden);
  // Ordet själv eller i en böjd form. Frågas tiotusentals gånger, så inget sparas.
  const arOrd = (s: string) => {
    if (egna.has(s)) return true;
    for (const a of ANDELSER) {
      if (!kanHaAndelse(s, a)) continue;
      const stam = s.slice(0, -a.length);
      if (egna.has(stam) || (stam.length > 3 && stam.at(-1) === stam.at(-2) && egna.has(stam.slice(0, -1)))) return true;
    }
    return false;
  };
  const antal = new Map<string, number>();
  for (const o of orden) for (let k = 3; k <= o.length - 3; k++) if (arOrd(o.slice(k))) antal.set(o.slice(0, k), (antal.get(o.slice(0, k)) ?? 0) + 1);
  const forled = (s: string) => [s, s.replace(/[se]$/, "")].some((x) => egna.has(x)) ? 3 : [s, s.replace(/[se]$/, "")].some((x) => (antal.get(x) ?? 0) >= 3) ? 2 : 0;
  const sakra = new Map<string, number>();
  for (const o of orden) if (o.length >= 7 && egna.has(o.slice(-4)) && forled(o.slice(0, -4)) === 3) sakra.set(o.slice(-4), (sakra.get(o.slice(-4)) ?? 0) + 1);
  const dela = (ord: string): [string, string][] => {
    // Ett böjt ord delas som sitt grundord: "ruller" är rulle, inte rul|ler.
    const o = former(ord).find((f) => f !== ord && f.length >= 4 && egna.has(f)) ?? ord;
    if (INGET_LED.test(o)) return [];
    let bast: [string, string] | null = null, bastPoang = 0;
    for (let k = 3; k <= o.length - 3; k++) {
      const [fore, sist] = [o.slice(0, k), o.slice(k)];
      if (INTE_SIST.has(sist) || !arOrd(sist)) continue;
      const f = forled(fore);
      if (f === 0 && sist.length < 5 && !(sist.length === 4 && k >= 4 && (sakra.get(sist) ?? 0) >= SAKERT_LED)) continue;
      const p = 1 + f + (egna.has(sist) ? 4 : 0);
      if (p > bastPoang) [bast, bastPoang] = [[fore, sist], p];
    }
    if (!bast) return [];
    const [fore, sist] = bast;
    return [bast, ...(sist.length >= 6 ? dela(sist).map(([f, s]): [string, string] => [fore + f, s]) : [])];
  };
  return dela;
}

// ── Sökning ──────────────────────────────────────────────────
// Poängen för ett sökord. Huvuddelen före resten, varan före det den nämner.
const P_VARAN = 100, P_FORLED = 70, P_BORJAR = 66, P_NAMNER = 50, P_KATEGORI = 80, P_SVAGT = 30, P_NARA = 20;
/** Så många gånger fler varor med ordet som förled än som varan gör förledet till det kunden menar. */
const FORLED_MENAS = 3;
/** Hemmets avdelningar, i den ordning en bred sökning ska visa dem. */
const HEMMETS = ["moebler", "bolig", "badevaerelse", "koekken", "have"];
// Tillägg för varan i en kategori som heter precis som ordet, i en där ordet är huvudet eller
// ett sökord, på ordets avdelning, och avdraget för djurens och barnens varor.
const HEMMA = 20, NARA = 10, AVDELNING = 10, FOR_ANDRA = -30;

type Traffar = Map<number, number>;
interface Ordsvar {
  skrivet: string;
  egenskap: boolean;
  poang: Traffar;
  /** Så många varor som ÄR det ordet säger. 0 för "sort", "terrasse" och ord som bara nämns. */
  ar: number;
}

/**
 * Orden i registret som börjar med `borjan`. Har kunden skrivit æ, ø eller å gäller de, och
 * så också ett ord vi har ("have" är inte "hæve…"). Annars räknas de lika, och "lae" läses
 * i första hand som "læ".
 */
export function borjarMed(index: Sokindex, borjan: string): number[] {
  const { sorterat, ord, enkla } = index;
  const e = enkel(borjan);
  let lag = 0, hog = sorterat.length;
  while (lag < hog) {
    const mitt = (lag + hog) >> 1;
    if (enkla[sorterat[mitt]] < e) lag = mitt + 1;
    else hog = mitt;
  }
  const alla: number[] = [];
  for (let i = lag; i < sorterat.length && enkla[sorterat[i]].startsWith(e); i++) alla.push(sorterat[i]);
  const som = (b: string) => alla.filter((w) => ord[w].startsWith(b));
  if (/[æøå]/.test(borjan) || index.former.has(borjan)) return som(borjan);
  if (!/ae|oe|aa/.test(borjan)) return alla;
  const danskt = som(borjan.replace(/ae/g, "æ").replace(/oe/g, "ø").replace(/aa/g, "å"));
  const somSkrivet = som(borjan);
  return danskt.length + somSkrivet.length > 0 ? [...danskt, ...somSkrivet] : alla;
}

const antalRader = (index: Sokindex, w: number) => index.start[w + 1] - index.start[w];
/**
 * Ordet som vi skriver det: "hojbed" och "hoejbed" är højbed. Ett ord vi har rörs inte, och
 * är det skrivna böjt av ett ord vi har gäller det, om inte det andra är mycket vanligare:
 * "have" är haven, inte hæve, men "born" är børn.
 */
export function kant(index: Sokindex, o: string): string {
  if (o.length < 3 || TAL.test(o) || /[æøå]/.test(o)) return o;
  const egna = (index.former.get(o) ?? []).filter((x) => (x & 3) === EGET).map((x) => x >> 2);
  if (egna.some((w) => index.ord[w] === o)) return o;
  const lika = former(enkel(o)).map((f) => index.urEnkel.get(f)).find((w) => w !== undefined);
  return lika !== undefined && antalRader(index, lika) > 3 * egna.reduce((a, w) => a + antalRader(index, w), 0) ? index.ord[lika] : o;
}

/** Varorna för ett ord. `halvt`: kunden kan vara mitt i det. `ensamt`: inget annat ord säger vad varan är. */
function forOrdet(index: Sokindex, o: string, skrivet: string, halvt: boolean, ensamt = false): Ordsvar {
  const { start, rad } = index;
  const poang: Traffar = new Map();
  const satt = (r: number, p: number) => { if ((poang.get(r) ?? 0) < p) poang.set(r, p); };
  const egenskap = arEgenskap(o);
  let ar = 0;
  const klass = new Map<number, number>();
  for (const f of TAL.test(o) || o.length < 3 ? [o] : former(o)) for (const x of index.former.get(f) ?? []) if ((klass.get(x >> 2) ?? 0) < (x & 3)) klass.set(x >> 2, x & 3);
  // "Kat" är kattens saker (kattebakke, kattehus), inte lyftens "løbekat". Säljs ordet för
  // sig ("kompressor") är det varan.
  const antal = [0, 0, 0, 0];
  for (const [w, slag] of klass) for (let k = start[w]; k < start[w + 1]; k++) antal[slag] += rad[k] & 1;
  const pForled = antal[FORLED] >= Math.max(FORLED_MENAS * (antal[HUVUD] + antal[EGET]), 10 * antal[EGET]) ? P_VARAN : P_FORLED;
  for (const [w, slag] of klass) {
    for (let k = start[w]; k < start[w + 1]; k++) {
      const r = rad[k] >> 1;
      if ((rad[k] & 1) === 0) satt(r, slag >= HUVUD ? P_NAMNER : P_SVAGT);
      else {
        if (slag >= HUVUD && !egenskap) ar++;
        // Eget ord i huvuddelen är en aning starkare: se ordningen i sokMed.
        satt(r, slag === EGET ? P_VARAN + 1 : slag === HUVUD ? P_VARAN : pForled);
      }
    }
  }
  if (halvt && o.length >= 2) {
    const borjar = borjarMed(index, o).filter((w) => !klass.has(w) && !SMAORD.has(index.ord[w]));
    // Det vanligaste ordet först: "læ" är lænestolene före en ensam læderpresse.
    let vanligast: string[] = [], flest = 0;
    for (const w of borjar) {
      if (arEgenskap(index.ord[w])) continue;
      let n = 0;
      for (let k = start[w]; k < start[w + 1]; k++) n += rad[k] & 1;
      if (n > flest) [vanligast, flest] = [former(index.ord[w]), n];
    }
    for (const w of borjar) {
      const forst = vanligast.length > 0 && former(index.ord[w]).some((f) => vanligast.includes(f)) ? 4 : 0;
      // Ett sökord som ingen vare heter ("voliere"): kategorins varor.
      if (start[w] === start[w + 1]) for (const f of former(index.ord[w])) for (const x of index.katFormer.get(f) ?? []) if ((x & 3) >= 2) for (const r of index.katRader[x >> 2]) satt(r, P_BORJAR - 1);
      for (let k = start[w]; k < start[w + 1]; k++) satt(rad[k] >> 1, (rad[k] & 1) === 1 ? P_BORJAR + forst : P_SVAGT);
    }
  }
  for (const f of former(o)) for (const r of index.val.get(f) ?? []) satt(r, P_NAMNER);
  if (!egenskap) {
    const kategorier = new Map<number, number>();
    const extrakat = new Set(former(o).flatMap((f) => KATEGORIORD[f] ?? []));
    if (extrakat.size > 0) index.kategorier.forEach((k, i) => { if (extrakat.has(k.id)) { for (const r of index.katRader[i]) satt(r, index.katEgna[i].has(r) ? P_VARAN + HEMMA + NARA : P_KATEGORI); ar += index.katRader[i].length; } });
    for (const f of former(o)) for (const x of index.katFormer.get(f) ?? []) kategorier.set(x >> 2, Math.max(kategorier.get(x >> 2) ?? 0, x & 3));
    for (const [k, slag] of kategorier) {
      if (slag >= 2) ar += index.katRader[k].length;
      const extra = slag === 3 ? HEMMA : NARA;
      for (const r of index.katRader[k]) {
        const har = poang.get(r) ?? 0;
        if (har >= P_VARAN) poang.set(r, har + extra);
        else if (slag >= 2) satt(r, index.katEgna[k].has(r) ? P_KATEGORI + 10 : P_KATEGORI);
        else if (slag === 0) satt(r, P_NARA);
      }
    }
    const avd = former(o).flatMap((f) => index.avdFormer.get(f) ?? []);
    for (const a of new Set(avd)) for (const r of index.avdRader[a]) {
      const har = poang.get(r) ?? 0;
      if (!ensamt) satt(r, P_NARA);
      else poang.set(r, har >= P_VARAN ? har + HEMMA : P_VARAN + NARA);
    }
    if (ensamt && avd.length > 0) ar += poang.size;
    // Ett brett ord ("bord", "skab") finns på många avdelningar. Den som har mer än hälften
    // går först ("bur" är djurens), annars hemmets när den har en rimlig del av dem:
    // spiseborden före arbetsbänkarna och datorskåpen, som har fler omdömen.
    const avdelningar = new Map<string, number>();
    const avdAv = (r: number) => (index.kat[r] >= 0 ? index.kategorier[index.kat[r]].avdelning : null);
    if (![...kategorier.values()].includes(3)) for (const [r, p] of poang) { const a = p >= P_VARAN ? avdAv(r) : null; if (a) avdelningar.set(a, (avdelningar.get(a) ?? 0) + 1); }
    const alla = [...avdelningar.values()].reduce((a, b) => a + b, 0);
    const hem = [...avdelningar].find(([, n]) => n > alla / 2)?.[0] ?? HEMMETS.find((a) => (avdelningar.get(a) ?? 0) >= alla * 0.12) ?? null;
    // Djurens och barnens går efter de andras, när de inte är fler än de andras.
    let andras = 0, vara = 0;
    for (const [r, p] of poang) if (p >= P_VARAN) { vara++; if (index.kat[r] >= 0 && index.kategorier[index.kat[r]].andra) andras++; }
    const efter = andras * 2 > vara ? 0 : FOR_ANDRA;
    for (const [r, p] of poang) {
      if (p < P_VARAN) continue;
      poang.set(r, p + (hem && avdAv(r) === hem ? AVDELNING : 0) + (index.kat[r] >= 0 && index.kategorier[index.kat[r]].andra ? efter : 0));
    }
  }
  return { skrivet, egenskap, poang, ar };
}

/** Antalet fel mellan två ord (byte, bortfall, tillägg, två som bytt plats), eller tak + 1. */
function avstand(a: string, b: string, tak: number): number {
  if (Math.abs(a.length - b.length) > tak) return tak + 1;
  let forrforra: number[] = [];
  let forra = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nu = [i];
    let minst = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(forra[j] + 1, nu[j - 1] + 1, forra[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, forrforra[j - 2] + 1);
      nu[j] = d;
      if (d < minst) minst = d;
    }
    if (minst > tak) return tak + 1;
    forrforra = forra;
    forra = nu;
  }
  return forra[b.length];
}

/** Närmaste kända ordet: färst fel, sedan samma första bokstav, sedan det vanligaste. */
function narmast(index: Sokindex, o: string, tak: number): number | null {
  let bast: number | null = null, bastPoang = Infinity;
  o = enkel(o);
  for (let w = 0; w < index.ord.length; w++) {
    const x = index.enkla[w];
    if (x.length < 4 || x === o || Math.abs(x.length - o.length) > tak) continue;
    const d = avstand(o, x, tak);
    if (d > tak) continue;
    const p = d * 10 + (x[0] === o[0] ? 0 : 4) - Math.log2(1 + index.start[w + 1] - index.start[w]) / 2;
    if (p < bastPoang) [bast, bastPoang] = [w, p];
  }
  return bast;
}

const tal = (s: string) => Number(s.replace(/\./g, ""));
/**
 * Priset i frågan: "sofa under 3000", "max 1.500 kr", "1000-3000 kr". Utan "kr" räknas det
 * bara sist i frågan: "op til 32 tommer" och "under 55 dB" är mått.
 */
export function prisI(fraga: string): { fraga: string } & Prisgranser {
  const t = fraga.toLowerCase();
  const utan = (m: RegExpExecArray) => `${fraga.slice(0, m.index)} ${fraga.slice(m.index + m[0].length)}`.replace(/\s+/g, " ").trim();
  const mellan = /(\d[\d.]*)\s*(?:-|–|til)\s*(\d[\d.]*)\s*(?:kr\b\.?|kroner\b)/.exec(t);
  if (mellan) return { fraga: utan(mellan), min: tal(mellan[1]), max: tal(mellan[2]) };
  const m = /\b(under|max|maks|højst|op til|over|mindst|fra)\s+(\d[\d.]*)\s*(?:kr\b\.?|kroner\b|,-)/.exec(t) ?? /\b(under|max|maks|højst|over|mindst)\s+(\d[\d.]*)\s*$/.exec(t);
  const varde = m ? tal(m[2]) : 0;
  if (!m || varde < 50) return { fraga };
  return { fraga: utan(m), ...(/^(?:over|mindst|fra)$/.test(m[1]) ? { min: varde } : { max: varde }) };
}

export function sokMed(index: Sokindex, hela: string): Soksvar {
  const { fraga, ...pris } = prisI(hela.slice(0, 120));
  const svar = sokUtanPris(index, fraga);
  if (pris.min === undefined && pris.max === undefined) return svar;
  const inom = new Set<string>();
  index.ids.forEach((id, r) => { if (index.pris[r] > 0 && index.pris[r] >= (pris.min ?? 0) && index.pris[r] <= (pris.max ?? Infinity)) inom.add(id); });
  // Bara ett pris ("under 200 kr"): alla varor inom det, det mest omtyckta först.
  const ids = (ordI(fraga).length === 0 ? index.ids.filter((_, r) => index.iLager[r]) : svar.ids).filter((id) => inom.has(id));
  return { ...svar, ids, pris, ...(ids.length === 0 ? { utenPris: svar.ids.length } : {}) };
}

function sokUtanPris(index: Sokindex, fraga: string): Soksvar {
  const text = fraga;
  const jamfor = ordI(text);
  let ord: Ord[] = jamfor.map((o, i) => ({ o: kant(index, o), s: o, sist: i === jamfor.length - 1 && !/\s$/.test(text) })).slice(0, 8);
  const utan = ord.filter((x) => !SMAORD.has(x.o));
  if (utan.length > 0) ord = utan;
  if (ord.length === 0) return { ids: [] };

  const fras = frasen(index, ord.map((x) => x.s));

  // "spise bord" är "spisebord" när det ordet finns, och "mini drivhus" kan stå isär i namnet.
  for (let i = 0; i + 1 < ord.length; i++) {
    const [a, b] = [ord[i], ord[i + 1]];
    if (TAL.test(a.o) || TAL.test(b.o) || arEgenskap(a.o)) continue;
    const ihop = [a.o + b.o, `${a.o}s${b.o}`, `${a.o}e${b.o}`].find((x) => index.former.get(x)?.some((y) => (y & 3) === EGET));
    if (ihop) ord.splice(i, 2, { o: ihop, s: `${a.s} ${b.s}`, sist: b.sist, isar: [a.o, b.o] });
  }

  let rettet: string | undefined;
  const strukket: string[] = [];
  const svar: Ordsvar[] = [];
  const ensamt = ord.filter((x) => !arEgenskap(x.o)).length === 1;
  for (const { o, s, sist, isar } of ord) {
    let t = forOrdet(index, o, s, sist, ensamt);
    tvaOrd(index, o, isar, t);
    for (const x of new Set(former(o).flatMap((f) => SYNONYMER[f] ?? []))) {
      const u = forOrdet(index, x, s, false);
      for (const [r, p] of u.poang) if ((t.poang.get(r) ?? 0) < Math.min(p, P_KATEGORI)) t.poang.set(r, Math.min(p, P_KATEGORI));
      t.ar += u.ar;
    }
    if (t.poang.size === 0 && !t.egenskap) {
      // Först stavningen, sedan sista ledet i ett sammansatt ord som ingen vare har ("stuelampe" → lampe).
      const w = o.length >= 4 ? narmast(index, o, 1) : null;
      const slut = w !== null ? null : sistaLedet(index, o);
      const w2 = w !== null || slut || o.length < 8 ? null : narmast(index, o, 2);
      const nytt = w !== null ? index.ord[w] : slut ?? (w2 !== null ? index.ord[w2] : null);
      if (nytt) {
        t = forOrdet(index, nytt, s, false);
        if (t.poang.size > 0) rettet = visa(index, nytt);
      }
    }
    if (t.poang.size === 0) strukket.push(s);
    else svar.push(t);
  }
  // Ett okänt ord är varan kunden söker. Säger inget av de andra vad varan är finns den
  // inte här, och då är det bättre att säga det än att visa allt som är hvidt.
  let kvar = svar;
  // Säger sökordet en storlek ("2-personers sofa") gäller den, när några varor har den.
  if (fras && !(fras.matt && strukket.length === 0 && !rettet && medAlla(svar).size >= 4)) {
    // Kategorins varor, efter dem som har orden själva i huvuddelen.
    const utanMatt = svar.filter((t) => !t.egenskap || !fras.over.has(t.skrivet));
    const poang = strukket.length > 0 || rettet || utanMatt.length === 0 ? new Map<number, number>() : medAlla(utanMatt, true);
    for (const k of fras.kategorier) for (const r of index.katRader[k]) poang.set(r, Math.max(poang.get(r) ?? 0, index.katEgna[k].has(r) ? P_KATEGORI + 10 : P_KATEGORI));
    kvar = [{ skrivet: fraga, egenskap: false, poang, ar: poang.size }, ...svar.filter((t) => t.egenskap && fras.over.has(t.skrivet))];
    strukket.length = 0;
    rettet = undefined;
  }
  if (kvar.length === 0) return { ids: [] };
  if (strukket.some((s) => !arEgenskap(ordI(s)[0] ?? "")) && !kvar.some((t) => t.ar > 0)) return { ids: [] };

  // Varorna som har alla orden. Finns ingen stryks det som säger minst om vad varan är:
  // mått och färg först, sedan ordet som minst sällan är varan. Det sista stryks aldrig.
  let bada = medAlla(kvar);
  while (bada.size === 0 && kvar.length > 1) {
    const vikt = (t: Ordsvar) => (t.egenskap ? (TAL.test(t.skrivet) ? 0 : 1) : 2 + t.ar / (t.poang.size + 1));
    const bort = kvar.reduce((a, b) => (vikt(b) < vikt(a) ? b : a));
    strukket.push(bort.skrivet);
    kvar = kvar.filter((t) => t !== bort);
    // Kvar måste vara något vi har: "elbil børn" blev annars laddboxar "til elbil".
    if (!bort.egenskap && !kvar.some((t) => t.ar > 0)) return { ids: [] };
    bada = medAlla(kvar);
  }
  // Raderna står mest omtyckt först. En vara som heter precis som ordet får ett försprång
  // på en åttondel av listan: lika bra är inte samma sak som lika känd.
  const forsprang = Math.round(index.ids.length / 8);
  const plats = (r: number, p: number) => (p % 10 === 1 ? r - forsprang : r);
  const ordnade = [...bada].sort((a, b) => Math.floor(b[1] / 2) - Math.floor(a[1] / 2) || plats(a[0], a[1]) - plats(b[0], b[1])).map(([r]) => r);
  const ids = [...ordnade.filter((r) => index.iLager[r]), ...ordnade.filter((r) => !index.iLager[r])].map((r) => index.ids[r]);
  return { ids, ...(strukket.length ? { strukket } : {}), ...(rettet ? { rettet } : {}) };
}

/** Ett ord i frågan. `isar`: orden som kunden skrev det med. */
interface Ord { o: string; s: string; sist: boolean; isar?: [string, string] }

/**
 * Kategorierna som frågan är ett namn eller sökord för ("løbegård til hund"), och
 * egenskaperna som kunden skrev till ("hvid"). Ett ord för sig slås upp i forOrdet.
 */
function frasen(index: Sokindex, orden: string[]): { kategorier: number[]; over: Set<string>; matt: boolean } | null {
  if (orden.length < 2) return null;
  const hela = index.fraser.get(frasnyckel(orden));
  if (hela) return { kategorier: hela, over: new Set(), matt: orden.some(arEgenskap) };
  const over = orden.filter(arEgenskap);
  const resten = orden.filter((o) => !arEgenskap(o));
  const utan = over.length > 0 && resten.length > 1 ? index.fraser.get(frasnyckel(resten)) : undefined;
  return utan ? { kategorier: utan, over: new Set(over), matt: false } : null;
}

/** Varorna som skriver ordet isär ("Mini drivhus" för minidrivhus), eller har kundens två ord. */
function tvaOrd(index: Sokindex, o: string, isar: [string, string] | undefined, t: Ordsvar): void {
  let delar = isar;
  const eget = (x: string) => former(x).some((f) => index.former.get(f)?.some((y) => (y & 3) === EGET));
  for (let k = 3; !delar && !t.egenskap && k <= o.length - 3; k++) if (eget(o.slice(k)) && eget(o.slice(0, k))) delar = [o.slice(0, k), o.slice(k)];
  if (!delar) return;
  const [a, b] = delar.map((x) => forOrdet(index, x, x, false));
  for (const [r, p] of a.poang) {
    const q = b.poang.get(r);
    // Utan kundens mellanslag krävs att båda är varan: "Seng med bord" är inget sengebord.
    if (q === undefined || (!isar && (p < P_VARAN || q < P_VARAN))) continue;
    const summa = Math.min((p + q) / 2, P_VARAN);
    if ((t.poang.get(r) ?? 0) < summa) t.poang.set(r, summa);
    if (p >= P_VARAN && q >= P_VARAN) t.ar++;
  }
}

/** Raderna som finns för varje ord, med summan (eller snittet). Egenskaperna krävs men ger ingen poäng. */
function medAlla(orden: Ordsvar[], snitt = false): Traffar {
  const raknas = orden.filter((t) => !t.egenskap).length || 1;
  const minst = orden.reduce((a, b) => (b.poang.size < a.poang.size ? b : a));
  const ut: Traffar = new Map();
  for (const r of minst.poang.keys()) {
    let summa = 0;
    let alla = true;
    for (const t of orden) {
      const p = t.poang.get(r);
      if (p === undefined) { alla = false; break; }
      if (!t.egenskap) summa += p;
    }
    if (alla) ut.set(r, (snitt ? summa / raknas : summa) || 1);
  }
  return ut;
}

/** Det längsta slutet av ett okänt ord som är ett ord vi har: "stuelampe" → lampe. */
function sistaLedet(index: Sokindex, o: string): string | null {
  for (let k = 3; k <= o.length - 4; k++) {
    const slut = o.slice(k);
    if (former(slut).some((f) => index.former.get(f)?.some((x) => (x & 3) >= HUVUD))) return slut;
  }
  return null;
}
/** Ordet som det skrivs, med æ, ø och å. */
function visa(index: Sokindex, o: string): string {
  const eget = index.former.get(o)?.find((x) => (x & 3) === EGET && index.ord[x >> 2] === o) ?? index.former.get(o)?.find((x) => (x & 3) === EGET);
  return eget === undefined ? o : index.ord[eget >> 2];
}

/** Varornas id, bäst först. */
export const sok = (index: Sokindex, fraga: string): string[] => sokMed(index, fraga).ids;
