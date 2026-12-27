// Produktsidornas cachetid och cachetaggar. LÖVMODUL med flit: inga importer,
// så `node --test` kan ladda den.
//
// ETT DYGN SEDAN 2026-12-13 (Leonard). Mätt samma dag: /produkt/[slug] byggdes
// om ungefär 32 000 gånger per dygn, och ungefär tre av fyra ombyggnader var
// tidsstyrda (säkerhetsnätet gick ut), inte ändringar. Ändringarna töms redan
// per produkt inom minuter (nedan), så nätet behövde inte vara sex timmar.
// ☠️ Sidfotens Google-betyg (lib/google-reviews.ts) låg kvar på sex timmar i
// unstable_cache och hade hållit KVAR varje produktsida på sex timmar: Next
// sänker sidans tid till cachens (node_modules/next/dist/server/web/
// spec-extension/unstable-cache.js). Den läser nu samma konstant.
//
// VARFÖR SEX TIMMAR, OCH VARFÖR TAGGAR PER PRODUKT (2026-10-01; historik).
//
// Mätt i Vercel Observability 2026-09-30, 12 h utan deploy: /produkt/[slug]
// byggdes om ~12 000 gånger (24K ISR-skrivningar, 126K av sajtens 163K
// skrivenheter, 1 h Active CPU). Sidan sade `revalidate = 3600`, men
// V3-hämtningen i lib/products.ts hade `revalidate: 300`, och Next sänker HELA
// rutten till den lägsta fetch-tiden (node_modules/next/dist/docs/01-app/
// 02-guides/caching-without-cache-components.md, "Revalidation frequency").
// Sidorna byggdes alltså om var femte minut så fort någon (kund, sökmotor,
// länkförladdning) tittade.
//
// Nu: sidan och ALLA hämtningar på produktsidans väg har minst sidans tid, och
// en ändring på en produkt tömmer just den produktens poster direkt:
//   · Wix-sidan av ändringen (pris, lager, synlighet, text, bilder — synken,
//     fyndauktionen, Leonards egna ändringar) fångas av /api/cron/uppdatera-andrade
//     via V3-fältet updatedDate, var femte minut.
//   · Köp: samma cron läser nya ordrar och tömmer de köpta produkterna (lagret).
//   · Motorns sida (recensioner) fångas av samma cron via motorns
//     /api/review-andringar.
//   · Motorn kan dessutom säga till direkt (fyndauktionens prissteg) via
//     /api/admin/uppdatera-produkter.
// Tiden är ett SÄKERHETSNÄT, inte färskheten. Leonard 2026-09-30: sex, inte
// tolv, tills det har fungerat en vecka. Leonard 2026-12-13: ett dygn.
//
// ⚠️ EN PRODUKT SOM RADERAS I WIX UTAN ATT DÖLJAS FÖRST syns inte i updatedDate
// (den finns inte kvar att fråga på). Dess sida ligger kvar tills säkerhetsnätet
// går ut. Dölj först och radera sedan — det gör motorn själv.
//
// ☠️ EN GLOBAL TAGG TÖMMER ALLT. "reviews" sitter på varje produktsidas
// recensionshämtning, så revalidateTag("reviews") gör alla ~3 700 sidor inaktuella
// på en gång — en massombyggnad. Uppdatera därför med taggarna nedan, per produkt.

/** Produktsidans säkerhetsnät i sekunder (ett dygn). Måste vara samma tal som
 *  `revalidate` i app/produkt/[slug]/page.tsx (den måste vara en literal) —
 *  lib/produkt-cache.test.ts håller ihop dem. */
export const PRODUKTSIDA_SEKUNDER = 86400;

/** Wix V3-produkten (pris per variant, bilder per färg, alt-texter). */
export const produktTagg = (wixId: string) => `produkt-${wixId}`;
/** Motorns recensioner för produkten. */
export const recensionsTagg = (wixId: string) => `recensioner-${wixId}`;
/** Motorns produktsäkerhetsuppgifter (GPSR). */
export const gpsrTagg = (wixId: string) => `gpsr-${wixId}`;
/** Bärs av de ANDRA sidorna, de slutsålda som tipsar om varan (lib/lager-nu.ts).
 *  Töms bara när varan inte längre går att köpa: en ny text eller ett nytt pris
 *  på varan bygger inte om dem. Finns inte bland produktensTaggar med flit. */
export const tipsTagg = (wixId: string) => `tips-${wixId}`;

/** Alla taggar en produktsida bär per produkt — för en tömning för hand
 *  (/api/admin/revalidate?tag=…). Den automatiska tömningen tar bara den tagg
 *  som hör till det som ändrats, se `planeraUppdatering`. */
export function produktensTaggar(wixId: string): string[] {
  return [produktTagg(wixId), recensionsTagg(wixId), gpsrTagg(wixId)];
}

// ─── Vad som ska tömmas när produkter ändrats ───────────────────────────────
// Ren planering. Själva tömningen och uppslagen mot Wix ligger i
// lib/produktsidor-uppdatera.ts (som inte kan laddas av node --test).

