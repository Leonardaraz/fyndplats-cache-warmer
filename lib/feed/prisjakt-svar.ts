// lib/feed/prisjakt-svar.ts
//
// Svaret för de stora XML-flödena: XML:en som den är, strömmad i bitar om
// 64 kB utan Content-Length. Vercels CDN packar den åt varje läsare efter
// läsarens Accept-Encoding.
//
// ☠️ PACKA ALDRIG SVARET SJÄLV (mätt 2026-12-31). Next 16.4.5 och senare tar
// bort Content-Encoding ur en rutts svar men skickar kroppen som den är
// (next/dist/server/send-response.js, vercel/next.js#101192). Flödena skickades
// förut som gzip med Content-Encoding, och från bytet av Next 2026-12-25 kom de
// därför fram packade två gånger: märkningen var borta, och CDN:en packade
// gzip-filen en gång till. Den som packar upp en gång fick en gzip-fil i
// stället för XML. lib/feed/nexts-sandare.test.ts läser svaren genom Nexts egen
// sändare; proven på Response-objektet var gröna hela tiden.
//
// CDN:EN HÅLLER INGEN KOPIA AV FLÖDENA. Den behåller inget svar över 10 MB,
// inte heller ett strömmat (mätt i produktion 2026-11-11: 11,4 MB gav MISS tre
// gånger i rad), och flödena är 26–41 MB. Det kostar inget: läsaren får den
// sparade kopian ur Runtime Cache (lib/feed/flodeslager.ts) på ett par
// sekunder, och CDN:en tappade ändå de packade svaren mellan hämtningarna
// (mätt 2026-11-15).
//
// LÖVMODUL med flit, så att `node --test` kan ladda den.

import { gunzipSync, gzipSync } from "node:zlib";

/** Bitstorleken i strömmen. */
const BIT_BYTE = 64 * 1024;

/**
 * Prisjakt-rutternas varningsgräns för det strömmade svaret. Den sattes efter
 * dokumentationens 20 MB; mätningen ovan visar att gränsen i praktiken är 10 MB.
 */
export const PRISJAKT_VARNING_BYTE_STROMMAT = 19_000_000;

/** XML:en som en ström. Samma byte som strängen, i bitar. */
export function strommatXml(xml: string): ReadableStream<Uint8Array> {
  return strommadeByte(new TextEncoder().encode(xml));
}

/** Byte som en ström, i bitar om 64 kB. */
function strommadeByte(byte: Uint8Array): ReadableStream<Uint8Array> {
  let i = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (i >= byte.length) {
        controller.close();
        return;
      }
      controller.enqueue(byte.subarray(i, i + BIT_BYTE));
      i += BIT_BYTE;
    },
  });
}

/**
 * Sant när flödet saknar varor. Ett tomt flöde är aldrig rätt: det betyder att
 * katalogen eller varianterna inte gick att läsa, och den som läser in det
 * tar bort varenda vara hos sig.
 */
export function arTomtFlode(xml: string): boolean {
  return !xml.includes("<item>");
}

/**
 * Svaret i stället för ett tomt flöde: 503 som inte sparas någonstans.
 * Läsaren behåller då sin förra inläsning, och CDN:en sin förra kopia.
 */
export function tomtFlodeSvar(vilket: string): Response {
  console.error(`[flode] ${vilket} byggdes utan en enda vara och skickas inte. Läsaren får 503 och behåller förra inläsningen.`);
  return new Response("Flödet kan inte byggas just nu", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "600" },
  });
}

/**
 * Så här håller CDN:en ett flöde: färskt i en timme, och sedan det gamla i
 * högst två timmar till medan nästa byggs.
 *
 * ☠️ INTE ETT DYGN. Med stale-while-revalidate=86400 får den som hämtar en
 * gång om dygnet (Google Merchant Center) alltid förra hämtningens fil, alltså
 * gårdagens priser. Med två timmar är ett svar aldrig äldre än tre: ett äldre
 * svar räknas som borta, och hämtningen bygger ett nytt (långsamt men rätt).
 * /api/cron/farska-floden hämtar varannan timme, så det ska sällan hända.
 */
export const FLODE_CACHE = "public, max-age=3600, s-maxage=3600, stale-while-revalidate=7200";

/**
 * Svaret för ett nybyggt flöde: XML:en strömmad, aldrig packad här (se överst).
 *
 * `request` skickas bara när en läsare utifrån frågar. Rutterna som läser
 * varandra anropar utan, och får då XML:en som den är, också ett tomt flöde.
 */
export function flodessvar(
  xml: string,
  request?: Request,
  opts: { cacheControl?: string; rubriker?: Record<string, string> } = {},
): Response {
  if (request && arTomtFlode(xml)) return tomtFlodeSvar(new URL(request.url).pathname);
  return new Response(strommatXml(xml), {
    headers: {
      ...opts.rubriker,
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": opts.cacheControl ?? FLODE_CACHE,
      Vary: "Accept-Encoding",
    },
  });
}

/** Flödet som gzip, så som det sparas i Runtime Cache. Skickas aldrig så till en läsare (se överst). */
export function gzipFlode(xml: string): Buffer<ArrayBuffer> {
  return gzipSync(xml, { level: 6 });
}

