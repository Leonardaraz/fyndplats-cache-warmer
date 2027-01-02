// Run: node --test --experimental-strip-types lib/produktkortet.test.ts
//
// Produktkortet ser likadant ut överallt (Leonard 2026-11-18), och sedan
// 2026-12-30 är det ett vitt kort med mjuk skugga, namnet i två delar och
// "Fri frakt" under priset. Reglerna står i stil och markup, så proven läser
// källan.
//
// Samma fil vaktar de tre andra besluten från samma dag: sidans huvudrubrik i
// rubriktypsnittet på infosidorna, lådornas gemensamma tomma läge och ett ord
// för kundtjänsten.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");
const utanKommentarer = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const css = utanKommentarer(las("app", "globals.css"));
const kort = las("components", "productcard.tsx");
const namndel = las("components", "kort-namn.tsx");

describe("produktkortet är ett vitt kort med mjuk skugga (Leonard 2026-12-30)", () => {
  // Leonard valde kortet ur nio designer: vit sida, Apples skugga runt varje
  // vara, namnet i två delar och "Fri frakt" under priset. Fram till dess var
  // kortet en bricka utan botten, med en tunn ram runt fotot på datorn.
  it("skuggan är Apples: 8 % i vila och 16 % under pekaren", () => {
    assert.match(css, /--e-kort:2px 4px 12px rgba\(0,0,0,\.08\);/);
    assert.match(css, /--e-kort-upp:2px 4px 16px rgba\(0,0,0,\.16\);/);
    assert.match(css, /(^|\})\s*\.prod\{display:flex;flex-direction:column;padding:10px 10px 14px;border-radius:var\(--r-lg\);background:#fff;box-shadow:var\(--e-kort\)\}/m);
  });

  it("fotot står på vitt med luft runt om, utan ram och utan blandningsläge", () => {
    assert.match(css, /\.prod \.pimg\{aspect-ratio:1;position:relative;overflow:hidden;isolation:isolate;border-radius:var\(--r-sm\);background:#fff\}/);
    assert.doesNotMatch(css, /\.pimg img\{[^}]*mix-blend-mode/);
    // Skuggan håller ihop kortet. En ram runt fotot blir en ruta i rutan.
    assert.deepEqual(css.match(/[^{}]*\.pimg\{[^}]*border:[^}]*\}/g) ?? [], []);
  });

  it("knappen är borta ur kortet och ur stilen", () => {
    assert.doesNotMatch(kort.replace(/\{\/\*[\s\S]*?\*\/\}/g, ""), /pbtn|Visa produkt|Bevaka/);
    assert.doesNotMatch(css, /\.pbtn/);
    for (const fil of [las("app", "startsida.css"), las("app", "butik", "butik.css")]) assert.doesNotMatch(utanKommentarer(fil), /\.pbtn/);
  });

  it("priset och frakten står sist i kortet och linjerar mellan grannkort", () => {
    assert.match(css, /\.prod \.pbody\{flex:1;display:flex;flex-direction:column;padding:10px 0 0\}/);
    assert.match(css, /\.prod \.prow\{display:flex;flex-direction:column;align-items:stretch;margin-top:auto;padding-top:8px\}/);
    assert.match(css, /\.prod \.pprice\{font-size:var\(--text-lg\);font-weight:800;color:var\(--brand\);/);
    // Priset är lika stort på mobilen som på datorn (16 px till 2026-12-30).
    assert.doesNotMatch(css, /@media\([^)]*\)\{\.prod \.pprice\{font-size/);
  });

  it("brickans regler står på ett ställe: startsidan och /butik skriver inte över kortet", () => {
    for (const fil of [las("app", "startsida.css"), las("app", "butik", "butik.css")]) {
      assert.doesNotMatch(utanKommentarer(fil), /\.prod\b/);
    }
    assert.doesNotMatch(css, /\.alla-prod \.prod\b/);
  });

  it("under pekaren blir skuggan djupare, och kortet står still", () => {
    const hover = css.slice(css.indexOf("@media (hover:hover){\n  .prod:not(.auction-card):hover"));
    const block = hover.slice(0, hover.indexOf("\n}\n") + 3);
    assert.match(block, /\.prod:not\(\.auction-card\):hover\{box-shadow:var\(--e-kort-upp\)\}/);
    assert.match(block, /\.prod:not\(\.auction-card\):hover \.pname\{color:var\(--brand\)\}/);
    assert.match(block, /\.prod:not\(\.auction-card\) \.pimg::after\{content:"→";[^}]*opacity:0;[^}]*pointer-events:none\}/);
    assert.match(block, /\.prod:not\(\.auction-card\):hover \.pimg::after,\.prod:not\(\.auction-card\):focus-visible \.pimg::after\{opacity:1;transform:none\}/);
    // Pilen är bara för ögat: skärmläsaren sa "högerpil" mitt i varans namn. Den
    // första raden är reserven för webbläsare som inte kan alternativ text.
    assert.match(block, /\.pimg::after\{content:"→";content:"→" \/ "";/);
    // Ingen transform på kortet eller plattan: på kortet bröt den svepet mellan
    // bilderna på iPhone, och ett foto som lyfter inne i ett kort lossnar från det.
    assert.doesNotMatch(css, /\.prod:hover\{transform/);
    assert.doesNotMatch(css.replace(/\.prod\.auction-card:hover\{[^}]*\}/g, ""), /\.prod[^{,]*:hover( \.pimg)?\{transform/);
  });

  it("tangentbordet ser var det står", () => {
    assert.match(css, /\.prod:focus-visible\{outline:2px solid var\(--brand\);outline-offset:3px\}/);
  });

  it("rörelsen stängs av för den som bett om det", () => {
    // Samma väljare som reglerna de stänger av. Förut stod .prod .pimg::after här,
    // som är svagare än .prod:not(.auction-card) .pimg::after: pilen rörde sig ändå.
    assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\.prod:not\(\.auction-card\),\.prod:not\(\.auction-card\) \.pimg::after\{transition:none\}\}/);
  });

  it("mobilens rutnät håller sig inom containern, så korten linjerar med rubriken", () => {
    // minmax(0,1fr) sedan 2026-11-29: ett kort som inte går att bryta får inte göra sin kolumn bredare.
    assert.match(css, /@media\(max-width:540px\)\{\s*\.prodgrid\.listgrid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:14px 12px\}\s*\}/);
    assert.doesNotMatch(css, /\.prodgrid\.listgrid\{[^}]*margin-inline/);
  });

  it("på datorn är texten en halv grad större och står längre in", () => {
    const start = "@media(min-width:901px){\n  .prod:not(.auction-card){";
    assert.equal(css.split(start).length - 1, 1);
    const block = css.slice(css.indexOf(start)).slice(0, css.slice(css.indexOf(start)).indexOf("\n}") + 2);
    assert.match(block, /\.prod:not\(\.auction-card\)\{padding-bottom:18px\}/);
    assert.match(block, /\.prod:not\(\.auction-card\) \.pbody\{padding:12px 4px 0\}/);
    assert.match(block, /\.prod:not\(\.auction-card\) \.pname\{font-size:15px\}/);
    assert.match(block, /\.prod \.pname-detalj\{font-size:13px\}/);
    // Luften runt fotot är densamma i varje bredd: bildens bredd räknas ur den
    // (lib/bild-sizes.ts), så den får inte ändras i sidled här.
    assert.doesNotMatch(block, /padding(-left|-right|-inline)?:[^;}]*;?[^}]*\}\s*\.prod:not\(\.auction-card\) \.pimg/);
    // Efter grunden, så att den vinner, och före auktionens kort.
    assert.ok(css.indexOf(start) > css.indexOf(".prod .pname-detalj{"));
    assert.ok(css.indexOf(start) < css.indexOf(".prod.auction-card{"));
  });
});

