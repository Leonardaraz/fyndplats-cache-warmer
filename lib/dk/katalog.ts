// Den danska butikens katalog: varorna, priserna och kategorierna ihopsatta. Ren
// modul: raderna kommer ur Wix (data.ts), och sidorna, sökningen och kassan läser här.
//
// ☠️ BARA EN VARA MED PRIS GÅR ATT KÖPA. Priset och lagret skrivs av motorn. Saknas
// raden, eller är varan stoppad, syns den inte i någon lista och korgen nekar den.
//
// ☠️ KORGEN BÄR BARA VARA, VARIANT OCH ANTAL. Summan räknas här, ur prislistan. Ett
// belopp i begäran läses aldrig.

import type { Film } from "./film.ts";
import { medlemspris } from "./medlemspris.ts";
import type { Fundnu } from "./fund.ts";
import { foerpris, type Prispunkt } from "./tilbud.ts";
import { oreAv } from "./pris.ts";
import { returslags } from "./returfragt.ts";

export interface Bild {
  /** Filens namn i Wix, som "b379ce_…~mv2.jpg". */
  id: string;
  b: number;
  h: number;
  alt?: string;
}
export interface Val {
  namn: string;
  varden: { namn: string; /** Plats i `bilder`. */ bilder?: number[] }[];
}
export interface Variant {
  id: string;
  /** Ett värde per val, i valens ordning. */
  val: string[];
  bild?: number;
}
export interface Varutext {
  intro: string;
  stycken?: [string, string][];
  punkter: string[];
  mal: [string, string][];
  skotsel?: string;
  fragor: [string, string][];
  sakerhet: string[];
}
export interface Vararad {
  _id: string;
  namn: string;
  adress: string;
  svenskAdress: string;
  aktiv: boolean;
  kategori: string;
  ordning: number;
  titel: string;
  beskrivning: string;
  text: Varutext;
  val: Val[];
  varianter: Variant[];
  bilder: Bild[];
  /** Paketets vikt i kilo och längsta sida i cm, för returfrakten. */
  paket?: { kg?: number; cm?: number };
  /** El eller batterier i varan: då står det var den lämnas när den är utsliten. */
  el?: boolean;
  /** Färgfamiljer och material, för filtren. */
  farver?: string[];
  mat?: string[];
  /** ☠️ Tillverkarens eget snitt, på alla köpares röster. Aldrig ett snitt av utvalda omdömen. */
  karakter?: { antal: number; snit: number };
  /** Står bara på en hel rad, inte i listan. */
  film?: Film;
}
export interface Prisrad {
  /** ☠️ `golv` er, hvad varen koster os, og må aldrig nå browseren. */
  varianter: { variant?: string; pris?: number; lager: number; golv?: number; hist?: Prispunkt[]; foer?: number }[];
  pris?: number;
  saljbar: boolean;
  skal: string[];
  /** Varen er dagens fund lige nu (lib/dk/fund.ts). */
  fund?: Fundnu;
}
export interface Kategoritext {
  stycken?: [string, string][];
  fragor?: [string, string][];
}
export interface Kategorirad {
  _id: string;
  namn: string;
  /** Avdelningens adress, eller null när raden är en avdelning. */
  avdelning: string | null;
  ordning: number;
  titel: string;
  beskrivning: string;
  /** Varor som ska stå först, eller som hör hemma här också. Resten kommer efter varans egen kategori. */
  varor: string[];
  /** En temasida ("Til dig med hund", avdelning "tema") samlar de här kategoriernas varor. */
  samler?: string[];
  /** Ord som kunder söker på, som "natbord" för sengeborde. */
  sokord?: string[];
  /** Miljöbilden överst på sidan och på startsidan. Utan den tas en ur varorna. */
  bild?: Bild;
  text?: Kategoritext;
}

