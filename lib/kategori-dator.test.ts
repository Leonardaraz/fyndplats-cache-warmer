// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Kategorisidan på dator (1000 px och bredare): filtren i en kolumn till
// vänster, varorna bredvid, och ett lägre mörkt fält. Mätt på www 2026-12-24:
// första varan började 1 100–1 400 px ner på en skärm som är 900 px hög.
//
// ☠️ Kortens bild är skarp bara när filen är exakt så bred som rutan
// (lib/bild-sizes.ts). Varorna får därför tre av de fyra gamla kolumnerna, och
// proven räknar ut att kortet blir lika brett som förut i varje fönster.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROT = join(import.meta.dirname, "..");
const las = (...delar: string[]) => readFileSync(join(ROT, ...delar), "utf8");
const css = las("app", "globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
const shop = las("components", "shopbrowser.tsx");
const sida = las("app", "kategori", "[slug]", "page.tsx");

const START = "@media(min-width:1000px){\n  .kat-hero:not(.prog-hero){";
const block = () => {
  const i = css.indexOf(START);
  assert.notEqual(i, -1, "hittar inte kategorisidans regler för dator");
  return css.slice(i, css.indexOf("\n}\n", i));
};
const tal = (text: string, re: RegExp, vad: string) => {
  const m = text.match(re);
  assert.ok(m, `hittar inte ${vad}`);
  return Number(m[1]);
};

test("varorna får tre av de fyra gamla kolumnerna, och kortet är lika brett som förut", () => {
  const b = block();
  const glapp = tal(css, /\n\.prodgrid\{display:grid;grid-template-columns:repeat\(4,1fr\);gap:\d+px (\d+)px\}/, "rutnätets mellanrum");
  const minus = tal(b, /\.kat-lista>\.container\{[^}]*;grid-template-columns:minmax\(0,1fr\) calc\(75% - (\d+)px\)/, "varornas kolumn");
  assert.match(b, /\.kat-lista \.prodgrid\.listgrid\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}/);
  // Sidans bredd minus marginalen: 948 px i ett fönster på 1 000, 1 128 från 1 180.
  for (const bredd of [948, 1000, 1076, 1128]) {
    const fore = (bredd - 3 * glapp) / 4;
    const efter = (bredd * 0.75 - minus - 2 * glapp) / 3;
    assert.ok(Math.abs(fore - efter) < 0.01, `${bredd} px: kortet var ${fore} px och blir ${efter}`);
  }
});

test("reglerna gäller bara dator, så mobil och surfplatta är orörda", () => {
  const utan = css.replace(block(), "");
  assert.doesNotMatch(utan, /\.kat-lista \.shopbar\{display:contents\}/);
  assert.doesNotMatch(utan, /\.kat-lista>\.container\{[^}]*display:grid/);
  assert.match(block(), /\.kat-lista>\.container\{[^}]*display:grid/);
  assert.match(block(), /\.kat-lista \.shopbar\{display:contents\}/);
});

test("filtren står kvar när man rullar, och kolumnen rullar för sig när den är högre än fönstret", () => {
  const p = block().match(/\.kat-lista \.shopbar-panel\{([^}]*)\}/)?.[1] ?? "";
  assert.match(p, /position:sticky;top:(\d+)px;max-height:calc\(100vh - 134px\);overflow:hidden auto/);
  // 118 px under fönstrets kant (sidhuvudet är 102 px) och 16 px luft nedtill.
  assert.equal(tal(p, /position:sticky;top:(\d+)px/, "kolumnens plats") + 16, 134);
  // Rullisten står i mellanrummet, så reglagen är lika breda med och utan den.
  assert.match(p, /margin:0 -28px 0 -8px;padding:0 0 28px 8px/);
  assert.match(block(), /\.kat-lista \.shopbar-panel>\*\{width:var\(--filterkol\)\}/);
});

