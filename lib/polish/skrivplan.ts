// Poleringens Wix-skrivning, flyttad från chatten till servern (2026-09-24).
//
// Fram till N56 skrevs varje runda till Wix genom att hela skrivskriptet —
// texter, SEO, bildlistor, kategorier och SKU:er, ~87 000 tecken per runda —
// skrevs av i chatten och kördes i Wix körmiljö. Kontrollsumman i samma anrop
// fångade avskriftsfel, men själva avskriften var rundans största tidstjuv.
// Wix körmiljö får inte hämta filer från GitHub (uppmätt: 403 "requests to
// raw.githubusercontent.com not allowed"), så filerna kan inte läsas där.
//
// Här läses i stället rundans `skrivplan.json` (byggd ur rundans filer av
// tools/polish-gates/bygg-skrivplan.py) av en workflow och skickas hit.
// Ingenting skrivs av, så avskriftsfelet finns inte längre att fånga.
//
// Stegen är desamma som i steg1–5.js, och i samma ordning:
//   text        namn, slug, brödtext, SEO (två taggar, tomma nyckelord), synlig.
//               Vägrar en titel eller metabeskrivning som redan står på en
//               annan publicerad sida (seo-unik.ts)
//   media       bildlistan ENSAM, `media.main` skickas aldrig
//   kategorier  namn → id i en färsk fråga; okänt namn skriver ingenting
//   sku         variantens SKU SIST och ENSAM, round-trip ur en färsk GET
//   verifiera   separat återläsning av allt ovan mot planen
//
// En SAMMANSLAGEN sida (`varianter` i planen, 2026-09-30) skrivs med samma
// steg utom SKU-steget, som hoppas över: varje färg har redan sin SKU. Text,
// bilder och kategorier rör aldrig varianterna, och bildsteget vägrar redan
// en lista som tappar en bild ett färgval pekar på.
//
// ☠️ INGET ARTIKELNUMMER OCH INGEN KOSTNAD LÄMNAR RUTTEN. Svaret går till en
// PUBLIK Actions-logg. Planen innehåller inga sådana fält, valideringen vägrar
// strängar med artikelnummerform, och felmeddelandena citerar aldrig träffen.

import { idPerNamn, lasKategoritradet, type KategoriNod } from "@/lib/wix/kategoritrad";
import { saknadeTypkategorier, saknarUnderkategori } from "@/lib/polish/typkategori";
import { UPPLOSTA } from "@/lib/polish/typregler";
import { WIX_MAX_BILDER_PER_PRODUKT } from "../wix/limits";
import { lasMedKostnad, variantMedKostnad } from "../wix/produkt-kostnad";
import { MODELLNR } from "./modellnummer";
import { krocktext, lasPubliceradSeo, seoKrockar, seoKrockarInom } from "./seo-unik";

export const MAX_PRODUKTER = 20;
export const WIX_STORES_APP_ID = "215238eb-22a5-4c36-9e7b-e7c08025e04e";
const TRAD = { appNamespace: "@wix/stores" } as const;

export const STEG = ["text", "media", "kategorier", "sku", "verifiera"] as const;
export type Steg = (typeof STEG)[number];

export interface SkrivMedia {
  id: string;
  altText: string;
}

export interface SkrivProdukt {
  kort: string;
  pid: string;
  namn: string;
  slug: string;
  /** Brödtexten SOM DEN SKICKAS, utan avslutande radbrytning. */
  html: string;
  seoTitel: string;
  seoBesk: string;
  media: SkrivMedia[];
  kat: string[];
  /**
   * Typkategorier produkten medvetet INTE kopplas till, med skäl (2026-11-04,
   * lib/polish/typkategori.ts). Kategoristeget stoppar annars planen när ett
   * ord i namnets huvudfras är en underkategoris namn och kategorin saknas.
   */
  katUndantag?: Array<{ kat: string; skal: string }>;
  /** Variantens nya SKU. Saknas på en sammanslagen sida (`varianter`). */
  sku?: string;
  /** Variantens id. Saknas på en sammanslagen sida. */
  variantId?: string;
  /**
   * Antal varianter på en SAMMANSLAGEN sida, två eller fler (2026-09-30).
   * Skrivningen rör då text, bilder och kategorier men aldrig varianterna:
   * varje färg bär sin egen artikel och SKU från sammanslagningen. Utan det här
   * läget fanns ingen skrivväg för en sammanslagen sidas text, så en färg till
   * kunde inte läggas på en sida vars text räknar upp färgerna.
   */
  varianter?: number;
  /** FNV-1a 64 av texten så som Wix lagrar den (wixnorm), ur vantat-hash.tsv. */
  textHash: string;
  textTecken: number;
}

export interface Skrivplan {
  runda: string;
  produkter: SkrivProdukt[];
}

/** Ett Wix-anrop mot butikens sajt. Kastar på allt utom 2xx. */
export type WixAnrop = (metod: "GET" | "PATCH" | "POST", sokvag: string, kropp?: unknown) => Promise<unknown>;

