import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  FLODE_CACHE,
  arTomtFlode,
  flodessvar,
  flodessvarUrKopia,
  gzipFlode,
  huvudsvar,
  kopiansCacheControl,
  lasare,
  prisjaktRakning,
  strommatXml,
} from "./prisjakt-svar.ts";
import { ADRESSER_ATT_HAMTA } from "../flodesvarmning.ts";
import nextConfig from "../../next.config.ts";

/** Flödena med öppen adress. */
const OPPNA_FLODEN = ["google.xml", "products.xml", "pinterest.xml"];
/** Vad läsarna säger att de tar emot (loggen 2026-12-30), och några till. */
const LASARE = [undefined, "gzip", "gzip,deflate", "gzip, compress, deflate, br", "br, gzip, deflate", "identity", "gzip;q=0"];

/** Kör `f` med console.error och console.warn tystade, och ger tillbaka det som skrevs. */
function tyst<T>(f: () => T): { svar: T; fel: string[]; varningar: string[] } {
  const fel: string[] = [];
  const varningar: string[] = [];
  const [e, w] = [console.error, console.warn];
  console.error = (...a: unknown[]) => void fel.push(a.join(" "));
  console.warn = (...a: unknown[]) => void varningar.push(a.join(" "));
  try {
    return { svar: f(), fel, varningar };
  } finally {
    console.error = e;
    console.warn = w;
  }
}

async function lasAllt(strom: ReadableStream<Uint8Array>): Promise<{ text: string; bitar: number }> {
  const delar: Uint8Array[] = [];
  const r = strom.getReader();
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    delar.push(value);
  }
  return { text: Buffer.concat(delar).toString("utf8"), bitar: delar.length };
}

describe("strommatXml", () => {
  it("ger exakt samma byte som strängen, i flera bitar", async () => {
    const xml = `<?xml version="1.0"?><rss>${"<item>Sängbord å ä ö – 499 kr</item>\n".repeat(5000)}</rss>`;
    const { text, bitar } = await lasAllt(strommatXml(xml));
    assert.equal(text, xml);
    assert.ok(bitar > 1, "svaret ska komma i flera bitar");
  });

  it("en tom sträng ger en tom ström", async () => {
    assert.equal((await lasAllt(strommatXml(""))).text, "");
  });

  it("ett svar med strömmen har ingen Content-Length", () => {
    const res = new Response(strommatXml("<rss/>"));
    assert.equal(res.headers.get("content-length"), null);
  });
});

describe("flodessvar", () => {
  const xml = `<?xml version="1.0"?><rss>${"<item>Sängbord å ä ö – 499 kr</item>\n".repeat(5000)}</rss>`;
  const med = (acceptEncoding?: string) =>
    new Request("https://www.fyndplats.se/feed/google.xml", acceptEncoding === undefined ? {} : { headers: { "accept-encoding": acceptEncoding } });

  it("☠️ flödet packas aldrig här, vad läsaren än tar emot: Next tar bort märkningen och CDN:en packar en gång till", async () => {
    for (const ae of LASARE) {
      const res = flodessvar(xml, med(ae));
      assert.equal(res.headers.get("content-encoding"), null, String(ae));
      assert.equal(res.headers.get("content-length"), null, "strömmat: ett svar över 4,5 MB får inte skickas i ett stycke");
      const { text, bitar } = await lasAllt(res.body!);
      assert.equal(text, xml);
      assert.ok(bitar > 1);
    }
  });

  it("utan anrop samma XML: så läser rutterna varandra", async () => {
    const res = flodessvar(xml);
    assert.equal(res.headers.get("content-encoding"), null);
    assert.equal(await res.text(), xml);
  });

  it("svaret säger att det beror på Accept-Encoding, för CDN:en packar det efter läsaren", () => {
    assert.equal(flodessvar(xml, med("gzip")).headers.get("vary"), "Accept-Encoding");
    assert.equal(flodessvar(xml, med("identity")).headers.get("vary"), "Accept-Encoding");
    assert.equal(flodessvar(xml).headers.get("vary"), "Accept-Encoding");
  });

  it("XML med rätt teckenkodning och CDN-tiden", () => {
    for (const res of [flodessvar(xml, med("gzip")), flodessvar(xml)]) {
      assert.equal(res.headers.get("content-type"), "application/xml; charset=utf-8");
      assert.equal(res.headers.get("cache-control"), FLODE_CACHE);
    }
  });

  it("CDN:en håller svaret en timme och ger det gamla i högst två till: aldrig ett dygn", () => {
    assert.equal(FLODE_CACHE, "public, max-age=3600, s-maxage=3600, stale-while-revalidate=7200");
    const swr = Number(/stale-while-revalidate=(\d+)/.exec(FLODE_CACHE)?.[1]);
    assert.ok(swr <= 3 * 3600, "en läsare som hämtar en gång om dygnet ska aldrig få gårdagens fil");
  });

  it("egna rubriker och en egen CDN-tid går att skicka med, men inte skriva över typen", () => {
    const res = flodessvar(xml, med("gzip"), {
      cacheControl: "public, s-maxage=60",
      rubriker: { "X-Robots-Tag": "noindex", "Content-Type": "text/plain" },
    });
    assert.equal(res.headers.get("x-robots-tag"), "noindex");
    assert.equal(res.headers.get("cache-control"), "public, s-maxage=60");
    assert.equal(res.headers.get("content-type"), "application/xml; charset=utf-8");
  });

});

