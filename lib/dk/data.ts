// Läser den danska butikens rader ur Wix. Bara på servern.
//
// Sidorna läser serverns kopia (`hamtaKatalog`), högst fem minuter gammal. Korgen och
// kassan läser varan, priset och lagret på nytt varje gång (`farskRakning`), så en vara
// som sålt slut eller fått nytt pris upptäcks före betalningen.
//
// ☠️ INGEN SPARAD LÄSNING MED MÄRKEN ELLER KORT TID HÄR (se spejl.ts): den hade gällt för
// varje sida som läser den. Bevakas av spejl.test.ts.
//
// DK_DATA: en sökväg till en JSON-fil med samma rader, för att köra butiken lokalt
// utan nycklar. Gäller aldrig hos Vercel.

import { readFile } from "node:fs/promises";
import { revalidatePath } from "next/cache";
import { kortLivslangd } from "../kort-livslangd";
import { allaRader, fraga, hamta, type Rad } from "../wix-lager";
import { tillIndlaeg, type Indlaeg } from "./blog";
import { egneOmtaler, samletKarakter, tillAnmeldelse } from "./anmeldelse";
import { tillOmtaler, type Omtale } from "./omtaler";
import { dagensFund, FRIST_MS, medFund, tillFund, type Fund } from "./fund";
import { byggKatalog, medFoerpris, raknaKurv, type Katalog, type Raknad, type Vararad } from "./katalog";
import { tolkaInstallningar, type Installningar } from "./lage";
import { tillKategori, tillPris, tillVara } from "./rader";
import { K_DK } from "./samlingar";
import { byggIndex } from "./soegesvar";
import type { Sokindex } from "./sok";
import { spejl, type Spegelbild } from "./spejl";
import { utanSpar } from "./utan-spar";

/** Det listorna, sökningen och menyn behöver. Hela raden läses bara för varans egen sida,
 *  korgen och flödena. */
const LISTFALT = ["_id", "namn", "adress", "svenskAdress", "aktiv", "kategori", "ordning", "titel", "beskrivning", "val", "varianter", "kortbilder", "paket", "farver", "mat", "karakter"];
const PRISFALT = ["_id", "varianter", "pris", "saljbar", "skal"];
const BLOGFALT = ["_id", "titel", "overskrift", "beskrivelse", "dato", "billede", "tekst"];
/** Så gammal får serverns kopia vara. Jobbet som förnyar sidorna ser varje ändring två gånger
 *  med en kvart emellan, så en sida som byggs på en för gammal kopia rättas nästa gång. */
const LISTOR_MS = 300_000;
/** Läget och dagens fynd ska märkas snabbare. */
const SNART_MS = 60_000;
const ugeSiden = () => new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);

interface Fil {
  varor?: Rad[];
  priser?: Rad[];
  kategorier?: Rad[];
  blog?: Rad[];
  fund?: Rad[];
  omtaler?: Rad[];
  anmeldelser?: Rad[];
  installningar?: Rad;
}
const lokalFil = process.env.VERCEL ? undefined : process.env.DK_DATA;
const lasFil = async (): Promise<Fil> => JSON.parse(await readFile(lokalFil!, "utf8")) as Fil;

const alle = (samling: string, q: Parameters<typeof allaRader>[1] = {}) => utanSpar(() => allaRader(samling, q));
/** Stora samlingar läses i sexton delar samtidigt, efter första tecknet i id:t. */
const iDelar = (samling: string, falt: string[]) => utanSpar(async () => (await Promise.all([..."0123456789abcdef"].map((d) => allaRader(samling, { filter: { _id: { $startsWith: d } }, falt })))).flat());
const siden = (samling: string, falt?: string[]) => (ms: number) => alle(samling, { filter: { _updatedDate: { $gte: { $date: new Date(ms).toISOString() } } }, ...(falt ? { falt } : {}) });