export interface StegRad {
  kort?: string;
  ok: boolean;
  [falt: string]: unknown;
}

export interface StegUtfall {
  ok: boolean;
  rader: StegRad[];
  sammanfattning: string;
  avbrutet?: string;
}

// ── validering ──────────────────────────────────────────────────────────────

export const HEX8 = /^[0-9a-f]{8}$/;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SKU = /^FP-[a-z0-9]+(-[a-z0-9]+)*$/;
export const MEDIA_ID = /^[0-9a-z]+_[0-9a-f]{32}~mv2\.[a-z]{3,4}$/;
export const RUNDA = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Två former, och en träff i någon av dem fäller:
//
//   ARTNR  gatelibs uppmätta form, TECKEN FÖR TECKEN — samma som läcktestet
//          kör över tools/polish-assets. Testet jämför mot Python-originalet,
//          så de två kan inte glida isär. Allt läcktestet fäller, fäller rutten.
//   FORM   formsvepets bredare form: tre tecken, bindestreck, minst tre till,
//          minst en siffra — oavsett versaler. Mått och spänningar släpps.
//
// Den bredare formen fäller ibland en oskyldig fras ("100-pack"). Det är rätt
// riktning: en vägrad plan skriver ingenting och skrivs om, ett läckt
// artikelnummer går inte att ta tillbaka.
export const ARTNR =
  /\b\d{2}[A-Z]-\d{3}(?!\d)[A-Z0-9]*\b|\b[A-Z]\d{2}-\d{3}(?!\d)[A-Z0-9]*\b|\b\d{3}-\d{3}(?!\d)[A-Z0-9]{2,}\b|\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])(?:[A-Z0-9]{22}|[A-Z0-9]{19})\b/g;
const FORM = /\b[0-9A-Za-z]{3}-[0-9A-Za-z]{3,}\b/g;

// MODELLNR  gatelibs etikettregel för VEVOR:s modellnummer, TECKEN FÖR TECKEN.
//           Bor i lib/polish/modellnummer.ts, så att importen och
//           specifikationsverktyget använder samma regel som grinden.
export { MODELLNR };
const TILLATEN_FORM = /^\d{2,4}-\d{2,4}(V|W|HZ|MM|CM)?$/i;

/** Träffarnas intervall i strängen, sammanslagna där de två formerna överlappar. */
function traffar(s: string): Array<[number, number]> {
  const r: Array<[number, number]> = [];
  for (const m of s.matchAll(FORM)) {
    if (/\d/.test(m[0]) && !TILLATEN_FORM.test(m[0])) r.push([m.index, m.index + m[0].length]);
  }
  for (const m of s.matchAll(ARTNR)) r.push([m.index, m.index + m[0].length]);
  r.sort((a, b) => a[0] - b[0]);
  const ut: Array<[number, number]> = [];
  for (const [a, b] of r) {
    const sista = ut[ut.length - 1];
    if (sista && a < sista[1]) sista[1] = Math.max(sista[1], b);
    else ut.push([a, b]);
  }
  return ut;
}

/** Antal träffar med artikelnummerform. Returnerar aldrig själva träffen. */
export function artikelnummerformer(s: string): number {
  return traffar(s).length;
}

/**
 * Byter varje artikelnummerform mot en markör. Planen kan inte bära en sådan,
 * men ett felsvar från Wix kan citera data vi aldrig skickade — t.ex. den
 * gamla variant-SKU:n, som är härledd ur den tyska titeln. Svaret går till en
 * publik logg, så felet tvättas i stället för att litas på.
 */
export function redigera(s: string): string {
  let ut = s;
  for (const [a, b] of traffar(s).reverse()) ut = `${ut.slice(0, a)}‹REDIGERAT›${ut.slice(b)}`;
  return ut;
}

export function strang(x: unknown, max: number): x is string {
  return typeof x === "string" && x.length > 0 && x.length <= max;
}

