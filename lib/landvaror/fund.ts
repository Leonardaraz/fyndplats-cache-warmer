// Dagens fynd i ett annat land: priset sjunker varje timme tills någon köper.
//
// Samma stege som i Sverige (lib/auction/engine.ts), men här skrivs hela dagens stege en
// gång, på morgonen. Butiken räknar ut priset ur klockan, och köpet räknar likadant. Inget
// pris skrivs om under dagen, och ingen tick behövs.
//
// ☠️ DET ÖVERSTRUKNA PRISET ÄR STARTPRISET. Det får bara stå där när det är det lägsta
// priset de trettio dagarna före. Därför väljs bara varor vars prisminne täcker hela
// perioden utan ett lägre pris, och aldrig en vara som varit dagens fynd i samma period.
//
// ☠️ TIDEN FÖRE ÖPPNINGEN RÄKNAS INTE: ingen kunde köpa varan till priset.

import type { Landsprisrad, Landsprisvariant, Prispunkt } from "../aosom/landspris";
import type { Saljland } from "../aosom/landsortiment";
import { AUCTION_DAY_HOURS, buildLadder, MAX_DISCOUNT, nextStartAt, up9 } from "../auction/engine";

export const ANTAL = 10;
/** Trettio dagar och ett dygn till, som i den svenska spärren (lib/auction/trettio-dagar.ts). */
const PERIOD = 31;
/** Högsta ordinarie pris för ett fynd, i landets valuta. */
const PRISTAK: Record<Saljland, number> = { DK: 1500 };
/** Mindre än så är ingen sänkning att vänta på. */
const MINST_FALL = 0.05;
const MINST_LAGER = 2;
const BRA_SNITT = 4;
const BRA_ROSTER = 5;

export interface Fundvara {
  id: string;
  kategori: string;
  aktiv: boolean;
  snit?: number;
  antal?: number;
}

/** En rad i landets samling. Butiken läser den, och skriver `solgt` när någon har köpt. */
export interface Fundrad {
  _id: string;
  vare: string;
  /** "ÅÅÅÅ-MM-DD" i landets tid. */
  dag: string;
  plads: number;
  fra: string;
  til: string;
  varianter: { variant: string | null; stige: number[] }[];
  solgt?: string;
  /** Steget varan såldes på. */
  solgtTrin?: number;
}

const DYGN = 86_400_000;
const plus = (dag: string, n: number) => new Date(Date.parse(`${dag}T00:00:00Z`) + n * DYGN).toISOString().slice(0, 10);

/** Samma dag ger samma ordning, en annan dag en annan. */
function blanda(text: string): number {
  let h = 0x811c9dc5;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h;
}

/** Variantens stege, eller null när den inte får vara ett fynd. */
function stege(v: Landsprisvariant & { pris: number }, gransdag: string, tak: number): number[] | null {
  if (v.golv === null || v.pris > tak || !v.hist.length || v.hist[0][0] > gransdag) return null;
  // Priset som gällde när perioden började hör med, även om det sattes långt innan.
  const iPerioden = v.hist.filter((_, i) => (v.hist[i + 1]?.[0] ?? "9999") > gransdag);
  if (Math.min(...iPerioden.map(([, p]) => p)) < v.pris) return null;
  const golv = Math.max(v.golv, up9(v.pris * (1 - MAX_DISCOUNT)));
  return golv <= v.pris * (1 - MINST_FALL) ? buildLadder(v.pris, golv) : null;
}

