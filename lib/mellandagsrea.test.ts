import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { iRean, kortAntal, MINST_NEDSATTA, procentNed, reanLede, reaPagar as pagar, REJAL_SANKNING, rejaltForst, valjReavaror } from "./mellandagsrea.ts";
import { aktivtTema, SASONGSTEMAN } from "./sasongstema.ts";

const ROT = process.cwd();
const las = (f: string) => readFileSync(join(ROT, f), "utf8");
const ms = (iso: string) => Date.parse(iso);
const reaPagar = (nuMs: number, antal: number, prov: boolean) => pagar(aktivtTema(nuMs), antal, prov);

describe("reaPagar", () => {
  it("gäller från annandag jul 00:00 till nyårsdagen 00:00 svensk tid, som temat", () => {
    const tema = SASONGSTEMAN.find((t) => t.namn === "mellandagsrea")!;
    assert.equal(tema.fran, "2026-12-25T23:00:00Z");
    assert.equal(tema.till, "2026-12-31T23:00:00Z");
    assert.equal(reaPagar(ms(tema.fran) - 1, 300, false), false);
    assert.equal(reaPagar(ms(tema.fran), 300, false), true);
    assert.equal(reaPagar(ms(tema.till) - 1, 300, false), true);
    assert.equal(reaPagar(ms(tema.till), 300, false), false);
    assert.equal(reaPagar(ms("2027-12-27T12:00:00Z"), 300, false), false);
  });
  it("lovar ingen rea när för få varor är nedsatta", () => {
    const mitt = ms("2026-12-27T12:00:00Z");
    assert.equal(reaPagar(mitt, MINST_NEDSATTA, false), true);
    assert.equal(reaPagar(mitt, MINST_NEDSATTA - 1, false), false);
    assert.equal(reaPagar(mitt, 0, true), false);
  });
  it("syns alltid på en förhandsvisning, så att den går att titta på i förväg", () => {
    assert.equal(reaPagar(ms("2026-12-20T12:00:00Z"), 300, true), true);
  });
});

describe("procentNed", () => {
  it("räknar på 30-dagarspriset och avrundar nedåt", () => {
    assert.equal(procentNed(929, 1159), 19); // 19,8
    assert.equal(procentNed(900, 1000), 10);
    assert.equal(procentNed(2279, 2549), 10); // 10,6
  });
  it("är tom utan ett högre tidigare pris, och under en procent", () => {
    for (const [a, b] of [[1000, 1000], [1000, 900], [1000, undefined], [undefined, 900], [995, 1000], [0, 100], [Number.NaN, 100]] as const) assert.equal(procentNed(a, b), null, `${a} ${b}`);
  });
});

describe("valjReavaror", () => {
  const v = (slug: string, priceNum: number, originalPriceNum: number | undefined, avd: string, over = {}) => ({ slug, priceNum, originalPriceNum, avd, onSale: true, inStock: true, ...over });
  const varor = [v("a", 900, 1000, "hem"), v("b", 700, 1000, "hem"), v("c", 800, 1000, "djur"), v("d", 850, 1000, "bygg"), v("e", 600, 1000, "hem"), v("f", 860, 1000, "fritid"), v("slut", 100, 1000, "sport", { inStock: false }), v("vanlig", 900, undefined, "sport", { onSale: false })];
  const slug = (l: { slug: string }[]) => l.map((p) => p.slug);
  it("tar störst sänkning först, en per avdelning innan någon får två", () => {
    assert.deepEqual(slug(valjReavaror(varor, 3, (p) => p.avd)), ["e", "c", "d"]);
    assert.deepEqual(slug(valjReavaror(varor, 5, (p) => p.avd)), ["e", "c", "d", "b"]);
  });
  it("ställer de utvalda först, men bara när de är nedsatta och finns i lager", () => {
    assert.deepEqual(slug(valjReavaror(varor, 3, (p) => p.avd, ["d", "slut", "vanlig", "finns-inte"])), ["d", "e", "c"]);
  });
  // 17 § marknadsföringslagen: "rea" bara när priset är väsentligt lägre.
  it("☠️ kallar aldrig en liten sänkning, en slutsåld eller en vara utan sänkt pris för rea", () => {
    assert.equal(REJAL_SANKNING, 15);
    assert.deepEqual(slug(iRean(varor)), ["b", "c", "d", "e"]);
    assert.deepEqual(slug(valjReavaror(varor, 99, (p) => p.avd)).sort(), ["b", "c", "d", "e"]);
    assert.deepEqual(slug(valjReavaror(varor, 3, (p) => p.avd, ["a", "f"])), ["e", "c", "d"]);
  });
  it("ställer reans varor först på rea-sidan, störst sänkning först, och resten i sin vanliga ordning", () => {
    assert.deepEqual(slug(rejaltForst(varor)), ["e", "b", "c", "d", "a", "f", "slut", "vanlig"]);
  });
});