export function valideraPlan(x: unknown): { plan: Skrivplan } | { fel: string[] } {
  const fel: string[] = [];
  if (typeof x !== "object" || x === null || Array.isArray(x)) return { fel: ["planen måste vara ett objekt"] };
  const p = x as Record<string, unknown>;
  if (!strang(p.runda, 60) || !RUNDA.test(p.runda)) fel.push("runda saknas eller har fel form");
  if (!Array.isArray(p.produkter) || p.produkter.length === 0) return { fel: [...fel, "produkter saknas"] };
  if (p.produkter.length > MAX_PRODUKTER) return { fel: [...fel, `högst ${MAX_PRODUKTER} produkter per plan`] };

  const sedda = { kort: new Set<string>(), pid: new Set<string>(), slug: new Set<string>(), sku: new Set<string>() };
  p.produkter.forEach((r: unknown, i: number) => {
    const d = (typeof r === "object" && r !== null ? r : {}) as Record<string, unknown>;
    const var_ = typeof d.kort === "string" && HEX8.test(d.kort) ? d.kort : `rad ${i + 1}`;
    const f = (t: string) => fel.push(`${var_}: ${t}`);

    if (!strang(d.kort, 8) || !HEX8.test(d.kort)) f("kort ska vara 8 hextecken");
    if (!strang(d.pid, 36) || !UUID.test(d.pid)) f("pid ska vara ett uuid");
    else if (typeof d.kort === "string" && !d.pid.startsWith(d.kort)) f("pid börjar inte med kort");
    if (!strang(d.namn, 80)) f("namn saknas eller är längre än 80 tecken");
    if (!strang(d.slug, 100) || !SLUG.test(d.slug)) f("slug har fel form");
    if (!strang(d.html, 30000)) f("html saknas");
    else if (d.html.endsWith("\n")) f("html slutar på radbrytning (skickas utan)");
    if (!strang(d.seoTitel, 100)) f("seoTitel saknas");
    if (!strang(d.seoBesk, 300)) f("seoBesk saknas");
    if (d.varianter !== undefined) {
      // ☠️ En sammanslagen sida bär ingen SKU i planen. Varje variant har sin
      // egen från sammanslagningen, och en SKU i planen hade lagts på alla.
      if (!Number.isInteger(d.varianter) || (d.varianter as number) < 2 || (d.varianter as number) > 100) {
        f("varianter ska vara ett heltal 2–100 (en sammanslagen sida)");
      }
      if (d.sku !== undefined || d.variantId !== undefined) {
        f("en sammanslagen sida bär ingen sku eller variantId — varianternas SKU:er rörs inte");
      }
    } else {
      if (!strang(d.sku, 40) || !SKU.test(d.sku)) f("sku har fel form");
      if (!strang(d.variantId, 36) || !UUID.test(d.variantId)) f("variantId ska vara ett uuid");
    }
    if (!strang(d.textHash, 16) || !/^[0-9a-f]{16}$/.test(d.textHash)) f("textHash ska vara 16 hextecken");
    if (!Number.isInteger(d.textTecken) || (d.textTecken as number) <= 0) f("textTecken ska vara ett positivt heltal");

    if (!Array.isArray(d.media) || d.media.length === 0 || d.media.length > WIX_MAX_BILDER_PER_PRODUKT) {
      f(`media ska ha 1–${WIX_MAX_BILDER_PER_PRODUKT} bilder`);
    }
    else {
      d.media.forEach((m: unknown, j: number) => {
        const mm = (typeof m === "object" && m !== null ? m : {}) as Record<string, unknown>;
        if (!strang(mm.id, 80) || !MEDIA_ID.test(mm.id)) f(`bild ${j + 1}: id har fel form`);
        if (!strang(mm.altText, 250)) f(`bild ${j + 1}: altText saknas`);
      });
    }
    if (!Array.isArray(d.kat) || d.kat.length === 0 || d.kat.length > 6 || !d.kat.every((k) => strang(k, 60))) {
      f("kat ska vara 1–6 kategorinamn");
    }
    if (d.katUndantag !== undefined) {
      const ok =
        Array.isArray(d.katUndantag) &&
        d.katUndantag.length <= 6 &&
        d.katUndantag.every((u: unknown) => {
          const uu = (typeof u === "object" && u !== null ? u : {}) as Record<string, unknown>;
          return strang(uu.kat, 60) && strang(uu.skal, 200) && (uu.skal as string).trim().length >= 10;
        });
      if (!ok) f("katUndantag ska vara högst 6 { kat, skal } med ett skäl på minst 10 tecken");
    }

    // ☠️ Artikelnummerform i något fält som når kunden fäller hela planen.
    // Felet namnger fältet, aldrig träffen — svaret går till en publik logg.
    const texter: Array<[string, unknown]> = [
      ["namn", d.namn], ["slug", d.slug], ["html", d.html], ["seoTitel", d.seoTitel],
      ["seoBesk", d.seoBesk], ["sku", d.sku],
      ...(Array.isArray(d.media) ? d.media.map((m: unknown, j: number): [string, unknown] =>
        [`bild ${j + 1} altText`, (m as Record<string, unknown>)?.altText]) : []),
      ...(Array.isArray(d.kat) ? d.kat.map((k: unknown, j: number): [string, unknown] => [`kat ${j + 1}`, k]) : []),
      ...(Array.isArray(d.katUndantag)
        ? d.katUndantag.map((u: unknown, j: number): [string, unknown] => [`katUndantag ${j + 1}`, (u as Record<string, unknown>)?.skal])
        : []),
    ];
    for (const [namn, v] of texter) {
      if (typeof v === "string" && artikelnummerformer(v) > 0) f(`${namn} har artikelnummerform`);
      if (typeof v === "string" && MODELLNR.test(v)) f(`${namn} har ett modellnummer`);
    }

    for (const nyckel of ["kort", "pid", "slug", "sku"] as const) {
      const v = d[nyckel];
      if (typeof v !== "string") continue;
      if (sedda[nyckel].has(v)) f(`${nyckel} förekommer två gånger i planen`);
      sedda[nyckel].add(v);
    }
  });

  // ☠️ Två produkter i samma plan får inte dela SEO-titel eller metabeskrivning
  // (lib/polish/seo-unik.ts). Jämförs på nyckeln: ett kommatecken eller ett
  // tankstreck gör inte två titlar av en.
  const seoRader = p.produkter.map((r: unknown, i: number) => {
    const d = (typeof r === "object" && r !== null ? r : {}) as Record<string, unknown>;
    return {
      kort: typeof d.kort === "string" && HEX8.test(d.kort) ? d.kort : `rad ${i + 1}`,
      seoTitel: typeof d.seoTitel === "string" ? d.seoTitel : "",
      seoBesk: typeof d.seoBesk === "string" ? d.seoBesk : "",
    };
  });
  for (const k of seoKrockarInom(seoRader)) fel.push(`${k.kort}: ${k.falt} är densamma som hos ${k.mot} i planen`);

  return fel.length ? { fel } : { plan: x as Skrivplan };
}

