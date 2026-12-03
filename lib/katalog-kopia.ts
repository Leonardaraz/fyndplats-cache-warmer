// lib/katalog-kopia.ts
//
// Den senaste hela katalogen, sparad i Vercels Runtime Cache, så att en ny
// instans läser den på en sekund i stället för att hämta den från Wix.
//
// ☠️ MÄTT 2026-12-02. En ny instans hämtade hela katalogen innan den kunde
// rita en listsida: "[wix] live products loaded: 9210 — 93 sidor på 13.6 s,
// allt på 33.4 s". En kategorisida som inte låg i cachen tog 41 s att svara,
// och sex av sitemapens 368 listsidor svarade inte inom 25 s. Efter en deploy
// startar många instanser på en gång, och då svarade Wix 429, 502 och 504
// (stormen i lib/hel-katalog.ts). Search Console såg samma sak som långsamma
// svar och fel, och Google hämtar färre sidor från en långsam butik.
//
// HUR.
// - En hämtning från Wix som blev HEL (alla sidor, försäljningen och färgvalen)
//   sparas här, gzip i bitar om 512 kB under en egen generation, med en liten
//   pekare som säger generationen, längden och kontrollsumman. Samma teknik som
//   flödenas kopior (lib/feed/flodeslager.ts), av samma skäl: en post får vara
//   högst 2 MB, och paketets `set` sväljer sina fel, så bitarna läses tillbaka
//   innan pekaren skrivs.
// - En ny instans läser kopian om den är yngre än KOPIA_MAX_ALDER_MS. Annars,
//   eller om något inte stämmer, hämtas katalogen från Wix som förut. Kopian
//   kan göra katalogen snabbare, aldrig fel.
// - Hämtar en annan instans redan katalogen (låset nedan) väntar den nya på
//   den instansens kopia i stället för att fråga Wix samtidigt, högst tills
//   låset går ut (HAMTNING_MS efter att det sattes). Misslyckas hämtningen
//   släpps låset, och de som väntar hämtar själva.
// - Nyckeln bär driftsättningen (VERCEL_DEPLOYMENT_ID): en ny deploy läser
//   aldrig en katalog som äldre kod byggde. Bygget på Vercel når samma cache
//   (paketets byggklient), så katalogen som bygget hämtar sparas också.
// - Kopian förnyas när katalogen förnyas: warm-and-ping varje timme
//   (getProductsFarska, en timmes gräns) hämtar om den och sparar.
//
// Utanför Vercel (lokalt och i proven) blir lagret ett minne i processen.
//
// Inga relativa importer, så att `node --test` kan ladda modulen.