/** Vad som ändrats. Styr vilken tagg som töms: en prisändring behöver inte
 *  hämta om recensionerna, och tvärtom. GPSR töms aldrig automatiskt — uppgifterna
 *  ändras bara när leverantören skriver om en text, och motorns svar ligger ändå
 *  i dess CDN i en timme. */
export type Andring = "produkt" | "recensioner";

export interface AndradProdukt {
  /** Wix-produktens id. */
  id: string;
  /** Nuvarande slug, om avsändaren vet den. Annars slås den upp i Wix. */
  slug?: string;
  /** Tidigare slugar (en omdöpt produkt): deras sidor töms också. */
  gamlaSlugs?: string[];
  /** Vad som ändrats. Saknas det räknas det som produkten (pris, lager, text, bilder). */
  vad?: Andring;
  /** Wix `visible`, när avsändaren vet det. En dold produkt töms men värms inte: sidan svarar 404. */
  synlig?: boolean;
  /** Wix `updatedDate` (ISO), när avsändaren vet det. Styr när sidan värms, se `varmningsplan`. */
  uppdaterad?: string;
  /** Varan går inte att köpa längre, eller kan ha tagit slut: töm också de
   *  slutsålda sidorna som tipsar om den (`tipsTagg`). */
  tips?: boolean;
}

/** Det av Wix V3-produkten som avgör vad som töms. */
export interface V3Rad {
  id?: string;
  slug?: string;
  visible?: boolean;
  updatedDate?: string;
  inventory?: { availabilityStatus?: string };
}

/** En ändrad produkt i Wix som en post i planen. `null` utan id. */
export function andradUrWix(p: V3Rad): AndradProdukt | null {
  if (!p.id) return null;
  return {
    id: p.id,
    slug: p.slug,
    vad: "produkt",
    ...(typeof p.visible === "boolean" ? { synlig: p.visible } : {}),
    ...(p.updatedDate ? { uppdaterad: p.updatedDate } : {}),
    ...(p.visible === false || p.inventory?.availabilityStatus === "OUT_OF_STOCK" ? { tips: true } : {}),
  };
}

/** Högst så många gamla slugar per produkt. */
const MAX_GAMLA_SLUGS = 10;

export interface Uppdateringsplan {
  /** Unika, giltiga produkt-id:n. */
  ids: string[];
  /** Cachetaggar att tömma, per produkt (aldrig en global tagg). */
  taggar: string[];
  /** Sidor att tömma, /produkt/<slug>. */
  sokvagar: string[];
  /** Nuvarande slugar — de här sidorna värms efteråt. */
  slugs: string[];
  /** Id:n vi inte hittade någon slug för: bara taggarna töms. */
  utanSlug: string[];
  /** Nuvarande slug per id, för de id som har en. */
  slugPerId: Record<string, string>;
  /** Poster som föll bort som ogiltiga. */
  ogiltiga: number;
}

// Wix-id:n är GUID. En slug blir en sökväg (/produkt/<slug>) som både töms och
// värms, så bara bokstäver, siffror, bindestreck och understreck släpps igenom:
// en punkt, ett bakåtsnedstreck eller ett kontrolltecken hade kunnat peka
// värmningen mot en annan rutt (URL-tolken gör `\..\` till `/../`). Alla 3 696
// produktslugar i sitemapen 2026-09-30 var a–z, 0–9 och bindestreck; bokstäver
// utöver a–z (ÅÄÖ) tillåts ändå, för säkerhets skull.
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[\p{L}\p{N}_-]{1,200}$/u;

export const giltigtId = (id: unknown): id is string => typeof id === "string" && ID.test(id.trim());
export const giltigSlug = (s: unknown): s is string => typeof s === "string" && SLUG.test(s.trim());

/**
 * Slår ihop posterna per id och räknar fram taggar och sökvägar.
 * `slugPerId` är Wix-uppslaget för id:n som saknade slug (och vinner inte över
 * en slug avsändaren skickat — den är färskare än ett uppslag som kan släpa).
 */
export function planeraUppdatering(
  poster: readonly AndradProdukt[],
  slugPerId: ReadonlyMap<string, string> = new Map(),
): Uppdateringsplan {
  const perId = new Map<string, { slug?: string; gamla: Set<string>; produkt: boolean; recensioner: boolean; tips: boolean }>();
  let ogiltiga = 0;
  for (const p of poster) {
    if (!p || typeof p !== "object" || !giltigtId(p.id)) {
      ogiltiga++;
      continue;
    }
    const id = p.id.trim().toLowerCase();
    const rad = perId.get(id) ?? { gamla: new Set<string>(), produkt: false, recensioner: false, tips: false };
    if (giltigSlug(p.slug)) rad.slug = p.slug.trim();
    const gamla = Array.isArray(p.gamlaSlugs) ? p.gamlaSlugs.slice(0, MAX_GAMLA_SLUGS) : [];
    for (const g of gamla) if (giltigSlug(g)) rad.gamla.add(g.trim());
    if (p.vad === "recensioner") rad.recensioner = true;
    else rad.produkt = true;
    if (p.tips === true) rad.tips = true;
    perId.set(id, rad);
  }

  const ids = [...perId.keys()];
  const taggar: string[] = [];
  for (const [id, rad] of perId) {
    if (rad.produkt) taggar.push(produktTagg(id));
    if (rad.recensioner) taggar.push(recensionsTagg(id));
    if (rad.tips) taggar.push(tipsTagg(id));
  }
  const sokvagar = new Set<string>();
  const slugs: string[] = [];
  const utanSlug: string[] = [];
  const slugForId: Record<string, string> = {};
  for (const [id, rad] of perId) {
    const slug = rad.slug ?? slugPerId.get(id);
    if (slug && giltigSlug(slug)) {
      sokvagar.add(`/produkt/${slug}`);
      slugs.push(slug);
      slugForId[id] = slug;
    } else {
      utanSlug.push(id);
    }
    for (const g of rad.gamla) sokvagar.add(`/produkt/${g}`);
  }
  return { ids, taggar, sokvagar: [...sokvagar], slugs: [...new Set(slugs)], utanSlug, slugPerId: slugForId, ogiltiga };
}