// ── hjälpare ────────────────────────────────────────────────────────────────

/** FNV-1a 64 över UTF-8, samma som hasha.py och steg5.js. */
export function fnv1a64(s: string): string {
  let h = 0xcbf29ce484222325n;
  for (const c of new TextEncoder().encode(s)) {
    h ^= BigInt(c);
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, "0");
}

export type Obj = Record<string, unknown>;

// ☠️ Svarets form läses tolerant (#280): produkten ligger antingen direkt i
// svaret eller under `.data`. Att välja en av dem är ett antagande om miljön.
export function produktAv(svar: unknown): Obj {
  const s = (svar ?? {}) as Obj;
  const p = ((s.data as Obj | undefined)?.product ?? s.product) as Obj | undefined;
  if (!p || typeof p !== "object") throw new Error("svaret saknar product");
  return p;
}

export function felText(e: unknown): string {
  return redigera(String((e as Error)?.message ?? e)).slice(0, 300);
}

/**
 * Kategorinamn → id ur hela trädet, med de dolda kategorierna (lib/wix/kategoritrad.ts).
 * Ett namn som finns två gånger saknas här och räknas som okänt.
 */
function kategoriIdnUr(trad: readonly KategoriNod[]): Map<string, string> {
  const ut = new Map<string, string>();
  for (const [namn, id] of idPerNamn(trad)) if (id) ut.set(namn, id);
  return ut;
}

async function kategoriIdn(wix: WixAnrop): Promise<Map<string, string>> {
  return kategoriIdnUr(await lasKategoritradet(wix));
}

export function summera(rader: StegRad[], ord: string): StegUtfall {
  const ok = rader.filter((r) => r.ok).length;
  return { ok: ok === rader.length, rader, sammanfattning: `${ok} av ${rader.length} ${ord}` };
}

// ── publiceringen ───────────────────────────────────────────────────────────

/**
 * Det poleringens rutt avgör per produkt innan stegen körs
 * (app/api/admin/polish-write, lib/publicering.ts). Nycklat på `pid`.
 *
 *   hinder      varför produkten inte får publiceras, i klartext. Textsteget
 *               skriver texten men sätter produkten osynlig, och verifieringen
 *               väntar sig det. En VEVOR-vara utan komplett GPSR hamnar här.
 *   marke       märkets id i Wix. Textsteget sätter det i samma skrivning.
 *   markesnamn  märket verifieringen jämför med.
 *
 * Utan plan publicerar textsteget som det alltid gjort.
 */
export interface Publiceringsplan {
  hinder: ReadonlyMap<string, string>;
  marke: ReadonlyMap<string, string>;
  markesnamn: ReadonlyMap<string, string>;
}

export const INGEN_PUBLICERINGSPLAN: Publiceringsplan = { hinder: new Map(), marke: new Map(), markesnamn: new Map() };

// ── stegen ──────────────────────────────────────────────────────────────────