import { createHash, randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { getCache } from "@vercel/functions";

// zlib i trådpoolen: en katalog på flera tiotal MB ska inte stoppa instansens
// andra förfrågningar medan den packas eller packas upp.
const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

/** En kopia äldre än så här läses inte: katalogen hämtas från Wix. Warm-and-ping förnyar varje timme. */
export const KOPIA_MAX_ALDER_MS = 2 * 60 * 60 * 1000;
/** Hur länge Vercel håller posterna: längre än gränsen ovan, så att en sen förnyelse hinner. */
export const KOPIA_TTL_S = 4 * 3600;
/** Råa byte per bit. 512 kB blir 683 kB som base64, långt under postgränsen på 2 MB. */
export const KOPIA_BIT_BYTE = 512 * 1024;
/** Fler bitar än så sparas inte (48 MB gzip): då har katalogen vuxit förbi det kopian är byggd för. */
export const KOPIA_MAX_DELAR = 96;
/** Så länge ett lås gäller: en hel hämtning tar 15–35 s, och kopian sparas strax efter. */
export const HAMTNING_MS = 45_000;
/** Hur ofta den som väntar frågar efter kopian. */
export const VANTA_STEG_MS = 1_000;
const VERSION = 1;

/** Det lilla av Runtime Cache som används här. Proven skickar in ett eget. */
export type Lager = {
  get(nyckel: string): Promise<unknown>;
  set(nyckel: string, varde: unknown, opts?: { ttl?: number; name?: string }): Promise<void>;
};

type Val = { lager?: Lager; deploy?: string; nu?: () => number };

type Pekare = { v: number; gen: string; byggd: number; antal: number; gzByte: number; delar: number; sha256: string };
type Las = { startad: number };

/** En läst kopia: listan och när hämtningen från Wix BÖRJADE. */
export type Kopia = { lista: unknown[]; byggd: number; delar: number; gzByte: number };

function sha256(b: Uint8Array | string): string {
  return createHash("sha256").update(b).digest("hex");
}

function vercelsLager(): Lager {
  // Paketets egen nyckel-hash är 32 bitar. sha256 krockar inte.
  return getCache({ namespace: "fyndplats-katalog", keyHashFunction: (nyckel) => sha256(nyckel) });
}

function driftsattning(): string {
  return process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || "lokal";
}

const pekarnyckel = (deploy: string) => `katalog:v${VERSION}:${deploy}`;
const bitnyckel = (deploy: string, gen: string, i: number) => `${pekarnyckel(deploy)}:${gen}:${i}`;
const lasnyckel = (deploy: string) => `${pekarnyckel(deploy)}:hamtar`;

const heltal = (x: unknown): x is number => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;

function arPekare(x: unknown): x is Pekare {
  if (!x || typeof x !== "object") return false;
  const p = x as Record<string, unknown>;
  return (
    p.v === VERSION &&
    typeof p.gen === "string" &&
    p.gen.length > 0 &&
    heltal(p.byggd) &&
    heltal(p.antal) &&
    heltal(p.gzByte) &&
    heltal(p.delar) &&
    p.delar > 0 &&
    p.delar <= KOPIA_MAX_DELAR &&
    p.delar === Math.ceil((p.gzByte as number) / KOPIA_BIT_BYTE) &&
    typeof p.sha256 === "string" &&
    /^[0-9a-f]{64}$/.test(p.sha256)
  );
}

/** gzip-filen i bitar, som base64. */
export function delaIBitar(gz: Uint8Array, bitByte = KOPIA_BIT_BYTE): string[] {
  const delar: string[] = [];
  for (let i = 0; i < gz.byteLength; i += bitByte) {
    delar.push(Buffer.from(gz.buffer, gz.byteOffset + i, Math.min(bitByte, gz.byteLength - i)).toString("base64"));
  }
  return delar;
}

/** Sant när en kopia byggd `byggd` får läsas nu. */
export function anvandbar(byggd: number, nu: number): boolean {
  return nu - byggd >= 0 && nu - byggd < KOPIA_MAX_ALDER_MS;
}

async function lasPekare(lager: Lager, deploy: string): Promise<Pekare | null> {
  const p = await lager.get(pekarnyckel(deploy));
  return arPekare(p) ? p : null;
}

/**
 * Kopian, kontrollerad mot pekarens längd och kontrollsumma, när den är yngre
 * än KOPIA_MAX_ALDER_MS. Null när ingen användbar kopia finns eller lagret
 * inte svarar: då hämtas katalogen från Wix som förut.
 */
export async function lasKatalogKopia(val: Val = {}): Promise<Kopia | null> {
  try {
    const lager = val.lager ?? vercelsLager();
    const deploy = val.deploy ?? driftsattning();
    const nu = (val.nu ?? Date.now)();
    const p = await lasPekare(lager, deploy);
    if (!p || !anvandbar(p.byggd, nu)) return null;
    const delar = await Promise.all(Array.from({ length: p.delar }, (_, i) => lager.get(bitnyckel(deploy, p.gen, i))));
    if (!delar.every((d) => typeof d === "string")) {
      console.warn("[katalog] kopian i lagret saknar en bit och används inte. Katalogen hämtas från Wix.");
      return null;
    }
    const gz = Buffer.concat((delar as string[]).map((d) => Buffer.from(d, "base64")));
    if (gz.byteLength !== p.gzByte || sha256(gz) !== p.sha256) {
      console.warn("[katalog] kopian i lagret stämmer inte med sin kontrollsumma och används inte. Katalogen hämtas från Wix.");
      return null;
    }
    const lista: unknown = JSON.parse((await gunzipAsync(gz)).toString("utf8"));
    if (!Array.isArray(lista) || lista.length !== p.antal || lista.length === 0) return null;
    return { lista, byggd: p.byggd, delar: p.delar, gzByte: p.gzByte };
  } catch (e) {
    console.warn(`[katalog] kopian gick inte att läsa (${(e as Error).message}). Katalogen hämtas från Wix.`);
    return null;
  }
}

/** Utfallet av en sparning. `nyare` betyder att lagret redan har en minst lika ny kopia. */
export type Sparning = { status: "sparad"; gzByte: number; delar: number } | { status: "nyare" } | null;

/**
 * Sparar listan som katalogens kopia. "sparad" först när både bitarna och
 * pekaren har lästs tillbaka och stämmer. Null betyder att den förra kopian
 * (om det fanns en) fortfarande gäller.
 *
 * `byggd` är när hämtningen från Wix BÖRJADE: kopians ålder räknas därifrån.
 */
export async function sparaKatalogKopia(lista: readonly unknown[], byggd: number, val: Val = {}): Promise<Sparning> {
  try {
    if (lista.length === 0) return null;
    const lager = val.lager ?? vercelsLager();
    const deploy = val.deploy ?? driftsattning();
    // En nyare kopia vinner: en långsam sparning ska inte skriva över den.
    const forra = await lasPekare(lager, deploy);
    if (forra && forra.byggd >= byggd) return { status: "nyare" };
    const gz = await gzipAsync(JSON.stringify(lista), { level: 6 });
    const delar = delaIBitar(gz);
    if (delar.length > KOPIA_MAX_DELAR) {
      console.warn(`[katalog] kopian blev ${(gz.byteLength / 1e6).toFixed(1)} MB och sparas inte (högst ${KOPIA_MAX_DELAR} bitar).`);
      return null;
    }
    const gen = randomUUID();
    // Bitarna: skriv, läs tillbaka, och skriv om de som inte kom tillbaka
    // lika. Två varv: en skrivning som gav upp efter 500 ms får ett försök till.
    let saknas = delar.map((_, i) => i);
    for (let varv = 0; varv < 2 && saknas.length > 0; varv++) {
      await Promise.all(saknas.map((i) => lager.set(bitnyckel(deploy, gen, i), delar[i], { ttl: KOPIA_TTL_S, name: `katalog-${i + 1}` })));
      const lasta = await Promise.all(saknas.map((i) => lager.get(bitnyckel(deploy, gen, i))));
      saknas = saknas.filter((i, j) => lasta[j] !== delar[i]);
    }
    if (saknas.length > 0) return null;
    const pekare: Pekare = { v: VERSION, gen, byggd, antal: lista.length, gzByte: gz.byteLength, delar: delar.length, sha256: sha256(gz) };
    // Pekaren sist, och läst tillbaka. Hann en samtidig sparning skriva en
    // minst lika ny kopia efter vår, räknas det som sparat.
    for (let varv = 0; varv < 2; varv++) {
      await lager.set(pekarnyckel(deploy), pekare, { ttl: KOPIA_TTL_S, name: "katalog" });
      const last = await lasPekare(lager, deploy);
      if (last && last.gen === gen) return { status: "sparad", gzByte: gz.byteLength, delar: delar.length };
      if (last && last.byggd >= byggd) return { status: "nyare" };
    }
    return null;
  } catch (e) {
    console.warn(`[katalog] kopian gick inte att spara (${(e as Error).message})`);
    return null;
  }
}

/** När en annan instans började hämta katalogen, om låset gäller. Annars null. */
export async function pagaendeHamtning(val: Val = {}): Promise<number | null> {
  try {
    const lager = val.lager ?? vercelsLager();
    const las = (await lager.get(lasnyckel(val.deploy ?? driftsattning()))) as Las | null | undefined;
    const nu = (val.nu ?? Date.now)();
    if (!las || !heltal(las.startad) || las.startad === 0) return null;
    return nu - las.startad >= 0 && nu - las.startad < HAMTNING_MS ? las.startad : null;
  } catch {
    return null;
  }
}

/** Den här instansen hämtar katalogen nu. */
export async function markeraHamtning(val: Val = {}): Promise<void> {
  try {
    const lager = val.lager ?? vercelsLager();
    await lager.set(lasnyckel(val.deploy ?? driftsattning()), { startad: (val.nu ?? Date.now)() } satisfies Las, { ttl: Math.ceil(HAMTNING_MS / 1000) + 15, name: "katalog-hamtar" });
  } catch {
    /* låset är en hjälp, inget krav */
  }
}

/** Hämtningen är klar eller föll: de som väntar ska inte vänta längre. */
export async function slappHamtning(val: Val = {}): Promise<void> {
  try {
    const lager = val.lager ?? vercelsLager();
    await lager.set(lasnyckel(val.deploy ?? driftsattning()), { startad: 0 } satisfies Las, { ttl: 60, name: "katalog-hamtar" });
  } catch {
    /* låset går ut av sig självt */
  }
}

/**
 * Väntar på kopian som en annan instans håller på att spara: frågar varje
 * VANTA_STEG_MS tills kopian finns, låset släpps eller går ut (HAMTNING_MS
 * efter `startad`). Null betyder att den som väntar ska hämta själv.
 */
export async function vantaPaKatalogKopia(
  startad: number,
  val: Val & { sov?: (ms: number) => Promise<void> } = {},
): Promise<Kopia | null> {
  const nu = val.nu ?? Date.now;
  const sov = val.sov ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const slut = startad + HAMTNING_MS;
  while (nu() < slut) {
    await sov(Math.min(VANTA_STEG_MS, Math.max(0, slut - nu())));
    const kopia = await lasKatalogKopia(val);
    if (kopia) return kopia;
    // Låset släpptes eller gick ut. En sista titt: kopian kan ha landat mellan
    // frågorna.
    if ((await pagaendeHamtning(val)) === null) return lasKatalogKopia(val);
  }
  return null;
}