describe("namnet i två delar: vad varan är, och detaljerna i grått under", () => {
  it("kortet skriver delarna i ordning, med skiljetecknet dolt mellan dem", () => {
    assert.match(kort, /<KortNamn namn=\{p\.name\} \/>/);
    assert.match(namndel, /import \{ delaNamn \} from "\.\.\/lib\/kort-namn";/);
    assert.match(namndel, /import \{ NamnText \} from "\.\/namn-text";/);
    assert.match(namndel, /const \{ rubrik, skilje, detalj \} = delaNamn\(namn\);/);
    // ☠️ Hjärtat läser .pname, och länkens text är det Google läser: delarna och
    // skiljetecknet ska ligga i .pname, i den ordningen och utan något emellan.
    assert.match(namndel, /<div className="pname">\s*<span className="pname-rubrik"><NamnText text=\{rubrik\} \/><\/span>\s*\{detalj && \(\s*<>\s*<span className="sr-only">\{skilje\}<\/span>\s*<span className="pname-detalj"><NamnText text=\{detalj\} \/><\/span>\s*<\/>\s*\)\}\s*<\/div>/);
  });

  it('"2-i-1" och "4-pack" bryts inte mitt i', () => {
    assert.match(las("components", "namn-text.tsx"), /export const NamnText = \(\{ text \}: \{ text: string \}\) =>\s*radDelar\(gangertecken\(text\)\)\.map\(\(del, i\) => \(del\.sort \? <span className=\{del\.sort\} key=\{i\}>\{del\.text\}<\/span> : del\.text\)\);/);
    assert.match(css, /(^|\n)\.ihop\{white-space:nowrap\}/);
  });

  // Mätt 2026-12-31 på alla 15 354 namn: inget kapas på en telefon från 360 px
  // eller på datorn. Med en rad mindre i varje del kapades 9 namn på en iPhone
  // och 75 på 360 px, och med hela namnet i en vikt och fyra rader 9,3 %.
  it("första delen får fem rader och detaljerna fyra, så att inget namn kapas", () => {
    assert.match(css, /\.prod \.pname\{font-size:var\(--text-sm\);font-weight:600;line-height:1\.35;overflow-wrap:break-word;transition:color \.2s\}/);
    // text-wrap:balance: inget ensamt "cm" på sista raden, och aldrig en rad till.
    assert.match(css, /\.prod \.pname-rubrik,\.prod \.pname-detalj\{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;text-wrap:balance\}/);
    assert.match(css, /\.prod \.pname-rubrik\{-webkit-line-clamp:5\}/);
    // Det långa ordet är en egen ruta: det avstavas bara när det är bredare än
    // kortet. Safari på iOS 14–16 kan bara -webkit-hyphens.
    assert.match(css, /\.prod \.avstava\{display:inline-block;max-width:100%;-webkit-hyphens:auto;hyphens:auto\}/);
    assert.match(css, /\.prod \.pname-detalj\{-webkit-line-clamp:4;margin-top:3px;font-size:12\.5px;font-weight:400;line-height:1\.3;color:var\(--soft\)\}/);
    // Samma kort överallt: listorna har ingen egen gräns längre.
    assert.doesNotMatch(css, /\.shoplista \.prod \.pname/);
    assert.match(las("components", "shopbrowser.tsx"), /className=\{`prodgrid listgrid shoplista\$\{vantar \? " is-vantar" : ""\}`\}/);
  });
});

