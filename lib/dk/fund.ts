// Dagens fund: prisen falder hver time, til nogen køber. Rent modul.
//
// Motoren vælger varerne om morgenen og skriver hele dagens priser i én række pr. vare
// (land-fund). Her regnes prisen ud af klokken, ens for siden, kurven og kassen.
//
// ☠️ DEN OVERSTREGEDE PRIS ER STARTPRISEN. Motoren vælger kun varer, hvor den har været den
// laveste i 30 dage (prismærkningsbekendtgørelsens § 9 a, stk. 3 om gradvise nedsættelser).
//
// ☠️ PRISERNE LÆNGERE FREMME MÅ IKKE NÅ BROWSEREN: så ventede alle til den sidste time.

import { kortAv, type Katalog, type Kort, type Prisrad } from "./katalog.ts";

export interface Fund {
  id: string;
  vare: string;
  dag: string;
  plads: number;
  fra: number;
  til: number;
  varianter: { variant: string | null; stige: number[] }[];
  solgt: boolean;
  solgtTrin?: number;
}
/** Det, siden må vide om et fund lige nu. */
export interface Fundnu {
  id: string;
  trin: number;
  til: number;
  /** Næste gang, prisen falder. Mangler, når den ikke falder mere. */
  naeste?: number;
}

const TRIN_MS = 3_600_000;
/** Kassen holder prisen lidt længere, end siden viser den. Ellers mødte den, der skrev sin
 *  adresse, da dagen sluttede, en højere pris end den på siden. */
export const FRIST_MS = 30 * 60_000;

export function trinNu(f: Fund, nuMs: number, frist = 0): number | null {
  if (f.solgt || nuMs < f.fra || nuMs >= f.til + frist) return null;
  return Math.min(Math.floor((nuMs - f.fra) / TRIN_MS), f.varianter[0].stige.length - 1);
}

/** Prisrækken, som den er på dette tidspunkt. Uden et fund i gang: den samme række. */
export function medFund(p: Prisrad, f: Fund | undefined, nuMs: number, frist = 0): Prisrad {
  const trin = f ? trinNu(f, nuMs, frist) : null;
  if (!f || trin === null) return p;
  const naeste = f.varianter[0].stige.findIndex((_, i) => i > trin && f.varianter.some((v) => v.stige[i] < v.stige[trin]));
  return {
    ...p,
    fund: { id: f.id, trin, til: f.til, ...(naeste > 0 ? { naeste: f.fra + naeste * TRIN_MS } : {}) },
    varianter: p.varianter.map((x) => {
      const v = { ...x };
      delete v.foer;
      const stige = f.varianter.find((x) => (x.variant ?? undefined) === v.variant)?.stige;
      if (!stige || typeof v.pris !== "number") return v;
      const foer = Math.min(stige[0], v.pris);
      return stige[trin] < foer ? { ...v, pris: stige[trin], foer } : { ...v, pris: foer };
    }),
  };
}

export function tillFund(r: Record<string, unknown> | null | undefined): Fund | null {
  if (!r) return null;
  const fra = Date.parse(String(r.fra));
  const til = Date.parse(String(r.til));
  const varianter = (Array.isArray(r.varianter) ? r.varianter : []).map((v: { variant?: unknown; stige?: unknown }) => ({
    variant: typeof v?.variant === "string" && v.variant ? v.variant : null,
    stige: Array.isArray(v?.stige) ? (v.stige as unknown[]).map(Number) : [],
  }));
  const falder = (s: number[]) => s.length > 1 && s.length === varianter[0].stige.length && s.every((x, i) => x > 0 && (i === 0 || x <= s[i - 1]));
  if (!r._id || !r.vare || !(til > fra) || varianter.length === 0 || !varianter.every((v) => falder(v.stige))) return null;
  return {
    id: String(r._id),
    vare: String(r.vare),
    dag: String(r.dag),
    plads: Number(r.plads) || 0,
    fra,
    til,
    varianter,
    solgt: Boolean(r.solgt),
    ...(typeof r.solgtTrin === "number" ? { solgtTrin: r.solgtTrin } : {}),
  };
}

export interface Fundkort {
  kort: Kort;
  til: number;
  naeste?: number;
}
const SOLGTE = 6;
/** Det, siden viser: dem, der er i gang, og de sidst solgte med den pris, de gik for. */
export function dagensFund(k: Pick<Katalog, "varor" | "priser">, alle: readonly Fund[], nuMs: number): { aktive: Fundkort[]; solgte: { kort: Kort; pris: number }[] } {
  const aktive: Fundkort[] = [];
  const solgte: { kort: Kort; pris: number }[] = [];
  for (const f of alle) {
    const v = k.varor.get(f.vare);
    const p = k.priser.get(f.vare);
    const nu = p && medFund(p, f, nuMs);
    const kort = v && nu && kortAv(v, nu);
    if (!kort) continue;
    if (nu.fund) {
      if (kort.iLager) aktive.push({ kort, til: f.til, ...(nu.fund.naeste ? { naeste: nu.fund.naeste } : {}) });
    } else if (f.solgt) solgte.push({ kort, pris: Math.min(...f.varianter.map((x) => x.stige[f.solgtTrin ?? 0])) });
  }
  return { aktive, solgte: solgte.slice(0, SOLGTE) };
}

/** Jobbet, der bygger sider om, kører hvert kvarter. To kørsler til ser det samme skift: så gør det intet, at en udebliver. */
const TILBAGE = 35 * 60_000;
/** Varerne, hvis pris lige er skiftet: ved start, ved hvert fald og ved dagens slutning. */
export function skiftede(alle: readonly Fund[], nuMs: number): string[] {
  return alle.filter((f) => {
    const siden = nuMs - f.fra;
    if (siden < 0 || nuMs >= f.til + TILBAGE) return false;
    return siden % TRIN_MS < TILBAGE && (nuMs >= f.til || !f.solgt);
  }).map((f) => f.vare);
}

/** "14.00" i dansk tid, som en dansk butik skriver det. */
export function fundTider(ms: number): string {
  const [t, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Copenhagen", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms)).split(":");
  return `${Number(t)}.${m}`;
}
