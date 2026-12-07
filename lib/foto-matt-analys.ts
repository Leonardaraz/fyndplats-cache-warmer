// Måttlinjer på produktens egen bild (Leonard 2026-12-06: "plockar huvudbildens
// linjer och ritar måttlinjer automatiskt"). Ersätter den generiska lådskissen.
//
// Varans ram läses ur en liten kopia av huvudbilden (lib/foto-matt.ts): allt
// som inte är vitt är varan. Linjerna ritas bara när bilden visar EN vara på
// vit botten och ramens proportioner stämmer med måtten. Prov på nio möbler
// 2026-12-06 visade varför spärrarna behövs:
//   - ☠️ 2-pack barstolar: en linje över båda stolarna, märkt med EN stols bredd.
//   - ☠️ Fåtölj med fotpall: bredden tog med fotpallen.
//   - ☠️ Lyftbart soffbord med skivan uppfälld: höjdlinjen spände över den
//     lyfta skivan men var märkt med höjden med skivan nere.
//   - ☠️ Vitt lyftbord på vit botten: ramen fick bara med de mörka delarna.
// Namnspärren tar de två första, proportionsspärren de två sista. Bara
// huvudbilden prövas: galleriets andra bild är miljöbilden, och längre bak
// finns närbilder av en detalj, där linjerna skulle ljuga om hela varan.
// Klarar huvudbilden inte spärrarna visas bara tabellen.
//
// Ren modul utan importer: node --test kör den direkt.

/** Varans ram: vänster, höger, topp och botten. */
export type Ram = { l: number; r: number; t: number; b: number };
export type Analys = {
  /** Hörnen är vita: bilden är tagen mot vit botten. */
  vitBotten: boolean;
  /** Antal sammanhängande ytor som är minst 3 % av allt som inte är vitt. */
  delar: number;
  /** Största ytans andel av allt som inte är vitt. */
  andel: number;
  /** Största ytans ram i bildpunkter, kanterna inräknade. */
  ram: Ram | null;
};

/** Ljusare än så här i alla tre kanalerna räknas som vit botten. */
const VIT = 236;

/**
 * Bildens pixlar (RGB eller RGBA, rad för rad) → varans ram och antal delar.
 * Sammanhängande ytor räknas med åtta grannar.
 */
export function analysera(data: Uint8Array, w: number, h: number, kanaler: number): Analys {
  const n = w * h;
  const mork = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * kanaler;
    const tackt = kanaler < 4 || data[p + 3] > 16;
    mork[i] = tackt && Math.min(data[p], data[p + 1], data[p + 2]) < VIT ? 1 : 0;
  }
  let horn = 0;
  const k = Math.max(2, Math.round(Math.min(w, h) / 40));
  for (const [cx, cy] of [[0, 0], [w - k, 0], [0, h - k], [w - k, h - k]]) {
    for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) horn += mork[(cy + dy) * w + cx + dx];
  }
  const etikett = new Int32Array(n).fill(-1);
  const ytor: (Ram & { n: number })[] = [];
  const ko: number[] = [];
  for (let s = 0; s < n; s++) {
    if (!mork[s] || etikett[s] >= 0) continue;
    const yta = { n: 0, l: w, r: 0, t: h, b: 0 };
    etikett[s] = ytor.length;
    ko.push(s);
    while (ko.length) {
      const p = ko.pop()!;
      const x = p % w;
      const y = (p - x) / w;
      yta.n++;
      if (x < yta.l) yta.l = x;
      if (x > yta.r) yta.r = x;
      if (y < yta.t) yta.t = y;
      if (y > yta.b) yta.b = y;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
          const q = ny * w + nx;
          if (mork[q] && etikett[q] < 0) {
            etikett[q] = ytor.length;
            ko.push(q);
          }
        }
      }
    }
    ytor.push(yta);
  }
  ytor.sort((a, b) => b.n - a.n);
  const totalt = ytor.reduce((s, y) => s + y.n, 0);
  const storsta = ytor[0];
  return {
    vitBotten: horn === 0,
    delar: ytor.filter((y) => y.n >= totalt * 0.03).length,
    andel: storsta ? storsta.n / totalt : 0,
    ram: storsta ? { l: storsta.l, r: storsta.r, t: storsta.t, b: storsta.b } : null,
  };
}

/**
 * Namn som säger att bilden visar mer än en sak: 2-pack, 4 st, set, sats,
 * grupp (matgrupp, sittgrupp) och fotpall. Också i sammansättningar
 * (verktygsset, hylsnyckelsats): en vara för mycket i spärren kostar bara
 * bilden, tabellen står kvar. Inte "par": i möblernas namn är det nästan
 * alltid vad varan rymmer ("skoskåp för 16 par").
 */