const nySpejle = () => ({
  varor: spejl({ alle: () => iDelar(K_DK.varor, LISTFALT), siden: siden(K_DK.varor, LISTFALT) }, { friskMs: LISTOR_MS }),
  priser: spejl({ alle: () => iDelar(K_DK.priser, PRISFALT), siden: siden(K_DK.priser, PRISFALT) }, { friskMs: LISTOR_MS }),
  kategorier: spejl({ alle: () => alle(K_DK.kategorier), siden: siden(K_DK.kategorier) }, { friskMs: LISTOR_MS }),
  blog: spejl({ alle: () => alle(K_DK.blog, { falt: BLOGFALT }), siden: siden(K_DK.blog, BLOGFALT) }, { friskMs: LISTOR_MS }),
  anmeldelser: spejl({ alle: () => alle(K_DK.anmeldelser), siden: siden(K_DK.anmeldelser) }, { friskMs: LISTOR_MS }),
  fund: spejl({ alle: () => alle(K_DK.fund, { filter: { dag: { $gte: ugeSiden() } } }), siden: siden(K_DK.fund) }, { friskMs: SNART_MS }),
  installningar: spejl({ alle: () => alle(K_DK.installningar), siden: siden(K_DK.installningar) }, { friskMs: SNART_MS }),
});
type Spejle = ReturnType<typeof nySpejle>;
/** Ett minne per instans. Next lägger modulen i flera buntar, och utan det här hade varje bunt läst för sig. */
const minne = (globalThis as { __dkMinne?: { spejle: Spejle; byggd?: { nyckel: string; butik: Butik } } }).__dkMinne ??= { spejle: nySpejle() };

async function ur(namn: keyof Spejle, frisk = false): Promise<Spegelbild> {
  if (lokalFil) {
    const f = await lasFil();
    const rader = namn === "installningar" ? [{ _id: "default", ...f.installningar }] : (f[namn] ?? []);
    return { rader: new Map(rader.map((r) => [String(r._id), r] as const)), version: 0, gammel: false };
  }
  const bild = await minne.spejle[namn](frisk);
  // Wix svarade inte, och raderna är från läsningen före: sidan får inte ligga ett dygn.
  if (bild.gammel) await kortLivslangd();
  return bild;
}
const raderna = async (namn: keyof Spejle, frisk = false) => [...(await ur(namn, frisk)).rader.values()];

export type Butik = Katalog & { index: Sokindex };

/** Kundernas egna omdömen. Går de inte att läsa visas varorna ändå, och sidan byggs om snart. */
const egneRader = (frisk = false): Promise<Spegelbild> =>
  ur("anmeldelser", frisk).catch(async (e) => {
    console.error("[dk-omtale] omdömena gick inte att läsa:", e instanceof Error ? e.message.slice(0, 200) : e);
    await kortLivslangd();
    return { rader: new Map(), version: -1, gammel: true };
  });

/** Varorna, priserna och kategorierna, som de såg ut för högst fem minuter sedan. */
export async function hamtaKatalog(frisk = false): Promise<Butik> {
  const [{ aabnet }, varor, priser, kategorier, egne] = await Promise.all([hamtaInstallningar(), ur("varor", frisk), ur("priser", frisk), ur("kategorier", frisk), egneRader(frisk)]);
  // Det tidigare priset beror på dagen, så dagen är en del av nyckeln.
  const nyckel = [varor.version, priser.version, kategorier.version, egne.version, aabnet, new Date().toISOString().slice(0, 10)].join();
  if (lokalFil || minne.byggd?.nyckel !== nyckel) minne.byggd = { nyckel, butik: byggButik([varor, priser, kategorier, egne].map((x) => [...x.rader.values()]), aabnet) };
  return minne.byggd!.butik;
}

function byggButik([varor, priser, kategorier, egne]: Rad[][], aabnet: string | null): Butik {
  const anmeldt = Map.groupBy(egne.flatMap((r) => tillAnmeldelse(r) ?? []), (a) => a.vare);
  const katalog = byggKatalog(
    varor.flatMap((r) => tillVara(r) ?? []).map((v) => (anmeldt.has(v._id) ? { ...v, karakter: samletKarakter(v.karakter, anmeldt.get(v._id)!) } : v)),
    new Map(priser.map((r) => [String(r._id), medFoerpris(tillPris(r), Date.now(), aabnet)] as const)),
    kategorier.flatMap((r) => tillKategori(r) ?? []),
  );
  // Sökningens index byggs när någon söker: de flesta sidor läser bara varorna.
  let index: Sokindex | undefined;
  return { ...katalog, get index() { return (index ??= byggIndex(katalog)); } };
}