// Mätt 2026-12-31 på 320 px (en gammal iPhone SE): "30-dagarspris 1 139 kr" gick
// 4–7 px in i kortets luft. Raden får bryta före beloppet, aldrig mitt i det.
describe("det tidigare priset ryms i kortet på varje telefon", () => {
  it("raden får bryta, beloppet hålls ihop", () => {
    assert.match(css, /\.prod \.pprice-old\{order:-1;white-space:normal\}/);
    assert.match(css, /\.prod \.pprice-old s\{white-space:nowrap\}/);
    assert.ok(css.indexOf(".prod .pprice-old{") > css.indexOf(".pprice-old{font-size:"));
  });
});

describe("Fri frakt under priset", () => {
  it("raden följer kassans regel och kortets lägsta pris", () => {
    assert.match(kort, /import \{ fraktKort \} from "\.\.\/lib\/shipping";/);
    assert.match(kort, /const frakt = fraktKort\(p\.hasRange \? p\.priceFromNum : p\.priceNum\);/);
    // En slutsåld vara går inte att köpa: där säger raden inget.
    assert.match(kort, /\{p\.inStock && <span className=\{frakt\.fri \? "pfrakt fri" : "pfrakt"\}>\{frakt\.text\}<\/span>\}/);
    // Sist i kortet, efter priset.
    assert.ok(kort.indexOf('"pfrakt fri"') > kort.indexOf('className="pprice-old"'));
  });

  it("fri frakt är grön med en bock, gränsen är grå utan", () => {
    assert.match(css, /\.prod \.pfrakt\{display:flex;align-items:center;gap:5px;margin-top:5px;font-size:var\(--text-xs\);line-height:1\.3;color:var\(--soft\)\}/);
    // Samma gröna som "I lager" i produktsidans leveransruta.
    assert.match(css, /\.prod \.pfrakt\.fri\{font-weight:600;color:var\(--gron\)\}/);
    assert.match(css, /\.delivery-callout-stock\{color:var\(--gron\);/);
    assert.match(css, /\.prod \.pfrakt\.fri::before\{content:"";[^}]*-webkit-mask:url\("data:image\/svg\+xml,[^"]+"\)[^}]*mask:url\("data:image\/svg\+xml,[^"]+"\)[^}]*background:currentColor/);
  });
});