export function valjFund(u: {
  land: Saljland;
  nuMs: number;
  /** Dagen butiken öppnade i landet. */
  aabnet: string | null;
  varor: readonly Fundvara[];
  priser: ReadonlyMap<string, Landsprisrad>;
  tidigare: readonly Fundrad[];
}): Fundrad[] {
  const fra = nextStartAt(u.nuMs);
  const dag = fra.slice(0, 10);
  const gransdag = plus(dag, -PERIOD);
  if (!u.aabnet || u.aabnet > gransdag) return [];
  const nyss = new Set(u.tidigare.filter((f) => f.dag > gransdag).map((f) => f.vare));

  const kandidater = u.varor.flatMap((v) => {
    const p = u.priser.get(v.id);
    if (!v.aktiv || !p?.saljbar || p.skal.length > 0 || nyss.has(v.id)) return [];
    const medPris = p.varianter.filter((x): x is Landsprisvariant & { pris: number } => x.pris !== null);
    if (medPris.reduce((s, x) => s + x.lager, 0) < MINST_LAGER) return [];
    const varianter = medPris.flatMap((x) => {
      const stige = stege(x, gransdag, PRISTAK[u.land]);
      return stige ? [{ variant: x.variant, stige }] : [];
    });
    if (varianter.length === 0 || varianter.length < medPris.length) return [];
    const bra = (v.snit ?? 0) >= BRA_SNITT && (v.antal ?? 0) >= BRA_ROSTER;
    return [{ v, varianter, bra, plats: blanda(dag + v.id) }];
  });
  kandidater.sort((a, b) => Number(b.bra) - Number(a.bra) || a.plats - b.plats);

  const valda: typeof kandidater = [];
  const perKategori = new Map<string, number>();
  for (const hogst of [1, 2]) {
    for (const k of kandidater) {
      if (valda.length === ANTAL) break;
      const n = perKategori.get(k.v.kategori) ?? 0;
      if (n >= hogst || valda.includes(k)) continue;
      perKategori.set(k.v.kategori, n + 1);
      valda.push(k);
    }
  }
  const til = new Date(Date.parse(fra) + AUCTION_DAY_HOURS * 3_600_000).toISOString();
  return valda.map((k, i) => ({ _id: `${dag}-${k.v.id.slice(0, 8)}`, vare: k.v.id, dag, plads: i + 1, fra, til, varianter: k.varianter }));
}

/**
 * Lägger dagens lägsta pris i prisminnet när ett fynd är över. Utan det hade butiken nästa
 * vecka kunnat stryka över ett pris som inte var det lägsta de trettio dagarna före.
 */
export function medFundpriser(
  fore: Record<string, unknown> | undefined,
  fynd: readonly Fundrad[] | undefined,
  idag: string,
): Record<string, unknown> | undefined {
  if (!fore || !fynd?.length) return fore;
  const forut = (fore.varianter ?? []) as { variant?: string | null; hist?: Prispunkt[] }[];
  const varianter = forut.map((v) => {
    let hist = v.hist ?? [];
    for (const f of fynd) {
      const stige = f.varianter.find((x) => (x.variant ?? null) === (v.variant ?? null))?.stige;
      if (!stige || f.dag >= idag || hist.length === 0) continue;
      const lagst = stige[Math.min(f.solgtTrin ?? stige.length - 1, stige.length - 1)];
      if (lagst >= stige[0] || hist.some(([d, p]) => d === f.dag && p === lagst)) continue;
      const efter = plus(f.dag, 1);
      const fram = hist.filter(([d]) => d <= f.dag);
      const sedan = hist.filter(([d]) => d > f.dag);
      if (fram.length === 0) continue;
      const vanligt = fram[fram.length - 1][1];
      hist = [...fram, [f.dag, lagst], ...(sedan[0]?.[0] === efter ? [] : [[efter, vanligt] as Prispunkt]), ...sedan];
    }
    return hist === (v.hist ?? hist) ? v : { ...v, hist };
  });
  return varianter.every((v, i) => v === forut[i]) ? fore : { ...fore, varianter };
}

export interface FundDeps {
  aabnet(): Promise<string | null>;
  /** Fynden från och med en dag. */
  rader(franDag: string): Promise<Fundrad[]>;
  varor(): Promise<Fundvara[]>;
  priser(): Promise<Map<string, Landsprisrad>>;
  spara(rader: Fundrad[]): Promise<{ fel: number }>;
  nu(): number;
}

export async function korFund(
  land: Saljland,
  val: { dryRun: boolean },
  deps: FundDeps,
): Promise<{ dag: string; fund: number; fel: number; skal?: "inte_oppet" | "redan_valda" }> {
  const nuMs = deps.nu();
  const dag = nextStartAt(nuMs).slice(0, 10);
  const gransdag = plus(dag, -PERIOD);
  const aabnet = await deps.aabnet();
  if (!aabnet || aabnet > gransdag) return { dag, fund: 0, fel: 0, skal: "inte_oppet" };
  const tidigare = await deps.rader(gransdag);
  if (tidigare.some((f) => f.dag === dag)) return { dag, fund: 0, fel: 0, skal: "redan_valda" };
  const [varor, priser] = await Promise.all([deps.varor(), deps.priser()]);
  const valda = valjFund({ land, nuMs, aabnet, varor, priser, tidigare });
  const { fel } = val.dryRun || valda.length === 0 ? { fel: 0 } : await deps.spara(valda);
  return { dag, fund: valda.length, fel };
}