export async function stegText(
  plan: Skrivplan,
  wix: WixAnrop,
  torr: boolean,
  pub: Publiceringsplan = INGEN_PUBLICERINGSPLAN,
): Promise<StegUtfall> {
  // ☠️ Titeln och metabeskrivningen ska vara sidans egna (lib/polish/seo-unik.ts).
  // Butiken tillfrågas före första läsningen och före första skrivningen, i
  // torrt läge och skarpt: en plan vars titel redan står på en annan publicerad
  // sida skriver ingenting. Kan butiken inte svara kastar läsningen, och då
  // skrivs inte heller något.
  const krockar = seoKrockar(plan.produkter, await lasPubliceradSeo(wix));
  if (krockar.length) {
    return {
      ok: false,
      rader: krockar.map((k) => ({ kort: k.kort, ok: false, fel: `${k.falt} står redan på ${k.mot}` })),
      avbrutet:
        `SEO-titel eller metabeskrivning står redan på en annan publicerad sida: ${krocktext(krockar)} — ` +
        "sökmotorerna läser två sidor med samma titel som dubbletter. Skriv en egen titel i seo.tsv och bygg om planen. Ingenting skrivet",
      sammanfattning: "0 skrivna",
    };
  }

  const rader: StegRad[] = [];
  for (const p of plan.produkter) {
    const hinder = pub.hinder.get(p.pid) ?? null;
    const markeId = pub.marke.get(p.pid) ?? null;
    try {
      // ⚠️ Revisionen läses färskt — en fältmask-PATCH utan aktuell revision avvisas.
      const fore = produktAv(await wix("GET", `/stores/v3/products/${p.pid}`));
      if (torr) {
        rader.push({
          kort: p.kort,
          ok: true,
          revision: fore.revision,
          synligFore: fore.visible === true,
          ...(hinder ? { publiceras: false, hinder } : {}),
        });
        continue;
      }
      // ☠️ En produkt med ett hinder skrivs men publiceras inte: `visible` blir
      // false, uttryckligen. En VEVOR-vara utan komplett GPSR får inte synas,
      // och utkastet är dolt redan.
      const kropp = {
        product: {
          revision: fore.revision,
          name: p.namn,
          slug: p.slug,
          plainDescription: p.html,
          visible: hinder === null,
          seoData: {
            tags: [
              { type: "title", children: p.seoTitel },
              { type: "meta", props: { name: "description", content: p.seoBesk } },
            ],
            settings: { keywords: [] },
          },
          ...(markeId ? { brand: { id: markeId } } : {}),
        },
        fieldMask: {
          paths: ["name", "slug", "plainDescription", "visible", "seoData", ...(markeId ? ["brand"] : [])],
        },
      };
      const efter = produktAv(await wix("PATCH", `/stores/v3/products/${p.pid}`, kropp));
      rader.push({
        kort: p.kort,
        ok: true,
        revisionFore: fore.revision,
        revisionEfter: efter.revision,
        ...(hinder ? { publicerad: false, hinder } : {}),
        ...(markeId ? { marke: true } : {}),
      });
    } catch (e) {
      rader.push({ kort: p.kort, ok: false, fel: felText(e) });
    }
  }
  // ⚠️ PATCH-svaret är ingen återläsning — dess projektion saknar brödtexten.
  return summera(rader, torr ? "lästa (torrt)" : "skrivna");
}

/** Bild-id som produktens färgval pekar på (`options[].choicesSettings.choices[].linkedMedia`). */
function kopplandeBildIdn(produkt: Obj): string[] {
  const idn = new Set<string>();
  for (const o of ((produkt.options ?? []) as Obj[])) {
    const val = (((o.choicesSettings as Obj | undefined)?.choices ?? []) as Obj[]);
    for (const c of val) {
      for (const m of ((c.linkedMedia ?? []) as Obj[])) {
        if (typeof m.id === "string" && m.id) idn.add(m.id);
      }
    }
  }
  return [...idn];
}

/** Planen behöver bara kort, pid och bildlistan — bildplanen (bildplan.ts) delar steget. */
export async function stegMedia(
  plan: { produkter: Pick<SkrivProdukt, "kort" | "pid" | "media">[] },
  wix: WixAnrop,
  torr: boolean,
): Promise<StegUtfall> {
  const rader: StegRad[] = [];
  for (const p of plan.produkter) {
    try {
      const fore = produktAv(await wix("GET", `/stores/v3/products/${p.pid}`));
      // ☠️ LISTAN ERSÄTTER ALLT — ÄVEN BILDER SOM ETT FÄRGVAL PEKAR PÅ. En sida
      // med färgval (en färgsammanslagen Aosom-sida, eller en AE-sida med
      // färger) bär `linkedMedia` på varje val, och en bild som faller ur listan
      // tar valets bild med sig. Planens lista måste alltså bära varje sådan
      // bild, annars skrivs ingenting. Ett vanligt GET bär valen och deras
      // `linkedMedia` — uppmätt 2026-09-27, tre av tre val.
      const kopplade = kopplandeBildIdn(fore);
      const iPlanen = new Set(p.media.map((m) => m.id));
      const tappade = kopplade.filter((id) => !iPlanen.has(id));
      if (tappade.length > 0) {
        rader.push({
          kort: p.kort,
          ok: false,
          fel: `bildlistan tappar ${tappade.length} bild(er) som ett färgval pekar på — hoppad`,
        });
        continue;
      }
      if (torr) {
        rader.push({ kort: p.kort, ok: true, revision: fore.revision, bilder: p.media.length });
        continue;
      }
      // ⚠️ MEDIA SKRIVS ENSAM, och `media.main` skickas aldrig — den är read-only
      // i V3 och gav en extra omimport av huvudbilden. Listan ersätter allt.
      const kropp = {
        product: { revision: fore.revision, media: { itemsInfo: { items: p.media } } },
        fieldMask: { paths: ["media"] },
      };
      const efter = produktAv(await wix("PATCH", `/stores/v3/products/${p.pid}`, kropp));
      rader.push({ kort: p.kort, ok: true, bilder: p.media.length, revisionEfter: efter.revision });
    } catch (e) {
      rader.push({ kort: p.kort, ok: false, fel: felText(e) });
    }
  }
  return summera(rader, torr ? "lästa (torrt)" : "skrivna");
}