describe("märkena och hjärtat i fotots hörn", () => {
  const tal = (re: RegExp) => Number(css.match(re)?.[1]);
  const kant = tal(/\.prod:not\(\.auction-card\) \.wl-heart\{top:4px;right:(\d+)px\}/);

  it("hjärtats tryckyta på 44 px ryms i fotot, som skär av det som sticker ut", () => {
    const hjarta = tal(/\.wl-heart\{[^}]*width:(\d+)px/);
    const utanfor = tal(/\.wl-heart::after\{content:"";position:absolute;inset:-(\d+)px\}/);
    assert.equal(hjarta + 2 * utanfor, 44);
    assert.ok(kant >= utanfor, `${kant} px från kanten, tryckytan går ${utanfor} px utanför hjärtat`);
  });

  // ☠️ Fotot är 20 px smalare än kortet. Med märket 10 px in gick "Endast 3 kvar"
  // in under hjärtat på varje telefon. Märket är 98 px brett (mätt 2026-12-30,
  // 12 px fet text och 8 px luft på var sida).
  it("Endast X kvar når inte hjärtat på någon telefon", () => {
    assert.match(css, /\.prod:not\(\.auction-card\) :is\(\.sale-badge,\.low-stock-badge,\.oos-badge\)\{top:4px;left:4px\}/);
    assert.match(css, /\.prod :is\(\.low-stock-badge,\.oos-badge\)\{padding:5px 8px\}/);
    const foto = (vw: number) => (vw - 32 - 12) / 2 - 20;
    for (const vw of [375, 384, 390, 393, 402, 412, 430, 440]) assert.ok(4 + 98 < foto(vw) - kant - 36, `${vw} px`);
    // På de minsta står bara antalet: "3 kvar".
    assert.ok(4 + 98 >= foto(360) - kant - 36);
    assert.match(css, /@media\(max-width:374px\)\{\.prod \.kvar-endast\{display:none\}\}/);
    assert.match(kort, /<span className="low-stock-badge"><span className="kvar-endast">Endast <\/span>\{p\.stockQuantity\} kvar<\/span>/);
  });

  // Till 2026-12-30 låg märkena på samma plats, och "Endast 3 kvar" täckte "Rea".
  it("Rea och Endast X kvar står under varandra", () => {
    // Lika stark som regeln ovanför och efter den, så att den vinner.
    assert.match(css, /\.prod:not\(\.auction-card\) \.sale-badge\+\.low-stock-badge\{top:34px\}/);
    assert.ok(css.indexOf(".sale-badge+.low-stock-badge{") > css.indexOf(":is(.sale-badge,.low-stock-badge,.oos-badge){"));
  });
});

describe("Fyndauktionens kort är kvar som kort med ram", () => {
  it("har grundens gamla värden under en egen väljare", () => {
    // padding:0 och namnets två rader står här sedan grunden fick luft och två delar.
    assert.match(css, /\.prod\.auction-card\{padding:0;border:1px solid var\(--line\);border-radius:var\(--r-lg\);overflow:hidden;background:#fff;transition:transform \.25s,box-shadow \.25s;box-shadow:var\(--e1\)\}/);
    assert.match(css, /\.prod\.auction-card \.pname\{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden\}/);
    assert.match(css, /@media \(hover:hover\)\{\.prod\.auction-card:hover\{transform:translateY\(-5px\);box-shadow:var\(--e3\)\}\}/);
    assert.match(css, /\.prod\.auction-card \.pimg\{border-radius:0;background:var\(--surface-2\);isolation:auto\}/);
    assert.match(css, /\.prod\.auction-card \.pbody\{padding:16px\}/);
    assert.match(las("components", "auction-card.tsx"), /className=\{`prod auction-card a-card\$\{a\.img2 \? "" : " noswap"\}`\}/);
  });
});

// Bloggens lista byggde sina artikelkort på produktkortets klass (.prod). När
// brickan blev grunden följde de med, och två saker blev sämre: rubriken
// kapades vid två rader och fotot tonades av blandningsläget. Sedan 2026-12-26
// har de ett eget kort (components/blogg-kort.tsx, app/blogg/blogg.css).
describe("bloggens kort är inget produktkort", () => {
  it("listan och Läs vidare använder .bk, inte .prod", () => {
    for (const f of [["app", "blogg", "page.tsx"], ["app", "blogg", "[slug]", "page.tsx"], ["components", "blogg-lista.tsx"], ["components", "blogg-kort.tsx"]]) {
      assert.doesNotMatch(las(...f), /className="[^"]*\bprod(grid)?\b/, f.join("/"));
    }
    assert.match(las("components", "blogg-kort.tsx"), /className=\{klass\}/);
  });

  it("rubriken kapas aldrig", () => {
    const blogg = las("app", "blogg", "blogg.css");
    assert.doesNotMatch(blogg.match(/\.blogg2 \.bk-titel\{[^}]*\}/)![0], /line-clamp|overflow:hidden/);
  });
});

