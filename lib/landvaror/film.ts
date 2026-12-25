// Filmen i ett annat lands butik.
//
// VEVOR-filmerna har svensk text i bild (genomgångna 2026-12-25: 674 av 692), Aosoms har ingen.
// En film med svensk text visas inte i ett annat land. Finns det en version på landets språk
// tar den över. De ligger i en egen mapp i Media Manager, med samma filnamn som den svenska.
//
// ☠️ EN DANSK FILM KOPPLAS ALDRIG TILL PRODUKTEN I WIX. Då hamnar den i den svenska butiken.

import { assertNever } from "../assert-never";
import type { ProductMappingRecord } from "../store";
import { mappingSupplier } from "../store/supplier";
import type { Landvara } from "./bygg";
import { forstaVideo, type Filmpost, type Video } from "./video";

/** En fil i Media Manager, så mycket som behövs här. */
export interface Filmfil {
  id: string;
  displayName?: string;
  createdDate?: string;
  operationStatus?: string;
  state?: string;
  media?: { video?: Filmpost["video"] };
}

export interface Filmlista {
  /** Landets egna filmer efter varans svenska adress. */
  egna: ReadonlyMap<string, Video>;
  /** Id på filmer som någon har tittat igenom och som saknar text. */
  textfria: ReadonlySet<string>;
}

/** Ett anrop till Wix mediebibliotek: GET utan `body`, annars POST. Kastar när svaret inte är 200. */
export type Medieanrop = (vag: string, body?: unknown) => Promise<unknown>;

/** `fyndplats-<svensk adress>.mp4`, med `.v2` när filmen har gjorts om. */
const FILNAMN = /^fyndplats-(?:dk-)?(.+?)(?:\.v(\d+))?\.mp4$/i;
/** Wix ger högst hundra filer per sida. */
const MAX_SIDOR = 100;

function efterAdress(filer: readonly Filmfil[]): Map<string, Video> {
  const ut = new Map<string, { video: Video; version: number; skapad: string }>();
  for (const f of filer) {
    const namn = FILNAMN.exec(f.displayName ?? "");
    const video = forstaVideo([{ id: f.id, video: f.media?.video }]);
    if (!namn || !video || f.operationStatus !== "READY" || f.state === "DELETED") continue;
    const [version, skapad, forra] = [Number(namn[2] ?? 1), f.createdDate ?? "", ut.get(namn[1])];
    if (!forra || version > forra.version || (version === forra.version && skapad > forra.skapad)) ut.set(namn[1], { video, version, skapad });
  }
  return new Map([...ut].map(([adress, f]) => [adress, f.video]));
}

/** Filmerna i mappen med det namnet. Tom när mappen inte finns. */
export async function lasFilmmapp(namn: string, anropa: Medieanrop): Promise<Map<string, Video>> {
  const { folders } = (await anropa("folders/search", { search: namn, paging: { limit: 50 } })) as { folders?: { id: string; displayName?: string; state?: string }[] };
  const mapp = folders?.find((m) => m.displayName === namn && m.state !== "DELETED");
  const filer: Filmfil[] = [];
  let cursor: string | undefined;
  for (let sida = 0; mapp && sida < MAX_SIDOR; sida++) {
    const fraga = new URLSearchParams({ parentFolderId: mapp.id, "paging.limit": "100", ...(cursor ? { "paging.cursor": cursor } : {}) });
    const svar = (await anropa(`files?${fraga}`)) as { files?: Filmfil[]; nextCursor?: { cursors?: { next?: string } } };
    filer.push(...(svar.files ?? []));
    cursor = svar.nextCursor?.cursors?.next;
    if (!cursor) return efterAdress(filer);
  }
  if (mapp) throw new Error("filmerna tog aldrig slut");
  return new Map();
}

/** Om leverantörens filmer görs utan text i bild. */
export function filmenArTextfri(m: Pick<ProductMappingRecord, "supplier" | "supplierProductId">): boolean {
  const leverantor = mappingSupplier(m);
  switch (leverantor) {
    case "aosom":
      return true;
    case "vevor":
    case "aliexpress":
    case "okand":
      return false;
    default:
      return assertNever(leverantor, "leverantör");
  }
}

/** Varans film i landets butik: landets egen, annars den svenska om den saknar text. */
export function landetsFilm(r: Pick<Landvara, "svenskAdress" | "video">, lista: Filmlista, textfri: boolean): Video | undefined {
  return lista.egna.get(r.svenskAdress) ?? (r.video && (textfri || lista.textfria.has(r.video.id)) ? r.video : undefined);
}