export async function stegKategorier(plan: Skrivplan, wix: WixAnrop, torr: boolean): Promise<StegUtfall> {
  const trad = await lasKategoritradet(wix);
  const idn = kategoriIdnUr(trad);
  // ☠️ Produkttypens kategori får inte saknas (lib/polish/typkategori.ts):
  // runda n328 missade Uppresningsfåtöljer, och brödsmulan hamnade under
  // Skönhet & Hälsa. Felet namnger produktens kort-id och kategorin, inget mer.
  const typfel = plan.produkter.flatMap((p) =>
    saknadeTypkategorier(p, trad).map((k) => `${p.kort}: ${k.kategori} ("${k.ord}" i namnet)`),
  );
  if (typfel.length) {
    return {
      ok: false,
      rader: [],
      avbrutet: `produkttypens kategori saknas: ${typfel.join("; ")} — lägg till den i kat, eller undanta den med skäl i katUndantag. Ingenting skrivet`,
      sammanfattning: "0 skrivna",
    };
  }
  const namnen = [...new Set(plan.produkter.flatMap((p) => p.kat))];
  const upplosta = namnen.filter((n) => UPPLOSTA[n] && trad.some((k) => k.namn === n && !k.synlig));
  if (upplosta.length) {
    return {
      ok: false,
      rader: [],
      avbrutet: `${upplosta.map((n) => `${n} är upplöst: ${UPPLOSTA[n]}`).join("; ")} — ingenting skrivet`,
      sammanfattning: "0 skrivna",
    };
  }
  const saknas = namnen.filter((n) => !idn.has(n));
  if (saknas.length) {
    // ☠️ Ett okänt namn skriver INGENTING — inte ens för de andra produkterna.
    return {
      ok: false,
      rader: [],
      avbrutet: `okänt kategorinamn: ${saknas.join(", ")} — ingenting skrivet`,
      sammanfattning: "0 skrivna",
    };
  }
  // En vara som bara ligger i avdelningen syns inte på någon underkategorisida.
  const utan = plan.produkter.filter(
    (p) => saknarUnderkategori(p.kat, trad) && !p.kat.some((n) => p.katUndantag?.some((u) => u.kat === n)),
  );
  if (utan.length) {
    return {
      ok: false,
      rader: [],
      avbrutet: `bara avdelningen, ingen underkategori: ${utan.map((p) => p.kort).join(", ")} — lägg till en underkategori i kat, eller undanta avdelningen med skäl i katUndantag. Ingenting skrivet`,
      sammanfattning: "0 skrivna",
    };
  }

  const perKat = new Map<string, SkrivProdukt[]>();
  for (const p of plan.produkter) for (const n of p.kat) perKat.set(n, [...(perKat.get(n) ?? []), p]);

  const rader: StegRad[] = [];
  for (const [namn, produkter] of perKat) {
    if (torr) {
      for (const p of produkter) rader.push({ kort: p.kort, kat: namn, ok: true, torr: true });
      continue;
    }
    try {
      const svar = (await wix("POST", `/categories/v1/bulk/categories/${idn.get(namn)}/add-items`, {
        items: produkter.map((p) => ({ catalogItemId: p.pid, appId: WIX_STORES_APP_ID })),
        treeReference: TRAD,
      })) as Obj;
      const d = ((svar.data as Obj | undefined) ?? svar) as Obj;
      const res = (d.results ?? []) as Obj[];
      produkter.forEach((p, i) => {
        // Facit är bulk-svarets rad per produkt. Saknas id i raden härleds den ur
        // originalIndex mot det vi faktiskt skickade.
        const traff =
          res.find((x) => ((x.itemMetadata as Obj | undefined)?.item as Obj | undefined)?.catalogItemId === p.pid)
          ?? res.find((x) => (((x.itemMetadata as Obj | undefined)?.originalIndex as number | undefined) ?? -1) === i);
        const m = (traff?.itemMetadata ?? null) as Obj | null;
        const felJson = m?.error ? JSON.stringify(m.error) : "";
        // En omkörning svarar ALREADY_EXISTS — produkten ÄR då kopplad.
        const redan = felJson.includes("ALREADY_EXISTS");
        rader.push({
          kort: p.kort,
          kat: namn,
          ok: m?.success === true || redan,
          ...(redan ? { redan: true } : {}),
          ...(m?.success !== true && !redan ? { fel: redigera(felJson).slice(0, 200) || "inget utfall för raden" } : {}),
        });
      });
    } catch (e) {
      for (const p of produkter) rader.push({ kort: p.kort, kat: namn, ok: false, fel: felText(e) });
    }
  }
  return summera(rader, torr ? "rader planerade (torrt)" : "rader kopplade");
}