// ---------------------------------------------------------------------------
// Svaren ur den sparade kopian (lib/feed/flodeslager.ts).
//
// ☠️ CDN:EN BEHÅLLER INTE ETT FLÖDE SOM SÄLLAN HÄMTAS (mätt 2026-11-15). Varje
// körning av /api/cron/farska-floden fick MISS på Google-, PriceRunner- och
// Pinterest-flödet, fast förra körningen byggt kopian två timmar tidigare och
// den skulle ha gällt i tre. Vercel: "If your asset is rarely requested (e.g.
// once a day), it may be evicted from the regional cache"
// (vercel.com/docs/caching/cdn-cache, Limits). Den som hämtar en gång om
// dygnet (Google Merchant Center, PriceRunner, Pinterest) eller tre gånger om
// dygnet (Prisjakt) fick därför nästan alltid vänta på ett bygge: 50–78 s.
// En kopia sparad i Vercels Runtime Cache läses i stället på en sekund eller
// två, och svaren nedan byggs ur den.
// ---------------------------------------------------------------------------

/** En sparad kopia av ett flöde: gzip-filen, när bygget började och den okomprimerade storleken. */
export type FlodesKopia = { gz: Uint8Array<ArrayBuffer>; byggd: number; xmlByte: number };

/** Det HEAD behöver veta om kopian, utan att läsa själva filen. */
export type KopiansHuvud = { byggd: number; gzByte: number; xmlByte: number };

/**
 * CDN-tiden för ett svar ur kopian: färskt tills kopian är en timme gammal,
 * minst en minut, och sedan det gamla i högst två timmar medan nästa hämtas,
 * som FLODE_CACHE. En kopia som redan är två timmar gammal ska alltså inte
 * hållas en timme till.
 */
export function kopiansCacheControl(alderS: number): string {
  const s = Math.min(3600, Math.max(60, Math.round(3600 - Math.max(0, alderS))));
  return `public, max-age=${s}, s-maxage=${s}, stale-while-revalidate=7200`;
}

/**
 * Svaret ur kopian: XML:en uppackad och strömmad, samma tecken som byggdes.
 *
 * `rubriker` läggs till sist: det hemliga Prisjakt-flödet skickar
 * X-Robots-Tag och en egen CDN-tid med stale-if-error.
 */
export function flodessvarUrKopia(
  kopia: FlodesKopia,
  opts: { nu?: number; rubriker?: Record<string, string> } = {},
): Response {
  return new Response(strommadeByte(gunzipSync(kopia.gz)), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": kopiansCacheControl(((opts.nu ?? Date.now()) - kopia.byggd) / 1000),
      "Last-Modified": new Date(kopia.byggd).toUTCString(),
      Vary: "Accept-Encoding",
      ...opts.rubriker,
    },
  });
}

/**
 * Svaret på HEAD: samma rubriker som GET skulle ge, utan att något byggs.
 *
 * ☠️ MÄTT 2026-11-15: CDN:EN NYCKLAR PÅ METODEN. En HEAD läser aldrig GET:s
 * kopia (vercel.com/docs/caching/cdn-cache/purge, "Cache keys"), och utan en
 * egen HEAD kör Next GET och bygger hela flödet: 52 s för ett svar utan kropp,
 * medan GET-kopian låg i samma region. Pinterest gör en HEAD före varje
 * inläsning (loggen 09:12–09:13 UTC samma dag).
 *
 * Tiden står med när det finns en sparad kopia att läsa den ur. Ingen längd och
 * ingen packning: CDN:en väljer packningen åt varje läsare, och Next tar ändå
 * bort båda rubrikerna. `no-store`: svaret ska spegla kopian som den är nu,
 * inte för en timme sedan.
 */
export function huvudsvar(opts: { kopia?: KopiansHuvud | null; rubriker?: Record<string, string> } = {}): Response {
  const rubriker: Record<string, string> = {
    ...opts.rubriker,
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "no-store",
    Vary: "Accept-Encoding",
  };
  if (opts.kopia) rubriker["Last-Modified"] = new Date(opts.kopia.byggd).toUTCString();
  return new Response(null, { status: 200, headers: rubriker });
}

/**
 * Vem som hämtar, för loggen: Accept-Encoding och läsarens namn ur
 * User-Agent ("Pinterestbot/1.0", "Googlebot/2.1"), aldrig mer än så. Där
 * syns vad Pinterest och de andra läsarna skickar.
 */
export function lasare(request?: Request): string {
  const ae = (request?.headers.get("accept-encoding") ?? "").trim().slice(0, 40) || "utan accept-encoding";
  // Bara början av User-Agent: regexen nedan tar kvadratisk tid mot längden,
  // och vem som helst kan skicka tiotals kB (32 kB: 2,3 s CPU per anrop, mätt
  // 2026-11-15). Robotarnas namn står långt före tecken 512.
  const ua = (request?.headers.get("user-agent") ?? "").slice(0, 512);
  const robot = ua.match(/[\w.-]*(?:bot|pinterest|google|facebook|meta|pricerunner|gowish|onskeskyen|heylink|crawler|spider)[\w./-]*/i)?.[0];
  const namn = (robot ?? ua.split(/[\s(;]/)[0] ?? "").slice(0, 40) || "okänd";
  return `${ae}; ${namn}`;
}

/**
 * Antal som går att logga: inga nummer, inga märken, bara räknare. Flödet har
 * en vara per rad (lib/feed/prisjakt.ts), så raderna räknas var för sig.
 */
export function prisjaktRakning(xml: string): { varor: number; gtin: number; mpn: number; mpnMedMarke: number; byte: number } {
  let varor = 0;
  let gtin = 0;
  let mpn = 0;
  let mpnMedMarke = 0;
  for (const rad of xml.split("\n")) {
    if (!rad.startsWith("<item>")) continue;
    varor++;
    if (rad.includes("<g:gtin>")) gtin++;
    if (rad.includes("<g:mpn>")) {
      mpn++;
      if (!rad.includes("<g:brand>Fyndplats</g:brand>")) mpnMedMarke++;
    }
  }
  return { varor, gtin, mpn, mpnMedMarke, byte: Buffer.byteLength(xml) };
}
