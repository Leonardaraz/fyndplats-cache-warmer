// Varje lista med kategorier har kategoriernas bilder (Leonard 2026-12-31: "Vrf har du
// inte gett bilder på kategori överallt").
//
// Grinden läser koden, inte sidan: den hittar varje länk till /kategori/ och kräver en
// bild i den. En länk som ska stå utan bild står i UNDANTAG med sitt skäl.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const ROT = join(import.meta.dirname, "..");
const las = (...p: string[]) => readFileSync(join(ROT, ...p), "utf8");

const BILD = /<(?:KategoriBild|MenyBild|CatImg|CategoryImage|Image|img)\b/;

/** Fil → vad i öppningstaggen eller innehållet som pekar ut länken, och varför den saknar bild. */
const UNDANTAG: Record<string, [RegExp, string][]> = {
  "app/blogg/[slug]/page.tsx": [[/Se alla varor/, "en knapp, ingen lista"]],
  "app/butik/page.tsx": [[/^\s*\{g\.main\.name\}\s*$/, "radens rubrik; avdelningens kort med foto står överst på sidan"]],
  "app/produkt/[slug]/page.tsx": [[/primaryCol\.name|moderCol\.name|subCol\.name/, "brödsmulan"]],
  "app/kategori/[slug]/page.tsx": [[/^\s*\{c\.name\}\s*$/, "brödsmulan"]],
  "components/meganav.tsx": [[/shortLabel\(m\.name\)/, "datorns menyrad i sidhuvudet: elva ord på en rad; panelen under har bilderna"]],
  "components/product-browse.tsx": [[/raknasMed|pbrowse-pil/, "räknaren och utgången i bläddraren, inga listor"]],
};

function filer(kat: string): string[] {
  return readdirSync(join(ROT, kat), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? filer(join(kat, d.name)) : d.name.endsWith(".tsx") ? [join(kat, d.name)] : [],
  );
}

/** Varje länk (<a>, <Link>, <PrefetchLink>) som går till en kategori: öppningstagg och innehåll. */
function kategorilankar(kod: string): { tagg: string; inne: string }[] {
  const ut: { tagg: string; inne: string }[] = [];
  const start = /<(a|Link|PrefetchLink)\b/g;
  for (let m = start.exec(kod); m; m = start.exec(kod)) {
    // Taggens slut: första ">" utanför {…} och "…".
    let i = m.index + m[0].length;
    let djup = 0;
    let citat = "";
    for (; i < kod.length; i++) {
      const t = kod[i];
      if (citat) { if (t === citat) citat = ""; continue; }
      if (djup === 0 && t === '"') { citat = '"'; continue; }
      if (t === "{") djup++;
      else if (t === "}") djup--;
      else if (t === ">" && djup === 0) break;
    }
    const tagg = kod.slice(m.index, i + 1);
    if (!/\/kategori\/\$\{|\/kategori\/"/.test(tagg) || tagg.endsWith("/>")) continue;
    const slut = kod.indexOf(`</${m[1]}>`, i);
    ut.push({ tagg, inne: kod.slice(i + 1, slut) });
  }
  return ut;
}

describe("kategoriernas bilder", () => {
  it("varje länk till en kategori har en bild, eller står i UNDANTAG", () => {
    const utan: string[] = [];
    let med = 0;
    for (const fil of [...filer("app"), ...filer("components")]) {
      if (fil.startsWith(join("app", "admin"))) continue;
      // Den danska butiken har sin egen grind: lib/dk/kategoribillede.test.ts.
      if (/[\\/](?:\(dk\)|dk)[\\/]|\.dk\.tsx$/.test(fil)) continue;
      for (const { tagg, inne } of kategorilankar(las(fil))) {
        if (BILD.test(inne)) { med++; continue; }
        if ((UNDANTAG[fil] ?? []).some(([r]) => r.test(inne) || r.test(tagg))) continue;
        utan.push(`${fil}: ${inne.replace(/\s+/g, " ").trim().slice(0, 90)}`);
      }
    }
    assert.deepEqual(utan, []);
    // Slutar grinden hitta länkarna (en ny länkkomponent, en ny form på adressen) ska det synas här.
    assert.ok(med >= 12, `bara ${med} länkar med bild hittade`);
  });

  it("avdelningarna under kategorisidan och produktsidan har bild", () => {
    const rad = las("components", "programmatic.tsx");
    assert.match(rad, /const bilder = links\.every\(\(l\) => kategoriSlug\(l\.href\)\)/);
    assert.match(rad, /\{bilder && <KategoriBild slug=\{kategoriSlug\(l\.href\)!\} klass="chip-bild" \/>\}/);
  });

  // En rad där några länkar är köpguider och prissidor får ingen bild alls: hellre
  // en jämn rad text än en rad med luckor.
  it("en blandad länkrad är jämn", async () => {
    const { kategoriSlug } = await import("./kategori-slug.ts");
    assert.equal(kategoriSlug("/kategori/mobler"), "mobler");
    assert.equal(kategoriSlug("/kategori/skor/vinter"), null);
    assert.equal(kategoriSlug("/under-500-kr/mobler"), null);
    assert.equal(kategoriSlug("/kopguider/hundbaddar"), null);
  });

  it("ingen egen hämtning, och ingen tom ram när kategorin saknar bild", () => {
    const bild = las("components", "kategori-bild.tsx");
    assert.doesNotMatch(bild.replace(/^\/\/.*$/gm, ""), /hamtaMenyBilder|forvarmMenyBilder|useEffect|fetch\(/);
    assert.match(bild, /if \(!src && \(svar \|\| reserv\)\) return <>\{reserv\}<\/>;/);
    // Den som startar hämtningen: sidhuvudets båda menyer, på varje sida, och senast
    // 1,2 s efter att sidan laddat klart. Med 5 s såg den som rullade direkt tomma rutor.
    assert.match(las("components", "use-meny-bilder.tsx"), /requestIdleCallback\(\(\) => void hamtaMenyBilder\(\), \{ timeout: 1200 \}\)/);
    for (const fil of ["meganav.tsx", "mobilenav.tsx"]) assert.match(las("components", fil), /forvarmMenyBilder\(\)/, fil);
  });
});