export const FLERA_I_NAMNET = /\d+\s*-?\s*(?:pack|st)\b|(?:set|sats|grupp)\b|fotpall/i;

/** Hur långt ramens proportioner får skilja från måttens: bilden är ofta tagen snett. */
export const PROPORTION = { min: 0.65, max: 1.55 } as const;

/**
 * Får bilden måttlinjer? `bredd` och `hojd` är varans mått i cm. Kräver vit
 * botten, en enda vara som täcker minst en fjärdedel av bilden åt båda hållen,
 * och proportioner inom PROPORTION.
 */
export function dugerForLinjer(a: Analys, w: number, h: number, bredd: number, hojd: number): boolean {
  if (!a.vitBotten || a.delar !== 1 || a.andel < 0.9 || !a.ram) return false;
  const rw = a.ram.r - a.ram.l + 1;
  const rh = a.ram.b - a.ram.t + 1;
  if (rw < w * 0.25 || rh < h * 0.25) return false;
  if (!(bredd > 0) || !(hojd > 0)) return false;
  const kvot = rw / rh / (bredd / hojd);
  return kvot >= PROPORTION.min && kvot <= PROPORTION.max;
}

// ── Ritningen ────────────────────────────────────────────────────────────────
// Allt i figurens egna enheter, ungefär en CSS-pixel: bilden ryms i en ruta på
// RUTA × RUTA, och figuren visas aldrig större än så (components/matt-sektion).

const RUTA = 250;
/** Måttlinjens avstånd från varans kant. */
const AVSTAND = 14;
/** Halva etikettens höjd, och en uppskattad bredd per tecken (12,5 px fet stil). */
const HALV_HOJD = 9;
const TECKEN = 7.4;
const KANT = 4;

/**
 * Måttens etiketter: en vit kapsel runt texten (11,5 px halvfet, Leonard valde
 * 3D-studion 2026-12-06). Kapseln är smalare än platsen som TECKEN och KANT
 * håller åt etiketten, och lägre än HALV_HOJD + KANT åt båda hållen.
 */
export const ETIKETT = { hojd: 19, tecken: 6.7, luft: 16 } as const;
export const etikettBredd = (text: string) => Math.round((text.length * ETIKETT.tecken + ETIKETT.luft) * 10) / 10;

export type Rektangel = { x: number; y: number; w: number; h: number };
export type Ritning = {
  /** Hela figuren: bilden plus linjer och etiketter som hamnar utanför den. */
  ruta: Rektangel;
  /** Bildens plats i figuren. */
  bild: Rektangel;
  /** Vågrät linje under varan och lodrät linje till vänster om den. */
  vagrat: { x1: number; x2: number; y: number };
  lodrat: { x: number; y1: number; y2: number };
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Var bilden, linjerna och etiketterna hamnar. `format` är bildens bredd delat
 * med höjd, `ram` varans ram som andelar (0–1) av bildens bredd och höjd, och
 * texterna etiketterna, för att figuren ska rymma dem.
 */
export function mattRitning(format: number, ram: Ram, vagratText: string, lodratText: string): Ritning {
  const bw = format >= 1 ? RUTA : RUTA * format;
  const bh = format >= 1 ? RUTA / format : RUTA;
  const vagrat = { x1: r1(ram.l * bw), x2: r1(ram.r * bw), y: r1(ram.b * bh + AVSTAND) };
  const lodrat = { x: r1(ram.l * bw - AVSTAND), y1: r1(ram.t * bh), y2: r1(ram.b * bh) };
  const mittX = (vagrat.x1 + vagrat.x2) / 2;
  const mittY = (lodrat.y1 + lodrat.y2) / 2;
  const halvV = (TECKEN * vagratText.length) / 2 + KANT;
  const halvL = (TECKEN * lodratText.length) / 2 + KANT;
  const x0 = Math.min(0, lodrat.x - HALV_HOJD - KANT, mittX - halvV - KANT);
  const x1 = Math.max(bw, mittX + halvV + KANT);
  const y0 = Math.min(0, mittY - halvL - KANT);
  const y1 = Math.max(bh, vagrat.y + HALV_HOJD + KANT, mittY + halvL + KANT);
  return {
    ruta: { x: r1(x0), y: r1(y0), w: r1(x1 - x0), h: r1(y1 - y0) },
    bild: { x: 0, y: 0, w: r1(bw), h: r1(bh) },
    vagrat,
    lodrat,
  };
}