export async function stegSku(plan: Skrivplan, wix: WixAnrop, torr: boolean): Promise<StegUtfall> {
  const rader: StegRad[] = [];
  for (const p of plan.produkter) {
    if (p.varianter !== undefined) {
      // ☠️ En sammanslagen sida: varje färg bär sin egen artikel och SKU från
      // sammanslagningen. Steget skriver en SKU på alla varianter, så här hade
      // det gett alla färger samma SKU. Det rör dem aldrig.
      rader.push({ kort: p.kort, ok: true, hoppad: "sammanslagen sida — varianternas SKU:er rörs inte" });
      continue;
    }
    try {
      // Färsk GET med valens namn — variantobjektet byggs ALDRIG från grunden.
      // ☠️ Med varukostnaden (MERCHANT_DATA): en variantsInfo-PATCH ersätter varianten,
      // och utan fältet i läsningen nollade varje polering sidans kostnad.
      const lasning = await lasMedKostnad(wix, `/stores/v3/products/${p.pid}?fields=VARIANT_OPTION_CHOICE_NAMES`);
      const prod = produktAv(lasning.svar);
      const vs = (((prod.variantsInfo as Obj | undefined)?.variants ?? []) as Obj[]);
      if (vs.length !== 1) {
        rader.push({ kort: p.kort, ok: false, fel: `oväntat antal varianter: ${vs.length} — hoppad` });
        continue;
      }
      if (vs[0].id !== p.variantId) {
        rader.push({ kort: p.kort, ok: false, fel: "variantens id stämmer inte med planen — hoppad" });
        continue;
      }
      const pris = ((vs[0].price as Obj | undefined)?.actualPrice as Obj | undefined)?.amount ?? null;
      // ☠️ Den gamla SKU:n skrivs aldrig ut: den är härledd ur den tyska titeln,
      // och en titel kan bära leverantörens artikelnummer.
      const rad: StegRad = {
        kort: p.kort,
        ok: true,
        skuAndras: vs[0].sku !== p.sku,
        variantSynligFore: vs[0].visible === true,
        prisFore: pris,
        // Syns bara när den inte gick att läsa: då följer inte kostnaden med skrivningen.
        ...(lasning.kostnadLasbar ? {} : { kostnad: "går inte att läsa (MERCHANT_DATA nekas) — följer inte med" }),
      };
      if (torr) {
        rader.push(rad);
        continue;
      }
      // Ändra BARA sku; allt annat följer med ur GET:en. `visible` skickas med
      // explicit (en variantsInfo-PATCH publicerar annars ett utkast), och
      // `options` måste stå i fältmasken på en flervariantsprodukt.
      //
      // ☠️ Den enda varianten blir synlig. Textsteget har redan publicerat
      // produkten, och en publicerad sida vars enda variant är dold visar
      // "Slutsåld" med fullt lager (2026-09-06). Två utkast i lager hade just
      // det felet 2026-10-08, och skrivningen hade publicerat dem så.
      const produkt: Obj = {
        revision: prod.revision,
        visible: prod.visible,
        variantsInfo: { variants: vs.map((v) => ({ ...variantMedKostnad(v), sku: p.sku, visible: true })) },
      };
      const vagar = ["variantsInfo", "visible"];
      if (Array.isArray(prod.options)) {
        produkt.options = prod.options;
        vagar.push("options");
      }
      const efter = produktAv(await wix("PATCH", `/stores/v3/products/${p.pid}`, { product: produkt, fieldMask: { paths: vagar } }));
      rader.push({ ...rad, revisionEfter: efter.revision });
    } catch (e) {
      rader.push({ kort: p.kort, ok: false, fel: felText(e) });
    }
  }
  return summera(rader, torr ? "lästa (torrt)" : "skrivna");
}

const normeraMarke = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().toLowerCase() : "");