describe("ett tomt flöde skickas aldrig", () => {
  const tomt = `<?xml version="1.0"?><rss><channel><title>Fyndplats</title></channel></rss>`;
  const fullt = `<?xml version="1.0"?><rss><channel><item><g:id>a</g:id></item></channel></rss>`;
  const anrop = new Request("https://www.fyndplats.se/feed/google.xml", { headers: { "accept-encoding": "gzip" } });

  it("arTomtFlode: sant utan en enda vara", () => {
    assert.equal(arTomtFlode(tomt), true);
    assert.equal(arTomtFlode(""), true);
    assert.equal(arTomtFlode(fullt), false);
  });

  it("en läsare utifrån får 503 som inte sparas, och felet loggas med adressen", async () => {
    {
      const { svar, fel } = tyst(() => flodessvar(tomt, anrop));
      assert.equal(svar.status, 503);
      assert.equal(svar.headers.get("cache-control"), "no-store");
      assert.equal(svar.headers.get("retry-after"), "600");
      assert.equal(svar.headers.get("content-encoding"), null);
      assert.doesNotMatch(await svar.text(), /<rss/);
      assert.equal(fel.length, 1);
      assert.match(fel[0], /^\[flode\] \/feed\/google\.xml byggdes utan en enda vara/);
    }
  });

  it("rutterna som läser varandra utan anrop får XML:en som den är", async () => {
    const { svar, fel } = tyst(() => flodessvar(tomt));
    assert.equal(svar.status, 200);
    assert.equal(await svar.text(), tomt);
    assert.equal(fel.length, 0);
  });

  it("ett flöde med varor går igenom", () => {
    const { svar, fel } = tyst(() => flodessvar(fullt, anrop));
    assert.equal(svar.status, 200);
    assert.equal(fel.length, 0);
  });
});