test("filterkolumnen är lika bred som kategoriväljaren över den", () => {
  const b = block();
  const m = b.match(/--filterkol:calc\(\(min\(100vw,1180px\) - 52px\)\*\.25 - (\d+)px\)/);
  assert.ok(m, "hittar inte kolumnens bredd");
  const glapp = tal(b, /column-gap:(\d+)px/, "kolumnernas mellanrum");
  const minus = tal(b, /calc\(75% - (\d+)px\)/, "varornas kolumn");
  for (const fonster of [1000, 1100, 1180, 1440]) {
    const sidan = Math.min(fonster, 1180) - 52;
    assert.equal(sidan * 0.25 - Number(m[1]), sidan - (sidan * 0.75 - minus) - glapp, `${fonster} px`);
  }
});

test("ett nytt filter börjar om vid listans början när man har rullat förbi den", () => {
  // Kolumnen är alltid nära, så man kan välja långt ner i listan. Utan det här stod man kvar mitt i den nya.
  assert.match(shop, /if \(!panel \|\| getComputedStyle\(panel\)\.position !== "sticky"\) return;/);
  assert.match(shop, /if \(topp < huvud\) rullaDirekt\(scrollY \+ topp - huvud - 16\);/);
  // Bara filtren och sorteringen, aldrig när servern skickar samma lista igen (produktNyckel).
  assert.match(shop, /\}, \[sort, urlPrice, colorStr, onlyInStock, onlyOnSale, specValtStr, valStr\]\);/);
});

test("underkategorierna: sju och knappen på dator, tio på surfplattan, alla i mobilens rad", () => {
  assert.match(shop, /const SUB_SYNLIGA = 10;/);
  assert.match(shop, /const SUB_DATOR = 7;/);
  assert.match(block(), /\.kat-lista \.subnav:not\(\.alla\) \.subchip-mer-dator\{display:none\}/);
  // Knappen finns bara när den gömmer minst två: "Visa alla 8" för en enda till är ingen hjälp.
  assert.match(shop, /subs\.length > SUB_DATOR \+ 1/);
  assert.match(css, /\n\.subchip-fler-dator\{display:none\}/);
  assert.match(block(), /\.kat-lista \.subchip-fler-dator\{display:inline-flex\}/);
});

test("det mörka fältet är lägre och hämtar en mindre bild", () => {
  assert.match(block(), /\.kat-hero:not\(\.prog-hero\)\{padding:14px 0 26px/);
  const kolumn = tal(block(), /\.kat-hero-grid\{grid-template-columns:minmax\(0,1fr\) (\d+)px/, "bildens kolumn");
  assert.match(sida, new RegExp(`sizes="\\(max-width:760px\\) 1px, \\(max-width:999px\\) 360px, ${kolumn}px"`));
  // Ljuset står på bildens mitt: lagret är 400 px bredare än rutnätet, och bilden halva kolumnen in.
  assert.match(block(), new RegExp(`--band-ljus:calc\\(100% - ${400 + kolumn / 2}px\\)`));
});

test("siffran på den valda raden i kategoriväljaren går att läsa (4,5:1)", () => {
  // Raden är tonad i märkets färg och brickan var det också, så de lades på varandra: 4,1:1 (axe).
  const lum = (rgb: number[]) => {
    const [r, g, b] = rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const kvot = (a: number[], b: number[]) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return (x + 0.05) / (y + 0.05);
  };
  const brand = [194, 65, 12];
  const vit = [255, 255, 255];
  const tonad = (andel: number, under: number[]) => brand.map((v, i) => v * andel + under[i] * (1 - andel));
  const rad = tonad(tal(css, /\.catdrop-sub\.active\{color:var\(--brand\);background:rgba\(194,65,12,(\.\d+)\)/, "radens ton"), vit);
  const bricka = css.match(/\n\.catdrop-sub\.active \.catdrop-count\{background:([^;}]+)\}/)?.[1];
  assert.equal(bricka, "#fff", "brickan ska vara vit på den tonade raden");
  assert.ok(kvot(brand, vit) >= 4.5);
  // Så var det: brickans ton ovanpå radens.
  assert.ok(kvot(brand, tonad(0.09, rad)) < 4.5);
});