export interface Kort {
  id: string;
  adress: string;
  namn: string;
  kategori: string;
  bild?: Bild;
  bild2?: Bild;
  pris: number;
  /** Har de köpbara varianterna olika pris? Då står det "Fra". */
  fran: boolean;
  /** Laveste pris de 30 dage før nedsættelsen, når varen er på tilbud. */
  foer?: number;
  iLager: boolean;
  /** Antal kvar när det är få, för "Kun N tilbage". */
  kvar?: number;
  farver?: string[];
  mat?: string[];
  /** Köparnas snittbetyg och antalet omdömen. */
  omt?: { antal: number; snit: number };
}
export type Avdelning = Kategorirad & { kategorier: Kategorirad[] };

export interface Katalog {
  varor: Map<string, Vararad>;
  priser: Map<string, Prisrad>;
  /** Bara de varor som syns i listor. */
  kort: Map<string, Kort>;
  /** adress → id, för varje sida som finns. */
  adresser: Map<string, string>;
  kategorier: Map<string, Kategorirad>;
  avdelningar: Avdelning[];
  listor: Map<string, Kort[]>;
}

/** Så få köpbara varor gör en tunn sida, och den ska inte in i Google. */
export const MINST_FOR_GOOGLE = 5;
const FA_KVAR = 5;

const prisvariant = (p: Prisrad | undefined, variantId: string | null) => p?.varianter.find((x) => x.variant === variantId) ?? p?.varianter.find((x) => !x.variant);

/** Medlemmets pris på varianten, eller null når rabatten ikke giver noget. */
export function variantMedlemspris(p: Prisrad | undefined, variantId: string | null, procent: number): number | null {
  // Rabatten gælder hverken tilbud eller dagens fund.
  const { pris, foer } = variantPris(p, variantId);
  return foer || p?.fund ? null : medlemspris(pris, prisvariant(p, variantId)?.golv, procent);
}

/** Prisminderne bliver til den førpris, der må vises i dag, og går ikke videre. */
export function medFoerpris(p: Prisrad, nuMs: number, aabnet: string | null): Prisrad {
  return {
    ...p,
    varianter: p.varianter.map(({ hist, ...v }) => {
      const foer = foerpris(hist, nuMs, aabnet);
      return foer ? { ...v, foer } : v;
    }),
  };
}

export function variantPris(p: Prisrad | undefined, variantId: string | null): { pris: number | null; lager: number; foer?: number } {
  const v = prisvariant(p, variantId);
  if (!v || typeof v.pris !== "number") return { pris: null, lager: 0 };
  return { pris: v.pris, lager: Math.max(0, Math.trunc(v.lager)), ...(v.foer ? { foer: v.foer } : {}) };
}

export function kortAv(v: Vararad, p: Prisrad | undefined): Kort | null {
  const alla = v.varianter.map((x) => variantPris(p, x.id)).filter((x): x is { pris: number; lager: number; foer?: number } => x.pris !== null);
  if (alla.length === 0) return null;
  const kopbara = alla.filter((x) => x.lager > 0);
  const visade = kopbara.length ? kopbara : alla;
  const priser = visade.map((x) => x.pris);
  const billigst = visade.reduce((a, b) => (b.pris < a.pris ? b : a));
  const lager = kopbara.reduce((s, x) => s + x.lager, 0);
  return {
    id: v._id,
    adress: v.adress,
    namn: v.namn,
    kategori: v.kategori,
    ...(v.bilder[0] ? { bild: v.bilder[0] } : {}),
    ...(v.bilder[1] ? { bild2: v.bilder[1] } : {}),
    pris: Math.min(...priser),
    fran: new Set(priser).size > 1,
    ...(billigst.foer ? { foer: billigst.foer } : {}),
    iLager: kopbara.length > 0,
    ...(lager > 0 && lager <= FA_KVAR ? { kvar: lager } : {}),
    ...(v.farver?.length ? { farver: v.farver } : {}),
    ...(v.mat?.length ? { mat: v.mat } : {}),
    ...(v.karakter ? { omt: v.karakter } : {}),
  };
}

