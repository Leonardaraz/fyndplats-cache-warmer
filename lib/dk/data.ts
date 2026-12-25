// Läser den danska butikens rader ur Wix. Bara på servern.
//
// Sidorna läser en sparad kopia (`hamtaKatalog`), högst en kvart gammal. Korgen och
// kassan läser varan, priset och lagret på nytt varje gång (`farskRakning`), så en vara
// som sålt slut eller fått nytt pris upptäcks före betalningen.
//
// DK_DATA: en sökväg till en JSON-fil med samma rader, för att köra butiken lokalt
// utan nycklar. Gäller aldrig hos Vercel.

import { readFile } from "node:fs/promises";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { allaRader, fraga, hamta, type Rad } from "../wix-lager";
import { tillIndlaeg, type Indlaeg } from "./blog";
import { tillOmtaler, type Omtale } from "./omtaler";
import { dagensFund, FRIST_MS, medFund, tillFund, type Fund } from "./fund";
import { byggKatalog, medFoerpris, raknaKurv, type Katalog, type Raknad, type Vararad } from "./katalog";
import { tolkaInstallningar, type Installningar } from "./lage";
import { tillKategori, tillPris, tillVara } from "./rader";
import { K_DK } from "./samlingar";
import { byggSokindex, type Sokindex } from "./sok";

/** Det listorna, sökningen och menyn behöver. Hela raden läses bara för varans egen sida,
 *  korgen och flödena. */
const LISTFALT = ["_id", "namn", "adress", "svenskAdress", "aktiv", "kategori", "ordning", "titel", "beskrivning", "val", "varianter", "kortbilder", "paket", "farver", "mat", "karakter"];
/** Raderna läses och sparas i sexton delar, efter första tecknet i id:t. Nexts gräns för ett
 *  sparat svar är 2 MB, och en ändrad vara ska inte göra hela listan gammal. */
const DELAR = [..."0123456789abcdef"];
const SEKUNDER = 600;
/** Listorna läses om mer sällan än varans egen sida: raderna byggs om i motorn en gång i
 *  timmen, och korgen och kassan läser ändå priset och lagret på nytt. */
const SEKUNDER_VAROR = 3600;
const SEKUNDER_PRISER = 1200;
const MINNE_MS = 300_000;

interface Fil {
  varor?: Rad[];
  priser?: Rad[];
  kategorier?: Rad[];
  blog?: Rad[];
  fund?: Rad[];
  omtaler?: Rad[];
  installningar?: Rad;
}
const lokalFil = process.env.VERCEL ? undefined : process.env.DK_DATA;
const lasFil = async (): Promise<Fil> => JSON.parse(await readFile(lokalFil!, "utf8")) as Fil;

const sparad = <T,>(namn: string, las: () => Promise<T>, sekunder = SEKUNDER) => unstable_cache(las, ["dk", namn], { revalidate: sekunder, tags: ["dk", `dk-${namn}`] });
const iDelar = (namn: string, samling: string, falt: string[], sekunder: number) => {
  const delar = DELAR.map((d) => sparad(`${namn}-${d}`, () => allaRader(samling, { filter: { _id: { $startsWith: d } }, falt }), sekunder));
  return async () => (await Promise.all(delar.map((las) => las()))).flat();
};
const lasVaror = iDelar("varor", K_DK.varor, LISTFALT, SEKUNDER_VAROR);
const lasPriser = iDelar("priser", K_DK.priser, ["_id", "varianter", "pris", "saljbar", "skal"], SEKUNDER_PRISER);
const lasKategorier = sparad("kategorier", () => allaRader(K_DK.kategorier));
const lasInstallningar = sparad("installningar", () => hamta(K_DK.installningar, "default"), 60);

export type Butik = Katalog & { index: Sokindex };

