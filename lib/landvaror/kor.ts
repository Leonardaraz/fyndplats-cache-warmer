// Gör texterna på landets språk till färdiga varor i landets varulista.
//
// En text skrivs en gång och ligger i landets textsamling. Bilder, val, varianter och
// mått kommer ur den svenska produkten och översätts med ordlistan i samma samling.
// Därför byggs en rad om när texten eller ordlistan har ändrats, och annars i tur och
// ordning, så att en ny bild eller en ny färg i Sverige följer med inom några dygn.
//
// ☠️ BARA LANDETS EGEN SAMLING SKRIVS. Den svenska produkten läses men rörs aldrig.
//
// ☠️ EN VARA SOM FÄLLER STOPPAR INTE DE ANDRA, och en svensk vara som är borta stänger
// raden i stället för att lämna en sida som inte går att köpa från.

import type { Massutfall } from "../db/wix-data-klient";
import type { Svenskvara } from "./bilder";
import { bygg, type Landvara } from "./bygg";
import { landetsFilm, type Filmlista } from "./film";
import type { Karakter } from "./karakter";
import { ordbok } from "./oversatt";
import { kopplasIn, tillVagguttag, type Fraga } from "./stickpropp";

export interface Textrad {
  _id: string;
  markup?: string;
  kategori?: string;
  ordning?: number;
  /** Varan har el eller batterier, och säljs först när bolaget är registrerat för dem. */
  el?: boolean;
  /** Varan ska ha ett energimärke, och säljs först när det finns på sidan. */
  energi?: boolean;
  /** Varan får inte säljas förrän ett besked har kommit, till exempel från leverantören. */
  vantar?: boolean;
}

export interface Byggdrad {
  id: string;
  /** Texten raden är byggd av. Rader som lagts in för hand saknar den. */
  textId?: string;
  byggd?: string;
  /** Satt för hand i Wix: varan ska inte visas i landets butik. */
  dold?: boolean;
  karakter?: Karakter;
}

export type Sparrad = Landvara & { textId: string; byggd: string; el?: true; energi?: true; vantar?: true; dold?: true; karakter?: Karakter };

export interface LandvarorDeps {
  /** Landets fråga om stickproppen, för varor med el som ansluts till vägguttaget. */
  natfraga?: Fraga;
  /** Tillverkarens eget snittbetyg per vara. */
  karakterer?: (ids: string[]) => Promise<Map<string, Karakter>>;
  /** Landets egna filmer, och de svenska som är utan text. */
  filmlista: () => Promise<Filmlista>;
  /** Varorna vars svenska film är utan text för att leverantörens filmer är det. */
  textfriaFilmer: (ids: string[]) => Promise<ReadonlySet<string>>;
  texter: () => Promise<{ id: string; andrad: string | null }[]>;
  las: (ids: string[]) => Promise<Textrad[]>;
  ordlista: () => Promise<{ ord: string; kort: string; andrad: string | null }>;
  byggda: () => Promise<Byggdrad[]>;
  /** De åtta första tecknen i produktens id → hela id:t. */
  helaId: (korta: string[]) => Promise<Map<string, string>>;
  /** De svenska varorna efter id eller "slug/<adress>". Null när varan inte finns. En väg
   *  som saknas i svaret gick inte att läsa just nu. */
  produkter: (vagar: string[]) => Promise<Map<string, Svenskvara | null>>;
  spara: (rader: Sparrad[]) => Promise<Massutfall>;
  stang: (ids: string[]) => Promise<void>;
  nu: () => number;
}

export interface Landvarorsvar {
  texter: number;
  byggda: number;
  sparade: number;
  saknas: number;
  stangda: number;
  fel: number;
  kvar: number;
  /** Högst fem, utan id. */
  exempel: string[];
}

/** En färdig rad byggs om efter så här lång tid, för den svenska produktens skull. */
const FARSK_MS = 24 * 3_600_000;
/** Så många varor läses per anrop (hamta.ts). */
const OMGANG = 100;

/** Vilka texter som ska byggas nu, och vilka färdiga rader som har mist sin text. */
export function attBygga(
  texter: readonly { id: string; andrad: string | null }[],
  byggda: readonly Byggdrad[],
  ordlistaAndrad: string | null,
  nuMs: number,
): { nya: string[]; gamla: string[]; borta: string[] } {
  const tid = (s: string | null | undefined) => (s ? Date.parse(s) || 0 : 0);
  const rad = new Map(byggda.filter((b) => b.textId).map((b) => [b.textId!, b]));
  const nya: string[] = [];
  const gamla: { id: string; byggd: number }[] = [];
  for (const t of texter) {
    const byggd = tid(rad.get(t.id)?.byggd);
    if (byggd <= Math.max(tid(t.andrad), tid(ordlistaAndrad))) nya.push(t.id);
    else if (nuMs - byggd > FARSK_MS) gamla.push({ id: t.id, byggd });
  }
  const finns = new Set(texter.map((t) => t.id));
  return {
    nya,
    gamla: gamla.sort((a, b) => a.byggd - b.byggd).map((g) => g.id),
    borta: byggda.filter((b) => b.textId && !finns.has(b.textId)).map((b) => b.id),
  };
}