describe("reanLede", () => {
  it("säger hur många som är rejält sänkta, och att resten bara har lägre pris", () => {
    assert.equal(reanLede(32, 304), "32 varor är sänkta med minst 15\u00a0%, och 272 varor till har lägre pris.");
    assert.equal(reanLede(32, 32), "32 varor är sänkta med minst 15\u00a0%.");
  });
});

describe("kortAntal", () => {
  it("skriver antalet som det är, med tusental", () => {
    assert.equal(kortAntal(304), "304 varor");
    assert.equal(kortAntal(1204), "1\u00a0204 varor");
  });
});

describe("startsidan och rea-sidan", () => {
  const sida = las("app/page.tsx");
  const rea = las("app/rea/page.tsx");
  const css = las("app/sasongstema.css").replace(/\/\*[\s\S]*?\*\//g, "");
  it("☠️ reans delar syns bara under temat: utan det är de dolda i butikens egen stil", () => {
    assert.match(las("app/globals.css"), /:root:not\(\[data-tema="mellandagsrea"\]\) \.mr-bara\{display:none\}/);
    for (const kod of [sida, las("components/rea-skylt.tsx")]) assert.match(kod, /mr-bara/);
    assert.match(rea, /rean && <ReaSkylt/);
  });
  it("lovar inget slutdatum och inget \"upp till\": varornas priser styrs var för sig", () => {
    for (const kod of [sida, rea, las("lib/mellandagsrea.ts")]) assert.doesNotMatch(kod.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ""), /upp till \d|till och med \d|sista chansen/i);
  });
  it("☠️ båda sidorna räknar bara de rejält sänkta som rea", () => {
    assert.match(sida, /const antalRea = iRean\(/);
    assert.match(rea, /iRean\(/);
    // Bara sidans egna kort ställs om. Får webbläsaren hela listan räknar den ordningen själv.
    assert.match(rea, /listaForSidan\(list, "rea", \[\], rean \? rejaltForst : undefined\)/);
    assert.match(las("lib/list-pages.ts"), /if \(ordnad\.length <= FORSTA_KORT\) return .*;\s*if \(forst\) return listaForSidan\(forst\(ordnad\), nyckel, specDefs\);/);
  });
  it("det tidigare priset står alltid med Konsumentverkets uttryck", () => {
    assert.match(sida, /TidigarePris/);
  });
  it("skylten är en bild i sidan: den hittas direkt, och utan den står REA som text", () => {
    const skylt = las("components/rea-skylt.tsx");
    assert.match(skylt, /<img[^>]*\balt="REA"/);
    assert.match(skylt, /<img[^>]*\bfetchPriority="high"/);
    assert.doesNotMatch(las("app/sasongstema.css"), /mellandag-rea/);
  });
  it("bilderna finns, och är lätta nog för en telefon", () => {
    const skylt = las("components/rea-skylt.tsx");
    const filer = [...new Set([...(css + skylt).matchAll(/\/tema\/((?:mellandag-|sno)[\w-]*\.\w+)/g)].map((m) => m[1]))];
    assert.ok(filer.length >= 6, filer.join(" "));
    for (const f of filer) {
      assert.ok(existsSync(join(ROT, "public/tema", f)), f);
      assert.ok(statSync(join(ROT, "public/tema", f)).size < 90_000, f);
    }
  });
  it("snön står still för den som bett om mindre rörelse", () => {
    const lugn = css.slice(css.lastIndexOf("@media(prefers-reduced-motion:reduce)"));
    assert.match(lugn, /:root\[data-tema="mellandagsrea"\] \.mr-sno i\{animation:none\}/);
  });
});