async function lasButiken(): Promise<Butik> {
  const { aabnet } = await hamtaInstallningar();
  const [varor, priser, kategorier] = lokalFil
    ? await lasFil().then((f) => [f.varor ?? [], f.priser ?? [], f.kategorier ?? []] as const)
    : await Promise.all([lasVaror(), lasPriser(), lasKategorier()]);
  const katalog = byggKatalog(
    varor.flatMap((r) => tillVara(r) ?? []),
    new Map(priser.map((r) => [String(r._id), medFoerpris(tillPris(r), Date.now(), aabnet)] as const)),
    kategorier.flatMap((r) => tillKategori(r) ?? []),
  );
  const index = byggSokindex(
    [...katalog.kort.values()].map((k) => {
      const v = katalog.varor.get(k.id)!;
      const kat = katalog.kategorier.get(v.kategori);
      return { id: k.id, namn: v.namn, kategori: kat?.namn ?? "", sokord: kat?.sokord ?? [], val: v.val.flatMap((x) => x.varden.map((w) => w.namn)), iLager: k.iLager };
    }),
  );
  return { ...katalog, index };
}

let minne: { tid: number; butik: Promise<Butik> } | null = null;

export function hamtaKatalog(): Promise<Butik> {
  if (!minne || Date.now() - minne.tid > MINNE_MS) {
    const butik = lasButiken();
    minne = { tid: Date.now(), butik };
    // Ett fel sparas inte: nästa besök läser om.
    butik.catch(() => {
      if (minne?.butik === butik) minne = null;
    });
  }
  return minne.butik;
}

/** Hela raden, med alla bilder och texten, för varans egen sida. */
export async function hamtaVara(id: string): Promise<Vararad | null> {
  const rad = lokalFil
    ? (await lasFil()).varor?.find((r) => r._id === id)
    : await unstable_cache(() => hamta(K_DK.varor, id), ["dk", "vara", id], { revalidate: SEKUNDER, tags: ["dk", `dk-vara-${id}`] })();
  return tillVara(rad);
}

/** Hela rader för flödena, som behöver alla bilder. Sparas inte: flödet sparas i stället. */
export async function hamtaHelaVaror(): Promise<Map<string, Vararad>> {
  const rader = lokalFil ? ((await lasFil()).varor ?? []) : await allaRader(K_DK.varor, { falt: LISTFALT.map((f) => (f === "kortbilder" ? "bilder" : f)) });
  return new Map(rader.flatMap((r) => tillVara(r) ?? []).map((v) => [v._id, v] as const));
}

const lasBlog = sparad("blog", () => allaRader(K_DK.blog, { falt: ["_id", "titel", "overskrift", "beskrivelse", "dato", "billede"] }));
/** Indlæggene, nyeste først, uden brødteksten. Et indlæg med en dato længere fremme venter. */
export async function hamtaBlog(): Promise<Indlaeg[]> {
  const rader = lokalFil ? ((await lasFil()).blog ?? []) : await lasBlog();
  const idag = new Date().toISOString().slice(0, 10);
  return rader.flatMap((r) => tillIndlaeg(r) ?? []).filter((p) => p.dato <= idag).sort((a, b) => (a.dato < b.dato ? 1 : a.dato > b.dato ? -1 : a.slug.localeCompare(b.slug)));
}
export async function hamtaIndlaeg(slug: string): Promise<Indlaeg | null> {
  if (!(await hamtaBlog()).some((p) => p.slug === slug)) return null;
  return tillIndlaeg(lokalFil ? (await lasFil()).blog?.find((r) => r._id === slug) : await unstable_cache(() => hamta(K_DK.blog, slug), ["dk", "blog", slug], { revalidate: SEKUNDER, tags: ["dk", "dk-blog"] })());
}