/** Afdelingens eget billede, ellers en vares andet billede: det er oftest et miljøbillede. */
export function afdelingsbillede(k: Pick<Katalog, "kategorier" | "listor">, id: string, undtagen: ReadonlySet<string> = new Set()): Bild | undefined {
  const egen = k.kategorier.get(id)?.bild;
  if (egen) return egen;
  const kort = (k.listor.get(id) ?? []).filter((x) => !undtagen.has(x.id));
  return (kort.find((x) => x.bild2) ?? kort[0])?.bild2 ?? kort[0]?.bild;
}

const utsaldaSist = (k: Kort[]): Kort[] => [...k.filter((x) => x.iLager), ...k.filter((x) => !x.iLager)];
const iOrdning = (a: Kategorirad, b: Kategorirad) => a.ordning - b.ordning || a.namn.localeCompare(b.namn, "da");

/** Kun varer, køberne er glade for, rykker frem: flest bedømmelser først. */
const omtalt = ({ karakter: k }: Vararad): number => (k && k.snit >= 4 ? k.antal : 0);

export function byggKatalog(varorna: Vararad[], priser: Map<string, Prisrad>, kategorierna: Kategorirad[]): Katalog {
  const aktiva = varorna.filter((v) => v.aktiv);
  const varor = new Map(aktiva.map((v) => [v._id, v] as const));
  const kort = new Map<string, Kort>();
  for (const v of aktiva) {
    const k = kortAv(v, priser.get(v._id));
    if (k) kort.set(v._id, k);
  }
  const kategorier = new Map(kategorierna.map((k) => [k._id, k] as const));
  const avdelningar = kategorierna
    .filter((k) => !k.avdelning)
    .sort(iOrdning)
    .map((a) => ({ ...a, kategorier: kategorierna.filter((k) => k.avdelning === a._id).sort(iOrdning) }));
  const korten = (ids: string[]) => ids.flatMap((id) => kort.get(id) ?? []);
  const egna = new Map<string, Vararad[]>();
  for (const v of aktiva) {
    const l = egna.get(v.kategori);
    if (l) l.push(v);
    else egna.set(v.kategori, [v]);
  }
  const iKategorin = (id: string) => (egna.get(id) ?? []).sort((a, b) => omtalt(b) - omtalt(a) || a.ordning - b.ordning).map((v) => v._id);
  /** En ur varje kategori i taget, så att en temasida visar bredden redan i första raden. */
  const varvas = (listorna: string[][]) => Array.from({ length: Math.max(0, ...listorna.map((l) => l.length)) }, (_, i) => listorna.flatMap((l) => l[i] ?? [])).flat();
  /** Först varorna i radens egen lista, i den ordningen. Sedan resten av kategorins varor, de bäst omtyckta först. */
  const varornaI = (k: Kategorirad) => [...new Set([...k.varor, ...(k.samler ? varvas(k.samler.map(iKategorin)) : iKategorin(k._id))])];
  const listor = new Map<string, Kort[]>();
  for (const k of kategorierna) if (k.avdelning) listor.set(k._id, utsaldaSist(korten(varornaI(k))));
  for (const a of avdelningar) listor.set(a._id, utsaldaSist(korten([...new Set([...a.kategorier.flatMap(varornaI), ...varornaI(a)])])));
  return { varor, priser, kort, adresser: new Map(aktiva.map((v) => [v.adress, v._id] as const)), kategorier, avdelningar, listor };
}

export const visasForGoogle = (lista: Kort[]): boolean => lista.filter((k) => k.iLager).length >= MINST_FOR_GOOGLE;

/** Startsidans topp: de valda varorna som går att köpa, sedan reserven tills raden är full. */
export function startsidansVaror(k: Katalog, valda: string[], reserv: Kort[], antal: number): Kort[] {
  const egna = valda.flatMap((adress) => k.kort.get(k.adresser.get(adress) ?? "") ?? []).filter((x) => x.iLager);
  return [...new Map([...egna, ...reserv].map((x) => [x.id, x] as const)).values()].slice(0, antal);
}

// ─── Korgen ─────────────────────────────────────────────