/** Hela raden, med alla bilder och texten, för varans egen sida. */
export async function hamtaVara(id: string): Promise<Vararad | null> {
  const rad = lokalFil
    ? (await lasFil()).varor?.find((r) => r._id === id)
    : await utanSpar(() => hamta(K_DK.varor, id));
  return tillVara(rad);
}

/** Hela rader för flödena, som behöver alla bilder och filmen. Sparas inte: flödet sparas i stället. */
export async function hamtaHelaVaror(): Promise<Map<string, Vararad>> {
  const rader = lokalFil ? ((await lasFil()).varor ?? []) : await iDelar(K_DK.varor, [...LISTFALT.map((f) => (f === "kortbilder" ? "bilder" : f)), "video"]);
  return new Map(rader.flatMap((r) => tillVara(r) ?? []).map((v) => [v._id, v] as const));
}

/** Indlæggene, nyeste først, uden brødteksten: listen skal ikke bære den med til browseren. */
export const hamtaBlog = async (): Promise<Indlaeg[]> => (await hamtaGuider()).map((p) => ({ ...p, tekst: "" }));
/** Med brødteksten, til guiderOm. Et indlæg med en dato længere fremme venter. */
export async function hamtaGuider(): Promise<Indlaeg[]> {
  const rader = await raderna("blog");
  const idag = new Date().toISOString().slice(0, 10);
  return rader.flatMap((r) => tillIndlaeg(r) ?? []).filter((p) => p.dato <= idag).sort((a, b) => (a.dato < b.dato ? 1 : a.dato > b.dato ? -1 : a.slug.localeCompare(b.slug)));
}
export async function hamtaIndlaeg(slug: string): Promise<Indlaeg | null> {
  if (!(await hamtaBlog()).some((p) => p.slug === slug)) return null;
  return tillIndlaeg(lokalFil ? (await lasFil()).blog?.find((r) => r._id === slug) : await utanSpar(() => hamta(K_DK.blog, slug)));
}

/** Ugens fund, også dem der er solgt eller slut. `frisk`: siden viser et fund, og det kan være solgt for et sekund siden. */
export async function hamtaFund(frisk = false): Promise<Fund[]> {
  const uge = ugeSiden();
  return (await raderna("fund", frisk)).flatMap((r) => tillFund(r) ?? []).filter((f) => f.dag >= uge).sort((a, b) => (a.dag < b.dag ? 1 : a.dag > b.dag ? -1 : a.plads - b.plads));
}
/** Fundene, som de er lige nu. `nogen` er falsk, indtil det første fund har været der. */
export async function hamtaDagensFund(): Promise<ReturnType<typeof dagensFund> & { nogen: boolean }> {
  const [butik, fund] = await Promise.all([hamtaKatalog(), hamtaFund(true)]);
  return { ...dagensFund(butik, fund, Date.now()), nogen: fund.length > 0 };
}
/** Et fund er solgt: siderne, der viser det, bygges om. */
export function fornyFund(adresser: string[]): void {
  for (const s of ["/dagens-fund", "/", ...adresser.map((a) => `/produkt/${a}`)]) revalidatePath(s);
}

const omtaleraden = async (id: string): Promise<Rad | null | undefined> =>
  lokalFil ? (await lasFil()).omtaler?.find((r) => r._id === id) : utanSpar(() => hamta(K_DK.omtaler, id));

/** Kundernes egne først, så dem, producenten har fået. */
export async function hamtaOmtaler(id: string): Promise<Omtale[]> {
  const [egne, andre] = await Promise.all([egneRader(), omtaleraden(id)]);
  return [...egneOmtaler([...egne.rader.values()].flatMap((r) => (r.vare === id ? (tillAnmeldelse(r) ?? []) : []))), ...tillOmtaler(andre)];
}

export async function hamtaInstallningar(): Promise<Installningar> {
  // Lokalt finns ingen postadress än. Hos Vercel avgör den om butiken får vara öppen.
  return tolkaInstallningar((await ur("installningar")).rader.get("default"), lokalFil ? true : undefined);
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