/** Ugens fund, også dem der er solgt eller slut. */
const lasFund = sparad("fund", () => allaRader(K_DK.fund, { filter: { dag: { $gte: new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10) } } }), 300);
export async function hamtaFund(): Promise<Fund[]> {
  const rader = lokalFil ? ((await lasFil()).fund ?? []) : await lasFund();
  return rader.flatMap((r) => tillFund(r) ?? []).sort((a, b) => (a.dag < b.dag ? 1 : a.dag > b.dag ? -1 : a.plads - b.plads));
}
/** Fundene, som de er lige nu. `nogen` er falsk, indtil det første fund har været der. */
export async function hamtaDagensFund(): Promise<ReturnType<typeof dagensFund> & { nogen: boolean }> {
  const [butik, fund] = await Promise.all([hamtaKatalog(), hamtaFund()]);
  return { ...dagensFund(butik, fund, Date.now()), nogen: fund.length > 0 };
}
/** Et fund er solgt eller har skiftet pris: siderne, der viser det, bygges om. */
export function fornyFund(adresser: string[]): void {
  revalidateTag("dk-fund", { expire: 0 });
  for (const s of ["/dagens-fund", "/", ...adresser.map((a) => `/produkt/${a}`)]) revalidatePath(s);
}

const omtaleraden = async (id: string): Promise<Rad | null | undefined> =>
  lokalFil ? (await lasFil()).omtaler?.find((r) => r._id === id) : unstable_cache(() => hamta(K_DK.omtaler, id), ["dk", "omtaler", id], { revalidate: 86_400, tags: ["dk", "dk-omtaler"] })();

export const hamtaOmtaler = async (id: string): Promise<Omtale[]> => tillOmtaler(await omtaleraden(id));

export async function hamtaInstallningar(): Promise<Installningar> {
  return lokalFil ? tolkaInstallningar((await lasFil()).installningar, true) : tolkaInstallningar(await lasInstallningar());
}

/**
 * Läget läst direkt ur Wix, för korgen och kassan.
 *
 * ☠️ Den sparade kopian (`hamtaInstallningar`) kan vara gammal när ingen besökt sidan på
 * en stund: Next lämnar ut den gamla en gång till medan den hämtar en ny. Här avgör
 * läget om någon får köpa.
 */
let laget: { tid: number; inst: Installningar } | null = null;
export async function farskaInstallningar(): Promise<Installningar> {
  if (lokalFil) return hamtaInstallningar();
  if (!laget || Date.now() - laget.tid > 15_000) laget = { tid: Date.now(), inst: tolkaInstallningar(await hamta(K_DK.installningar, "default")) };
  return laget.inst;
}

/** Korgens rader räknade på dagens pris och lager, lästa ur Wix i samma stund. */
export async function farskRakning(begaran: unknown, procent = 0): Promise<Raknad> {
  const ids = [...new Set((Array.isArray(begaran) ? begaran : []).map((r) => (r as { v?: unknown })?.v).filter((v): v is string => typeof v === "string" && /^[\w-]{1,64}$/.test(v)))].slice(0, 100);
  if (ids.length === 0) return raknaKurv(begaran, { varor: new Map(), priser: new Map() });
  const nu = Date.now();
  // Kun når en vare i kurven er dagens fund, læses den på ny: en anden kan have købt den.
  let fund = (await hamtaFund()).filter((f) => ids.includes(f.vare) && nu >= f.fra && nu < f.til + FRIST_MS);
  if (lokalFil) {
    const priser = new Map((await hamtaKatalog()).priser);
    for (const f of fund) if (priser.has(f.vare)) priser.set(f.vare, medFund(priser.get(f.vare)!, f, nu, FRIST_MS));
    return raknaKurv(begaran, { varor: await hamtaHelaVaror(), priser }, procent);
  }
  const q = { filter: { _id: { $in: ids } }, limit: 100 };
  const [varor, priser, { aabnet }, friske] = await Promise.all([fraga(K_DK.varor, q), fraga(K_DK.priser, q), farskaInstallningar(), fund.length ? fraga(K_DK.fund, { filter: { _id: { $in: fund.map((f) => f.id) } }, limit: 100 }) : []]);
  fund = friske.flatMap((r) => tillFund(r) ?? []);
  return raknaKurv(begaran, {
    varor: new Map(varor.flatMap((r) => tillVara(r) ?? []).filter((v) => v.aktiv).map((v) => [v._id, v] as const)),
    priser: new Map(priser.map((r) => [String(r._id), medFund(medFoerpris(tillPris(r), nu, aabnet), fund.find((f) => f.vare === r._id), nu, FRIST_MS)] as const)),
  }, procent);
}