describe("sidans huvudrubrik är serif på infosidorna och i köpguiderna", () => {
  it(".om-hero och .pagehero bär rubriktypsnittet i 600", () => {
    assert.match(css, /\.om-hero h1\{font-family:var\(--font-display\),Georgia,serif;font-size:clamp\(34px,4\.9vw,56px\);font-weight:600;/);
    assert.match(css, /\.pagehero h1\{font-family:var\(--font-display\),Georgia,serif;font-size:clamp\(30px,4\.3vw,46px\);font-weight:600;/);
  });

  // Löptextens h2 var i brödtextens typsnitt till 2027-01-01. På samma sida stod då "Det
  // viktigaste i korthet" i ett typsnitt och "1. Säljare" i ett annat.
  it("sektionsrubrikerna och löptextens h2 har samma typsnitt, h3 är i brödtextens", () => {
    assert.match(css, /\.om-sektion h2\{font-family:var\(--font-display\),Georgia,serif;[^}]*font-weight:600;/);
    assert.match(css, /\.om-slut h2\{font-family:var\(--font-display\),Georgia,serif;[^}]*font-weight:600;/);
    assert.match(css, /\.prose h2\{font-family:var\(--font-display\),Georgia,serif;[^}]*font-weight:600;/);
    assert.match(css, /\.kat-intro h2,\.kat-faq h2\{font-family:var\(--font-display\),Georgia,serif;[^}]*font-weight:600;/);
    assert.doesNotMatch(css, /\.prose h3\{[^}]*font-family/);
  });
});

describe("lådornas tomma läge är ett och samma", () => {
  it("varukorgen och favoritlådan bygger på .lada-tom", () => {
    const korg = las("components", "cart.tsx");
    const fav = las("components", "favoriter-lada.tsx");
    for (const kalla of [korg, fav]) {
      assert.match(kalla, /<div className="lada-tom">/);
      assert.match(kalla, /<span className="lada-tom-ikon" aria-hidden="true">/);
      assert.match(kalla, /<strong className="lada-tom-rubrik">/);
      assert.match(kalla, /className="lada-tom-knapp" href="\/butik" onClick=\{[^}]*\}?\}?>Upptäck sortimentet <span aria-hidden="true">→<\/span><\/a>/);
      assert.doesNotMatch(kalla, /cart-empty|fav-tom/);
    }
    assert.doesNotMatch(css, /\.cart-empty|\.fav-tom/);
    assert.match(css, /\.lada-tom-knapp\{[^}]*min-height:46px;[^}]*border-radius:var\(--r-pill\);background:var\(--brand\);color:#fff;/);
  });
});

describe("ett ord för kundtjänsten", () => {
  it("sidorna säger Kundtjänst, som sidan, menyn och sidtiteln heter", () => {
    for (const sida of ["vanliga-fragor", "sparning", "omoss", "returer", "kontaktaoss", "omdomen", "kundtjanst"]) {
      const kalla = las("app", sida, "page.tsx").replace(/kundservice-ikoner/g, "");
      assert.doesNotMatch(kalla, /[Kk]undservice/, `${sida} säger kundservice`);
    }
  });

  it("sidfotens spalt heter Hjälp och bär länken Kundtjänst", () => {
    const sidfot = las("components", "site.tsx");
    // Sedan 2026-12-06 heter spalten "Mer hjälp" på mobilen, där de fyra
    // vanligaste länkarna står som stora knappar under rubriken Hjälp.
    assert.match(sidfot, /<div className="fcol fcol-hjalp">\s*<div className="fhead"><span className="fhead-dator">Hjälp<\/span><span className="fhead-mobil">Mer hjälp<\/span><\/div>/);
    assert.match(sidfot, /<nav className="fhjalp" aria-label="Hjälp">\s*<div className="fhead">Hjälp<\/div>/);
    assert.match(sidfot, /<a href="\/kundtjanst">Kundtjänst<\/a>/);
    assert.doesNotMatch(sidfot, /Kundservice<\/div>/);
  });
});