describe("flödenas adresser", () => {
  type Regel = { source: string; destination: string };

  it("☠️ ingen omskrivning till en packad adress: /feed/gz finns inte längre", async () => {
    const regler = (await nextConfig.rewrites!()) as unknown as Record<string, Regel[]>;
    assert.ok(!Object.values(regler).flat().some((r) => /\/feed\//.test(r.source + r.destination)));
    assert.equal(existsSync(join(import.meta.dirname, "..", "..", "app", "feed", "gz")), false);
    // Sitemapens omdirigering sedan 2026-12-03 (app/api/sidkarta, lib/sitemap-xml.test.ts).
    assert.deepEqual(regler.afterFiles, [
      { source: "/_functions/track_webhook", destination: "/api/track17-webhook" },
      { source: "/sitemap.xml", destination: "/api/sidkarta" },
    ]);
  });

  it("☠️ ingen rutt i butiken packar sitt svar själv", () => {
    const rot = join(import.meta.dirname, "..", "..");
    const trafar: string[] = [];
    const ga = (mapp: string) => {
      for (const post of readdirSync(join(rot, mapp), { withFileTypes: true })) {
        const vag = `${mapp}/${post.name}`;
        if (post.isDirectory()) ga(vag);
        else if (/\.tsx?$/.test(post.name) && !/\.test\.tsx?$/.test(post.name) && /["']content-encoding["']\s*[:\],]/i.test(readFileSync(join(rot, vag), "utf8"))) trafar.push(vag);
      }
    };
    for (const mapp of ["app", "lib"]) ga(mapp);
    assert.deepEqual(trafar, [], "Next tar bort märkningen och skickar kroppen packad (lib/feed/prisjakt-svar.ts)");
  });

  it("jobbet provar varje öppet flöde", () => {
    assert.deepEqual(ADRESSER_ATT_HAMTA.filter((p) => p.startsWith("/feed/")), OPPNA_FLODEN.map((fil) => `/feed/${fil}`));
  });
});

describe("prisjaktRakning", () => {
  it("räknar varor, koder, nummer och nummer med varans märke", () => {
    const xml = [
      "<rss><channel>",
      "<item><g:id>a</g:id><g:brand>HOMCOM</g:brand><g:mpn>TEST-0001</g:mpn></item>",
      "<item><g:id>b</g:id><g:brand>Fyndplats</g:brand><g:mpn>TEST-0002</g:mpn><g:gtin>4006381333931</g:gtin></item>",
      "<item><g:id>c</g:id><g:brand>Fyndplats</g:brand></item>",
      "</channel></rss>",
    ].join("\n");
    const r = prisjaktRakning(xml);
    assert.deepEqual({ ...r, byte: 0 }, { varor: 3, gtin: 1, mpn: 2, mpnMedMarke: 1, byte: 0 });
    assert.equal(r.byte, Buffer.byteLength(xml));
  });
});

describe("svaren ur den sparade kopian", () => {
  const xml = `<?xml version="1.0"?><rss>${"<item>Sängbord å ä ö – 499 kr</item>\n".repeat(20000)}</rss>`;
  const gz = gzipFlode(xml);
  const nu = Date.parse("2026-11-15T10:00:00Z");
  const kopia = { gz, byggd: nu - 30 * 60_000, xmlByte: Buffer.byteLength(xml) };

  it("☠️ XML:en uppackad och strömmad, samma tecken som byggdes", async () => {
    const res = flodessvarUrKopia(kopia, { nu });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("content-encoding"), null);
    assert.equal(res.headers.get("content-length"), null, "strömmat: ett svar över 4,5 MB får inte skickas i ett stycke");
    assert.equal(res.headers.get("content-type"), "application/xml; charset=utf-8");
    assert.equal(res.headers.get("last-modified"), new Date(kopia.byggd).toUTCString());
    assert.equal(res.headers.get("vary"), "Accept-Encoding");
    const { text, bitar } = await lasAllt(res.body!);
    assert.equal(text, xml);
    assert.ok(bitar > 1);
  });

  it("egna rubriker läggs till sist: det hemliga Prisjakt-flödets X-Robots-Tag och stale-if-error", () => {
    const cc = `${kopiansCacheControl(1800)}, stale-if-error=86400`;
    const res = flodessvarUrKopia(kopia, { nu, rubriker: { "X-Robots-Tag": "noindex", "Cache-Control": cc } });
    assert.equal(res.headers.get("x-robots-tag"), "noindex");
    assert.equal(res.headers.get("cache-control"), cc);
    assert.equal(res.headers.get("content-type"), "application/xml; charset=utf-8");
  });

  it("CDN-tiden räknas från bygget: en timme räknat från då, minst en minut, och det gamla i högst två till", () => {
    assert.equal(kopiansCacheControl(0), "public, max-age=3600, s-maxage=3600, stale-while-revalidate=7200");
    assert.equal(kopiansCacheControl(1800), "public, max-age=1800, s-maxage=1800, stale-while-revalidate=7200");
    assert.equal(kopiansCacheControl(3590), "public, max-age=60, s-maxage=60, stale-while-revalidate=7200");
    assert.equal(kopiansCacheControl(7200), "public, max-age=60, s-maxage=60, stale-while-revalidate=7200");
    assert.equal(kopiansCacheControl(-50), "public, max-age=3600, s-maxage=3600, stale-while-revalidate=7200");
    assert.equal(flodessvarUrKopia(kopia, { nu }).headers.get("cache-control"), kopiansCacheControl(1800));
    assert.equal(FLODE_CACHE, kopiansCacheControl(0), "en ny kopia får samma tid som ett nytt bygge");
  });

});

describe("huvudsvar: HEAD bygger aldrig", () => {
  const huvud = { byggd: Date.parse("2026-11-15T09:00:00Z"), gzByte: 2_879_046, xmlByte: 19_600_000 };

  it("med kopia: tiden ur kopian, ingen kropp, ingen längd och ingen packning", () => {
    const res = huvudsvar({ kopia: huvud });
    assert.equal(res.status, 200);
    assert.equal(res.body, null);
    assert.equal(res.headers.get("content-encoding"), null);
    assert.equal(res.headers.get("content-length"), null);
    assert.equal(res.headers.get("last-modified"), "Sun, 15 Nov 2026 09:00:00 GMT");
    assert.equal(res.headers.get("content-type"), "application/xml; charset=utf-8");
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(res.headers.get("vary"), "Accept-Encoding");
  });

  it("utan kopia: ingen tid heller", () => {
    for (const res of [huvudsvar(), huvudsvar({ kopia: null })]) {
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("last-modified"), null);
      assert.equal(res.headers.get("content-type"), "application/xml; charset=utf-8");
    }
  });

  it("☠️ varje flödesrutt har en egen HEAD som aldrig bygger", () => {
    const rot = join(import.meta.dirname, "..", "..", "app", "feed");
    const rutter = [
      ...OPPNA_FLODEN.map((f) => join(f, "route.ts")),
      join("[fil]", "route.ts"),
    ];
    for (const fil of rutter) {
      const kalla = readFileSync(join(rot, fil), "utf8");
      const start = kalla.indexOf("export async function HEAD(");
      assert.ok(start >= 0, `${fil} saknar HEAD: då kör Next GET och bygger hela flödet`);
      const slut = kalla.indexOf("\n}\n", start);
      const kropp = kalla.slice(start, slut);
      assert.ok(slut > start);
      for (const forbjudet of ["GET(", "googleFeed(", "fetch", "tillPinterest", "lasKopia(", "flodessvar(", "Xml(", "hamtaPrisjaktArtiklar"]) {
        assert.ok(!kropp.includes(forbjudet), `${fil}: HEAD får inte röra ${forbjudet}`);
      }
      assert.match(kropp, /return huvudsvar\(/);
    }
    const hemlig = readFileSync(join(rot, "[fil]", "route.ts"), "utf8");
    const head = hemlig.slice(hemlig.indexOf("export async function HEAD("));
    assert.match(head, /^export async function HEAD\([^)]*\{ params \}[^)]*\) \{\n  const \{ fil \} = await params;\n  const adress = hemligAdress\(fil\);\n  if \(!adress\) return ingenFil\(\);/, "fel filnamn ger 404 också på HEAD");
    assert.match(head, /rubriker: \{ \.\.\.NOINDEX \}/, "HEAD bär X-Robots-Tag som GET");
  });

  it("huvudsvar tar egna rubriker men skriver aldrig över typen och CDN-tiden", () => {
    const res = huvudsvar({ rubriker: { "X-Robots-Tag": "noindex", "Content-Type": "text/html", "Cache-Control": "public, max-age=99" } });
    assert.equal(res.headers.get("x-robots-tag"), "noindex");
    assert.equal(res.headers.get("content-type"), "application/xml; charset=utf-8");
    assert.equal(res.headers.get("cache-control"), "no-store");
  });
});

describe("lasare: vem som hämtar, för loggen", () => {
  const med = (h: Record<string, string>) => new Request("https://www.fyndplats.se/feed/pinterest.xml", { headers: h });

  it("rubriken och robotens namn, inget mer", () => {
    assert.equal(lasare(med({ "accept-encoding": "gzip, deflate", "user-agent": "Pinterestbot/1.0 (+http://www.pinterest.com/bot.html)" })), "gzip, deflate; Pinterestbot/1.0");
    assert.equal(
      lasare(med({ "accept-encoding": "gzip,deflate,br", "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" })),
      "gzip,deflate,br; Googlebot/2.1",
    );
    assert.equal(lasare(med({ "user-agent": "fyndplats-flodesvarmning/1.0" })), "utan accept-encoding; fyndplats-flodesvarmning/1.0");
    assert.equal(lasare(med({ "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/142.0" })), "utan accept-encoding; Mozilla/5.0");
    assert.equal(lasare(undefined), "utan accept-encoding; okänd");
  });

  it("korta fält även när rubrikerna är långa", () => {
    const r = lasare(med({ "accept-encoding": "x".repeat(500), "user-agent": "y".repeat(500) }));
    assert.ok(r.length <= 82, r);
  });

  it("en jättelång User-Agent kostar ingen märkbar tid", () => {
    // Regexen på User-Agent tar kvadratisk tid mot längden: 32 kB tog 2,3 s
    // CPU per anrop innan den kapades (mätt 2026-11-15). Vem som helst kan
    // skicka en sådan till flödena, också på HEAD.
    const anrop = med({ "user-agent": "a".repeat(32_000) });
    const start = performance.now();
    const r = lasare(anrop);
    const ms = performance.now() - start;
    assert.equal(r, `utan accept-encoding; ${"a".repeat(40)}`);
    assert.ok(ms < 100, `${ms.toFixed(0)} ms`);
  });

  it("en lång men riktig robot känns fortfarande igen", () => {
    // Googlebot för mobil: 199 tecken, med namnet sist.
    const ua =
      "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) " +
      "Chrome/142.0.7444.59 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
    assert.equal(lasare(med({ "user-agent": ua })), "utan accept-encoding; Googlebot/2.1");
  });
});
