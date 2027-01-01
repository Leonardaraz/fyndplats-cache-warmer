// lib/flodesvarmning.ts
//
// Håller sitemapen färsk mellan hämtningarna, och provar att flödena går att
// läsa.
//
// SITEMAPEN hämtas till slut, så att CDN:ens kopia förnyas varannan timme.
//
// FLÖDENA provas bara. De är 26–41 MB, och CDN:en behåller inget svar över
// 10 MB (lib/feed/prisjakt-svar.ts). De som sparas i Runtime Cache
// (lib/feed/flodeslager.ts) byggs i jobbet, och läsaren får dem därifrån. Här
// läses bara början: är den inte XML är det ett fel, också när svaret är 200.
//
// ☠️ MÄTT 2026-12-31: SÅ GICK FLÖDENA UT I SEX DYGN. Från bytet av Next den 25
// december kom de fram packade en gång för mycket, och det här jobbet läste dem
// tolv gånger om dygnet och skrev "200" i loggen. Ett svar utan fel är inget
// kvitto.
//
// LÖVMODUL med flit, så att `node --test` kan ladda den. Prisjakts hemliga
// adress står inte här och får aldrig göra det (CLAUDE.md).

/** Det som hämtas, i den här ordningen. Sitemapen först: den är minst. */
export const ADRESSER_ATT_HAMTA = [
  "/sitemap.xml",
  "/feed/google.xml",
  "/feed/products.xml",
  // Jobbet har redan byggt och sparat Google- och Pinterest-flödet, så de
  // hämtningarna läser kopian. Produktflödet byggs vid varje hämtning.
  "/feed/pinterest.xml",
  // PriceRunner- och GoWish-flödet har bara sina hemliga adresser sedan
  // 2026-11-26 och står inte här: adresserna får aldrig stå i repot. Jobbet
  // bygger och sparar dem ändå.
] as const;

export type Flodesutfall = {
  path: string;
  /** HTTP-status, 0 när hämtningen föll eller tog för lång tid. */
  status: number;
  /** x-vercel-cache: HIT, STALE, MISS … eller "fel". */
  cache: string;
  /** Svarets ålder i sekunder enligt CDN:en. */
  alderS: number;
  ms: number;
  /** Sant när svaret börjar som XML. En packad fil utan märkning börjar med byten 1f 8b. */
  lasbart: boolean;
};

const XML_BORJAR = "<?xml";

/**
 * Hämtar varje adress en gång, en i taget.
 *
 * Sitemapen läses HELT: finns den inte i CDN:en byggs den i den hämtningen, och
 * avbryts den byggs inget. Ett gammalt svar kommer direkt och förnyas i
 * bakgrunden. Av ett flöde läses bara början. Slutar när `budgetMs` är
 * förbrukad; resten tas nästa körning.
 */
export async function hamtaFloden(
  bas: string,
  opts: { hamta?: typeof fetch; budgetMs?: number; perFlodeMs?: number; nu?: () => number } = {},
): Promise<{ utfall: Flodesutfall[]; hoppade: string[] }> {
  const hamta = opts.hamta ?? fetch;
  const nu = opts.nu ?? Date.now;
  const budgetMs = opts.budgetMs ?? 240_000;
  const perFlodeMs = opts.perFlodeMs ?? 150_000;
  const start = nu();
  const utfall: Flodesutfall[] = [];
  const hoppade: string[] = [];
  for (const path of ADRESSER_ATT_HAMTA) {
    const kvar = budgetMs - (nu() - start);
    if (kvar <= 5_000) {
      hoppade.push(path);
      continue;
    }
    const t0 = nu();
    try {
      const res = await hamta(`${bas}${path}`, {
        headers: { "user-agent": "fyndplats-flodesvarmning/1.0" },
        cache: "no-store",
        signal: AbortSignal.timeout(Math.min(perFlodeMs, kvar)),
      });
      // Läs utan att hålla hela svaret i minnet.
      const lasare = res.body?.getReader();
      const tecken = new TextDecoder();
      let borjan = "";
      if (lasare) {
        for (;;) {
          const { done, value } = await lasare.read();
          if (done) break;
          if (borjan.length < XML_BORJAR.length) borjan += tecken.decode(value, { stream: true });
          if (path.startsWith("/feed/") && borjan.length >= XML_BORJAR.length) {
            await lasare.cancel();
            break;
          }
        }
      }
      utfall.push({
        path,
        status: res.status,
        cache: res.headers.get("x-vercel-cache") || "",
        alderS: Number(res.headers.get("age")) || 0,
        ms: nu() - t0,
        lasbart: borjan.startsWith(XML_BORJAR),
      });
    } catch {
      utfall.push({ path, status: 0, cache: "fel", alderS: 0, ms: nu() - t0, lasbart: false });
    }
  }
  return { utfall, hoppade };
}

/** En rad för loggen: "/feed/google.xml 200 STALE 7586 s (0,4 s)". Inga adresser utöver de fem. */
export function flodesrad(u: Flodesutfall): string {
  const inteXml = u.status === 200 && !u.lasbart ? " INTE XML" : "";
  return `${u.path} ${u.status || "fel"}${inteXml} ${u.cache || "-"} ${u.alderS} s (${(u.ms / 1000).toFixed(1).replace(".", ",")} s)`;
}