export async function korLandvaror(val: { dryRun: boolean; budgetMs: number }, deps: LandvarorDeps): Promise<Landvarorsvar> {
  const start = deps.nu();
  const [texter, lista, byggda, filmer] = await Promise.all([deps.texter(), deps.ordlista(), deps.byggda(), deps.filmlista()]);
  const bok = ordbok(lista.ord);
  const kort = new Set(lista.kort.split(/\s+/).filter(Boolean));
  const { nya, gamla, borta } = attBygga(texter, byggda, lista.andrad, start);
  const ko = [...nya, ...gamla];
  const perText = new Map(byggda.filter((b) => b.textId).map((b) => [b.textId!, b.id]));
  const svar: Landvarorsvar = { texter: texter.length, byggda: 0, sparade: 0, saknas: 0, stangda: 0, fel: 0, kvar: ko.length, exempel: [] };
  const fall = (varfor: string) => {
    svar.fel++;
    if (svar.exempel.length < 5) svar.exempel.push(varfor.slice(0, 120));
  };
  const dolda = new Set(byggda.filter((b) => b.dold).map((b) => b.id));
  const forra = new Map(byggda.map((b) => [b.id, b.karakter]));
  const attStanga = new Set(borta);

  for (let i = 0; i < ko.length && deps.nu() - start < val.budgetMs; i += OMGANG) {
    const rader = await deps.las(ko.slice(i, i + OMGANG));
    const hela = await deps.helaId(rader.filter((r) => r._id.startsWith("n_")).map((r) => r._id.slice(2)));
    const vagTill = (t: Textrad) => (t._id.startsWith("n_") ? hela.get(t._id.slice(2)) : `slug/${t._id.slice(2)}`);
    // Faller läsningen är kartan tom: varorna räknas som fel och försöks nästa gång. De stängs inte.
    const varor = await deps.produkter(rader.flatMap((t) => vagTill(t) ?? [])).catch(() => new Map<string, Svenskvara | null>());
    const klara: Sparrad[] = [];
    for (const t of rader) {
      try {
        const vag = vagTill(t);
        const p = vag ? varor.get(vag) : null;
        if (p === undefined) throw new Error("en vara gick inte att läsa");
        if (!p) {
          svar.saknas++;
          const id = perText.get(t._id);
          if (id) attStanga.add(id);
          continue;
        }
        // Texterna från första omgången är granskade bild för bild; i de senare får inga kort följa med.
        const utan = t._id.startsWith("n_") ? new Set([...kort, "*"]) : kort;
        const { rad } = bygg(t.markup ?? "", p, bok, [t.kategori ?? "", t.ordning ?? 0], utan);
        if (t.el && deps.natfraga && tillVagguttag(p.plainDescription ?? "") && !kopplasIn(t.markup ?? "")) rad.text.fragor = [...rad.text.fragor, deps.natfraga];
        const dold = dolda.has(rad._id) ? { dold: true as const, aktiv: false } : {};
        klara.push({ ...rad, ...(t.el ? { el: true as const } : {}), ...(t.energi ? { energi: true as const } : {}), ...(t.vantar ? { vantar: true as const } : {}), ...dold, textId: t._id, byggd: new Date(deps.nu()).toISOString() });
        svar.byggda++;
      } catch (err) {
        fall(err instanceof Error ? err.message : String(err));
      }
    }
    if (deps.karakterer && klara.length) {
      // Faller läsningen står det förra betyget kvar: raden skrivs hel, och utan det hade
      // stjärnorna varit borta tills varan byggs om nästa gång.
      const betyg = await deps.karakterer(klara.map((r) => r._id)).catch(() => {
        fall("betygen gick inte att läsa");
        return null;
      });
      for (const r of klara) {
        const k = betyg ? betyg.get(r._id) : forra.get(r._id);
        if (k) r.karakter = k;
      }
    }
    const medFilm = klara.filter((r) => r.video).map((r) => r._id);
    // Utan svar vet vi inte vilka filmer som har svensk text, och då visas de inte.
    const textfria = !medFilm.length
      ? new Set<string>()
      : await deps.textfriaFilmer(medFilm).catch(() => {
          fall("filmernas leverantör gick inte att läsa");
          return new Set<string>();
        });
    for (const r of klara) {
      const film = landetsFilm(r, filmer, textfria.has(r._id));
      if (film) r.video = film;
      else delete r.video;
    }
    if (!val.dryRun && klara.length) {
      const u = await deps.spara(klara);
      svar.sparade += u.sparade;
      for (const f of u.fel) fall(f.fel);
    }
    svar.kvar -= Math.min(OMGANG, ko.length - i);
  }
  if (!val.dryRun && attStanga.size) await deps.stang([...attStanga]);
  svar.stangda = attStanga.size;
  return svar;
}