// ─── Vilka tömda sidor som värms, och när ───────────────────────────────────
//
// ☠️ EN STOR ÄNDRING LÄMNADE HUNDRATALS SIDOR KALLA (2026-10-29). Cronen tömde
// varje ändrad produkt men värmde bara de 120 nyaste. Kl. 12:46 UTC hade 998
// produkter ändrats i fönstret: 878 sidor låg tömda tills en kund öppnade dem
// och väntade på ombyggnaden (uppmätt samma kväll: 8 av 80 slumpade
// produktsidor svarade REVALIDATED på 1,0–1,3 s, mot 0,3 s från cachen).
//
// Fönstret är elva minuter och cronen går var femte, så en ändring töms av två
// eller tre körningar i följd (Wix läsning kan släpa, se uppdatera-andrade).
// Att värma allt vid varje tömning hade byggt varje sida två eller tre gånger.
// Därför:
//   · SISTA GÅNGEN en ändring syns (nästa körnings fönster når inte bak till
//     den) värms sidan alltid, hur många de än är. Då har Wix haft minst sex
//     minuter på sig, och ingen senare körning tömmer sidan igen.
//   · Vid de tidigare tömningarna värms de nyaste upp till `direkt` stycken,
//     som förut, så att en enstaka ändring är varm inom fem minuter.
//   · Köp och recensioner saknar tidsstämpel och värms varje gång (de är få).
//   · En dold produkt värms aldrig: sidan svarar 404, och VEVOR-importens
//     utkast (~70 per fönster) räknades förut som 70 misslyckade värmningar.

export interface Varmningsplan {
  /** Slugar att värma, de som måste först. */
  slugs: string[];
  /** Sidor som syns sista gången och därför måste värmas. */
  sista: number;
  /** Dolda produkter, som töms men inte värms. */
  dolda: number;
}

export function varmningsplan(
  poster: readonly AndradProdukt[],
  slugPerId: Readonly<Record<string, string>>,
  opts: { start: number; sistaSynMs: number; direkt: number },
): Varmningsplan {
  const perId = new Map<string, { dold: boolean; uppdaterad: number | null; utanTid: boolean }>();
  for (const p of poster) {
    if (!p || typeof p !== "object" || !giltigtId(p.id)) continue;
    const id = p.id.trim().toLowerCase();
    const rad = perId.get(id) ?? { dold: false, uppdaterad: null, utanTid: false };
    if (p.synlig === false) rad.dold = true;
    const t = typeof p.uppdaterad === "string" ? Date.parse(p.uppdaterad) : NaN;
    if (Number.isFinite(t)) rad.uppdaterad = Math.max(rad.uppdaterad ?? t, t);
    else rad.utanTid = true;
    perId.set(id, rad);
  }
  const grans = opts.start - opts.sistaSynMs;
  const sista: string[] = [];
  const ovriga: { slug: string; t: number }[] = [];
  let dolda = 0;
  for (const [id, rad] of perId) {
    const slug = slugPerId[id];
    if (!slug) continue;
    if (rad.dold) {
      dolda++;
      continue;
    }
    if (rad.uppdaterad !== null && rad.uppdaterad <= grans && !rad.utanTid) sista.push(slug);
    else ovriga.push({ slug, t: rad.utanTid ? Infinity : (rad.uppdaterad ?? Infinity) });
  }
  ovriga.sort((a, b) => b.t - a.t);
  const slugs = [...new Set([...sista, ...ovriga.slice(0, Math.max(0, opts.direkt)).map((o) => o.slug)])];
  return { slugs, sista: sista.length, dolda };
}

/** Id:n som behöver slås upp i Wix innan planen kan göras komplett. */
export function behoverSlug(poster: readonly AndradProdukt[]): string[] {
  const med = new Set<string>();
  const alla = new Set<string>();
  for (const p of poster) {
    if (!p || typeof p !== "object" || !giltigtId(p.id)) continue;
    const id = p.id.trim().toLowerCase();
    alla.add(id);
    if (giltigSlug(p.slug)) med.add(id);
  }
  return [...alla].filter((id) => !med.has(id));
}
