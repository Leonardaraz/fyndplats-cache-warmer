// Läser den danska butikens rader ur Wix. Bara på servern.
//
// Sidorna läser en sparad kopia (`hamtaKatalog`), högst tio minuter gammal. Korgen
// och kassan läser priset och lagret på nytt varje gång (`farskRakning`), så en vara
// som sålt slut eller fått nytt pris upptäcks före betalningen.
//
// DK_DATA: en sökväg till en JSON-fil med samma rader, för att köra butiken lokalt
// utan nycklar. Gäller aldrig hos Vercel.

import { readFile } from "node:fs/promises";
import { unstable_cache } from "next/cache";
import { allaRader, fraga, hamta, type Rad } from "../wix-lager";
import { byggKatalog, raknaKurv, type Katalog, type Raknad, type Varutext } from "./katalog";
import { tolkaInstallningar, type Installningar } from "./lage";
import { tillKategori, tillPris, tillVara } from "./rader";
import { K_DK } from "./samlingar";
import { byggSokindex, type Sokindex } from "./sok";

/** Allt utom texten, som bara varans egen sida behöver. Hela texten för alla varor
 *  hade blivit större än Nexts gräns för ett sparat svar (2 MB). */
const LISTFALT = ["_id", "namn", "adress", "svenskAdress", "aktiv", "kategori", "ordning", "titel", "beskrivning", "val", "varianter", "bilder", "paket"];
const SEKUNDER = 600;
const MINNE_MS = 60_000;

interface Fil {
  varor?: Rad[];
  priser?: Rad[];
  kategorier?: Rad[];
  installningar?: Rad;
}
const lokalFil = process.env.VERCEL ? undefined : process.env.DK_DATA;
const lasFil = async (): Promise<Fil> => JSON.parse(await readFile(lokalFil!, "utf8")) as Fil;

const sparad = <T,>(namn: string, las: () => Promise<T>, sekunder = SEKUNDER) => unstable_cache(las, ["dk", namn], { revalidate: sekunder, tags: ["dk", `dk-${namn}`] });
const lasVaror = sparad("varor", () => allaRader(K_DK.varor, { falt: LISTFALT }));
const lasPriser = sparad("priser", () => allaRader(K_DK.priser));
const lasKategorier = sparad("kategorier", () => allaRader(K_DK.kategorier));
const lasInstallningar = sparad("installningar", () => hamta(K_DK.installningar, "default"), 60);

export type Butik = Katalog & { index: Sokindex };

async function lasButiken(): Promise<Butik> {
  const [varor, priser, kategorier] = lokalFil
    ? await lasFil().then((f) => [f.varor ?? [], f.priser ?? [], f.kategorier ?? []] as const)
    : await Promise.all([lasVaror(), lasPriser(), lasKategorier()]);
  const katalog = byggKatalog(
    varor.flatMap((r) => tillVara(r) ?? []),
    new Map(priser.map((r) => [String(r._id), tillPris(r)] as const)),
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

/** Varans hela text, för dess egen sida. */
export async function hamtaText(id: string): Promise<Varutext | null> {
  const rad = lokalFil
    ? (await lasFil()).varor?.find((r) => r._id === id)
    : await unstable_cache(() => hamta(K_DK.varor, id), ["dk", "text", id], { revalidate: SEKUNDER, tags: ["dk", `dk-vara-${id}`] })();
  return tillVara(rad)?.text ?? null;
}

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
export async function farskRakning(begaran: unknown): Promise<Raknad> {
  const { varor, priser } = await hamtaKatalog();
  if (lokalFil) return raknaKurv(begaran, { varor, priser });
  const ids = [...new Set((Array.isArray(begaran) ? begaran : []).map((r) => (r as { v?: unknown })?.v).filter((v): v is string => typeof v === "string" && varor.has(v)))].slice(0, 100);
  if (ids.length === 0) return raknaKurv(begaran, { varor, priser: new Map() });
  const rader = await fraga(K_DK.priser, { filter: { _id: { $in: ids } }, limit: 100 });
  return raknaKurv(begaran, { varor, priser: new Map(rader.map((r) => [String(r._id), tillPris(r)] as const)) });
}