/** Raden som webbläsaren skickar: vara, variant och antal. */
export interface Korgrad {
  v: string;
  t: string | null;
  n: number;
}
/** vaek: finns inte längre. udsolgt: slut. faerre: färre kvar än kunden ville ha. */
export type Radstatus = "ok" | "faerre" | "udsolgt" | "vaek";
export interface Raknadrad {
  v: string;
  t: string | null;
  namn: string;
  adress: string | null;
  val: string[];
  bild?: Bild;
  prisOre: number;
  /** Den almindelige pris, når medlemsprisen gælder. */
  foerOre?: number;
  antal: number;
  /** Så många går att köpa. */
  hogst: number;
  status: Radstatus;
  /** För stor för vanlig post, eller okänt: då står returfrakten i kassan. */
  retur?: "stor" | "ukendt";
  /** Raden er købt som dagens fund, på det her trin. */
  fund?: string;
  fundTrin?: number;
}
export interface Raknad {
  rader: Raknadrad[];
  sumOre: number;
  antal: number;
  /** Falskt så fort något skiljer sig från det kunden bad om. */
  ok: boolean;
}

export const HOGST_RADER = 40;
export const HOGST_PER_RAD = 20;

export function lasRader(x: unknown): Korgrad[] | null {
  if (!Array.isArray(x)) return null;
  const ut = new Map<string, Korgrad>();
  for (const r of x.slice(0, 200)) {
    const { v, t, n } = (r ?? {}) as Record<string, unknown>;
    if (typeof v !== "string" || !v || !(t === null || typeof t === "string") || typeof n !== "number" || !Number.isInteger(n) || n < 1) return null;
    const nyckel = `${v} ${t ?? ""}`;
    const forra = ut.get(nyckel);
    if (forra) forra.n += n;
    else ut.set(nyckel, { v, t, n });
  }
  return [...ut.values()].slice(0, HOGST_RADER);
}

/** `procent` er medlemsrabatten for den, der er logget ind. */
export function raknaKurv(begaran: unknown, k: Pick<Katalog, "varor" | "priser">, procent = 0): Raknad {
  const rader = lasRader(begaran);
  if (!rader || rader.length === 0) return { rader: [], sumOre: 0, antal: 0, ok: false };
  const ut = rader.map((r): Raknadrad => {
    const vara = k.varor.get(r.v);
    const variant = vara?.varianter.find((x) => x.id === r.t);
    if (!vara || !variant) return { v: r.v, t: r.t, namn: vara?.namn ?? "", adress: vara?.adress ?? null, val: [], prisOre: 0, antal: 0, hogst: 0, status: "vaek" };
    const p = k.priser.get(r.v);
    const { pris: normal, lager } = variantPris(p, variant.id);
    const medlem = variantMedlemspris(p, variant.id, procent);
    const pris = medlem ?? normal;
    const hogst = pris === null ? 0 : Math.min(lager, HOGST_PER_RAD);
    const antal = Math.min(r.n, hogst);
    const bild = vara.bilder[variant.bild ?? 0] ?? vara.bilder[0];
    const slags = returslags(vara.paket);
    return {
      v: r.v,
      t: r.t,
      namn: vara.namn,
      adress: vara.adress,
      val: variant.val.filter(Boolean),
      ...(bild ? { bild } : {}),
      prisOre: pris === null ? 0 : oreAv(pris),
      ...(medlem !== null && normal !== null ? { foerOre: oreAv(normal) } : {}),
      antal,
      hogst,
      status: antal === 0 ? "udsolgt" : antal < r.n ? "faerre" : "ok",
      ...(slags === "pakke" ? {} : { retur: slags }),
      ...(p?.fund ? { fund: p.fund.id, fundTrin: p.fund.trin } : {}),
    };
  });
  return {
    rader: ut,
    sumOre: ut.reduce((s, r) => s + r.prisOre * r.antal, 0),
    antal: ut.reduce((s, r) => s + r.antal, 0),
    ok: ut.every((r) => r.status === "ok"),
  };
}