export async function stegVerifiera(
  plan: Skrivplan,
  wix: WixAnrop,
  pub: Publiceringsplan = INGEN_PUBLICERINGSPLAN,
): Promise<StegUtfall> {
  const idn = await kategoriIdn(wix);
  const rader: StegRad[] = [];
  for (const p of plan.produkter) {
    const hinder = pub.hinder.get(p.pid) ?? null;
    const markesnamn = pub.markesnamn.get(p.pid) ?? null;
    try {
      const prod = produktAv(
        await wix(
          "GET",
          `/stores/v3/products/${p.pid}?fields=PLAIN_DESCRIPTION&fields=MEDIA_ITEMS_INFO&fields=DIRECT_CATEGORIES_INFO&fields=VARIANT_OPTION_CHOICE_NAMES`,
        ),
      );
      // ☠️ Bevisa att fälten FANNS i projektionen innan en nolla tolkas som fel.
      const items = ((prod.media as Obj | undefined)?.itemsInfo as Obj | undefined)?.items;
      const kat = (prod.directCategoriesInfo as Obj | undefined)?.categories;
      const vs = (prod.variantsInfo as Obj | undefined)?.variants;
      const saknas = [
        typeof prod.plainDescription !== "string" && "plainDescription",
        !Array.isArray(items) && "media.itemsInfo",
        !Array.isArray(kat) && "directCategoriesInfo",
        !Array.isArray(vs) && "variantsInfo",
      ].filter(Boolean);
      if (saknas.length) {
        rader.push({ kort: p.kort, ok: false, fel: `fält saknas i projektionen: ${saknas.join(", ")}` });
        continue;
      }

      const text = prod.plainDescription as string;
      const tags = ((((prod.seoData as Obj | undefined)?.tags) ?? []) as Obj[]);
      const titel = tags.filter((t) => t.type === "title");
      const meta = tags.filter((t) => t.type === "meta" && (t.props as Obj | undefined)?.name === "description");
      const nyckelord = ((((prod.seoData as Obj | undefined)?.settings as Obj | undefined)?.keywords) ?? []) as unknown[];
      const bilder = items as Obj[];
      const katIdn = (kat as Obj[]).map((c) => c.id);
      const varianter = vs as Obj[];
      const sammanslagen = p.varianter !== undefined;

      const kontroller: Record<string, boolean> = {
        text: fnv1a64(text) === p.textHash && text.length === p.textTecken,
        namn: prod.name === p.namn,
        slug: prod.slug === p.slug,
        // En produkt med ett hinder ska vara osynlig efter textsteget, alla andra synliga.
        synlig: prod.visible === (hinder === null),
        ...(markesnamn
          ? { marke: normeraMarke((prod.brand as Obj | undefined)?.name) === normeraMarke(markesnamn) }
          : {}),
        seo:
          tags.length === 2 && titel.length === 1 && titel[0].children === p.seoTitel
          && meta.length === 1 && (meta[0].props as Obj).content === p.seoBesk && nyckelord.length === 0,
        media:
          bilder.length === p.media.length
          && bilder.every((b, i) => b.id === p.media[i].id && (b.altText ?? "") === p.media[i].altText),
        kategorier: p.kat.every((n) => idn.has(n) && katIdn.includes(idn.get(n))),
        // ☠️ En sammanslagen sida: varianterna ska vara lika många som när
        // planen byggdes, och varenda en synlig. En variant utan `visible`
        // visar färgen som slutsåld (2026-09-06), och det är vad en textskrivning
        // aldrig får lämna efter sig.
        ...(sammanslagen
          ? {
            varianter: varianter.length === p.varianter,
            variantSynlig: varianter.length > 0 && varianter.every((v) => v.visible === true),
          }
          : {
            sku: varianter.length === 1 && varianter[0].sku === p.sku,
            variantSynlig: varianter.length === 1 && varianter[0].visible === true,
            variantId: varianter.length === 1 && varianter[0].id === p.variantId,
          }),
      };
      const fel = Object.entries(kontroller).filter(([, v]) => !v).map(([k]) => k);
      rader.push({
        kort: p.kort,
        ok: fel.length === 0,
        ...(fel.length ? { fel: fel.join(", ") } : {}),
        rev: prod.revision,
        bilder: bilder.length,
        kategorier: katIdn.length,
        ...(sammanslagen ? { varianter: varianter.length } : {}),
        pris: varianter.length === 1 ? ((varianter[0].price as Obj | undefined)?.actualPrice as Obj | undefined)?.amount ?? null : null,
        lager: (prod.inventory as Obj | undefined)?.availabilityStatus ?? null,
        ...(hinder ? { publicerad: false, hinder } : {}),
      });
    } catch (e) {
      rader.push({ kort: p.kort, ok: false, fel: felText(e) });
    }
  }
  return summera(rader, "helt verifierade");
}

export async function korSteg(
  steg: Steg,
  plan: Skrivplan,
  wix: WixAnrop,
  torr: boolean,
  pub: Publiceringsplan = INGEN_PUBLICERINGSPLAN,
): Promise<StegUtfall> {
  switch (steg) {
    case "text":
      return stegText(plan, wix, torr, pub);
    case "media":
      return stegMedia(plan, wix, torr);
    case "kategorier":
      return stegKategorier(plan, wix, torr);
    case "sku":
      return stegSku(plan, wix, torr);
    case "verifiera":
      return stegVerifiera(plan, wix, pub);
  }
}
