// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// `sizes` ska säga hur bred bilden VISAS. Provet räknar bredden ur layoutens
// egna tal (marginaler, mellanrum, antal kolumner i app/globals.css) och
// jämför med vad strängarna i lib/bild-sizes.ts ger, och väljer sedan
// srcset-kandidat som en webbläsare gör. En för liten bredd ger en suddig
// bild, en för stor en onödigt tung fil.
//
// ☠️ Sedan 2026-11-25 ska filen på datorn vara EXAKT så bred som rutan: en fil
// som är 2 % för bred ritas suddigare än en som är 40 % för bred (mätningen
// står i lib/bild-sizes.ts). Rutornas mått läses därför ur CSS-filen här, så
// att provet fäller den dag någon ändrar ett mellanrum eller en ram utan att
// ändra bildbredderna.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  BILD_BREDDER_SMA,
  BILD_BREDDER_STORA,
  FAST_FRAN,
  HERO_SIZES,
  HJALTE_DATOR,
  KORT_DATOR, KORT_TELEFON, rutansFil,
  TILE_SIZES,
  kortSizes,
} from "./bild-sizes.ts";

const ROT = join(import.meta.dirname, "..");
const las = (...delar: string[]) => readFileSync(join(ROT, ...delar), "utf8");
/** Källkod utan kommentarer, så att ett prov inte träffar en förklaring. */
const kod = (...delar: string[]) =>
  las(...delar)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");

/**
 * Bredden en webbläsare läser ur `sizes` vid en viss skärmbredd och täthet.
 * Utan täthet räknas 1x, och då är det bredden bilden visas i. Vid zoom och
 * skalning (inte 1x eller 2x) ber strängen på datorn om en större fil än
 * rutan, med flit (lib/bild-sizes.ts, "ZOOM OCH SKALNING").
 */
function visad(sizes: string, vw: number, dpr = 1): number {
  const langd = (uttryck: string) => {
    const js = uttryck
      .replace(/calc/g, "")
      .replace(/([\d.]+)vw/g, (_, n) => String((vw * Number(n)) / 100))
      .replace(/([\d.]+)px/g, "$1");
    assert.match(js, /^[\d\s.()*+\-/]+$/, uttryck);
    return Function(`"use strict";return (${js})`)() as number;
  };
  for (const del of sizes.split(",").map((s) => s.trim())) {
    const m = del.match(/^\((max-width|resolution|min-resolution|-webkit-device-pixel-ratio):([\d.]+)(px|dppx)?\)\s+(.*)$/);
    if (!m) return langd(del);
    const [, villkor, varde, , resten] = m;
    const tal = Number(varde);
    const sant =
      villkor === "max-width" ? vw <= tal
      : villkor === "min-resolution" ? dpr >= tal
      : Math.abs(dpr - tal) < 1e-9; // resolution och -webkit-device-pixel-ratio
    if (sant) return langd(resten);
  }
  throw new Error("ingen gren utan villkor");
}

// Kandidaterna i srcset: butikens egna (next.config.ts, speglade i lib/bild-sizes.ts).
const KANDIDATER: number[] = [...BILD_BREDDER_SMA, ...BILD_BREDDER_STORA];
/** Filen webbläsaren väljer: den minsta som har minst så många pixlar som strängen ber om. */
const vald = (sizes: string, vw: number, dpr: number) => KANDIDATER.find((k) => k >= visad(sizes, vw, dpr) * dpr - 1e-6)!;

// Layoutens tal, lästa ur app/globals.css.
const css = las("app", "globals.css");
const tal = (re: RegExp, vad: string): number => {
  const m = css.match(re);
  assert.ok(m, `hittar inte ${vad} i app/globals.css`);
  return Number(m[1]);
};
const SIDA = tal(/\n\.container\{max-width:(\d+)px;margin:0 auto;padding:0 var\(--sidkant\)\}/, ".container max-width");
// Sidans kant är en variabel (Leonard 2026-11-29): 26 px, och 16 px upp till 600 px.
const MARGINAL = 2 * tal(/\n:root\{--sidkant:(\d+)px\}/, "--sidkant");
const KANT_TILL = tal(/\n@media\(max-width:(\d+)px\)\{:root\{--sidkant:\d+px\}\}/, "telefonens --sidkant");
const MARGINAL_MOBIL = 2 * tal(/\n@media\(max-width:\d+px\)\{:root\{--sidkant:(\d+)px\}\}/, "telefonens --sidkant");
const marg = (vw: number) => (vw <= KANT_TILL ? MARGINAL_MOBIL : MARGINAL);
const KORT_GAP = tal(/\n\.prodgrid\{display:grid;grid-template-columns:repeat\(4,1fr\);gap:(\d+)px\}/, ".prodgrid gap");
const KORT_GAP_LUFTIG = tal(/\n\.alla-prod \.prodgrid\{gap:(\d+)px\}/, ".alla-prod .prodgrid gap");
// Luften mellan kortets kant och fotot, lika stor i varje bredd (2026-12-30).
const KORT_LUFT = tal(/\n\.prod\{display:flex;flex-direction:column;padding:\d+px (\d+)px \d+px;/, "kortets luft i sidled");
const PDP_GAP = tal(/\n\.pdp\{display:grid;grid-template-columns:1fr 1fr;gap:(\d+)px;/, ".pdp gap");
const HJALTE_RAM = tal(/\n\.gallery \.gmain\{[^}]*border:(\d+)px solid/, ".gmain ram");

const nara = (a: number, b: number, vad: string) => assert.ok(Math.abs(a - b) < 0.75, `${vad}: ${a} mot ${b}`);

test("☠️ rutornas mått på datorn är layoutens: ändras CSS:en ska bildbredderna ändras", () => {
  assert.equal(SIDA, FAST_FRAN);
  assert.equal(MARGINAL, 52);
  assert.equal(MARGINAL_MOBIL, 32);
  assert.equal(KANT_TILL, 600);
  // Fyra kort i sidans bredd, minus luften på var sida om fotot.
  assert.equal((SIDA - MARGINAL - 3 * KORT_GAP) / 4 - 2 * KORT_LUFT, KORT_DATOR);
  assert.equal(KORT_DATOR, 247);
  // Två spalter på produktsidan, minus ramen runt bilden.
  assert.equal((SIDA - MARGINAL - PDP_GAP) / 2 - 2 * HJALTE_RAM, HJALTE_DATOR);
  for (const b of [KORT_DATOR, HJALTE_DATOR]) assert.ok(Number.isInteger(b), `${b} är inte ett heltal: då kan filen aldrig bli exakt`);
});

test("☠️ /alla-produkter och /rea: luftigt rutnät, och bilden ritas ändå pixel för pixel i kortets fil", () => {
  // Leonard 2026-11-25: de två sidorna ska ha sina 28 px i sidled. Bildrutan är
  // då 241 px, och kortets fil 247. Skalas filen ned till rutan blir den
  // suddig (en fil som nästan passar är det suddigaste som finns), och en egen
  // fil på 241 px återanvänds inte av Chrome när 247-filen redan ligger i
  // minnet. Därför ritas bilden i sin egen storlek och rutan skär bort kanten.
  assert.equal(KORT_GAP_LUFTIG, 28, ".alla-prod .prodgrid ska ha 28 px i sidled");
  const ruta = (SIDA - MARGINAL - 3 * KORT_GAP_LUFTIG) / 4 - 2 * KORT_LUFT;
  assert.equal(ruta, 241);
  // Kanten som skärs bort är ett helt antal pixlar på var sida: annars hamnar
  // bilden mellan två pixlar, och en halv pixel fel är också en omskalning.
  const kant = (KORT_DATOR - ruta) / 2;
  assert.equal(kant, 3);
  assert.ok(Number.isInteger(kant) && kant > 0 && kant / KORT_DATOR < 0.02, "högst 2 % av bilden skärs bort i en kant");
  const regler = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const m = regler.match(/@media\(min-width:(\d+)px\)\{\s*\.alla-prod \.prodgrid \.pimg-slide\{overflow:hidden\}\s*\.alla-prod \.prodgrid \.prod \.pimg img\{([^}]*)\}\s*\}/);
  assert.ok(m, "regeln som ritar bilden i sin egen storlek saknas i app/globals.css");
  // Samma gräns som `sizes`: där sidan blir fast bred.
  assert.equal(Number(m[1]), FAST_FRAN);
  // next/image sätter bredd, höjd och läge som inline-stil: allt måste vara !important.
  assert.equal(
    m[2],
    `width:${KORT_DATOR}px!important;height:${KORT_DATOR}px!important;max-width:none!important;left:calc((100% - ${KORT_DATOR}px)/2)!important;top:calc((100% - ${KORT_DATOR}px)/2)!important;right:auto!important;bottom:auto!important`,
  );
  // ☠️ max-width:none: grundregeln img{max-width:100%} höll annars bilden på rutans bredd,
  // och den ritades i rutans bredd, förskjuten 3 px (provet mot det första bygget fällde det).
  assert.match(regler, /\nimg\{display:block;max-width:100%\}/);
  // Rutan skär: utan overflow:hidden hade bilden stuckit ut över ramen.
  assert.match(regler, /\n\.prod \.pimg\{aspect-ratio:1;position:relative;overflow:hidden;/);
  // Bara de två sidorna har klassen, och bara de får regeln.
  const sidor: string[] = [];
  const ga = (mapp: string) => {
    for (const namn of readdirSync(join(ROT, mapp))) {
      const rel = join(mapp, namn);
      if (statSync(join(ROT, rel)).isDirectory()) ga(rel);
      else if (/\.tsx$/.test(namn) && /className="alla-prod"/.test(las(rel))) sidor.push(rel.replace(/\\/g, "/"));
    }
  };
  ga("app");
  ga("components");
  assert.deepEqual(sidor.sort(), ["app/alla-produkter/page.tsx", "app/rea/page.tsx"]);
  // Ingen annan regel ger rutnätet ett eget mellanrum på datorn. Reglerna för
  // smala fönster står inne i @media(max-width:…) och får ha sina egna.
  const utanMedia = regler.replace(/@media\([^)]*max-width[^{]*\{(?:[^{}]|\{[^{}]*\})*\}/g, "");
  const egna = [...utanMedia.matchAll(/([^{}]*\.prodgrid[^{}]*)\{([^}]*)\}/g)]
    .filter((x) => /(?:^|;)\s*(?:gap|column-gap|grid-template-columns)\s*:/.test(x[2]))
    .map((x) => `${x[1].trim()}{${x[2]}}`);
  assert.deepEqual(egna, [
    ".prodgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}",
    ".alla-prod .prodgrid{gap:28px}",
    // Kategorisidan på dator: tre kort i tre av de fyra kolumnerna, bredvid
    // filtren. lib/kategori-dator.test.ts räknar ut att kortet är lika brett.
    ".kat-lista .prodgrid.listgrid{grid-template-columns:repeat(3,minmax(0,1fr))}",
  ]);
  // Kortet har en enda sizes-sträng: den luftiga sidan ber om samma fil som alla andra.
  assert.equal(kortSizes.length, 1);
});

test("☠️ srcset har rutornas bredder, och next.config.ts har samma listor", () => {
  for (const b of [KORT_DATOR, HJALTE_DATOR, 2 * HJALTE_DATOR, KORT_TELEFON]) assert.ok(KANDIDATER.includes(b), `${b} saknas`);
  // ☠️ Kortets dubbla bredd (494) står INTE i listan (2026-12-30): då hade varje
  // telefon valt den i stället för 530, som de redan hämtar, och varje kortbild
  // hade fått göras om hos Wix vid första besöket.
  assert.ok(!KANDIDATER.includes(2 * KORT_DATOR));
  assert.deepEqual(KANDIDATER, [...KANDIDATER].sort((a, b) => a - b), "bredderna står i storleksordning");
  assert.equal(new Set(KANDIDATER).size, KANDIDATER.length);
  // Next: de små bredderna ska alla vara mindre än den minsta stora.
  assert.ok(Math.max(...BILD_BREDDER_SMA) < Math.min(...BILD_BREDDER_STORA));
  const konf = kod("next.config.ts");
  const lista = (namn: string) => {
    const m = konf.match(new RegExp(`${namn}: \\[([\\d, ]+)\\]`));
    assert.ok(m, `${namn} saknas i next.config.ts`);
    return m[1].split(",").map((s) => Number(s.trim()));
  };
  assert.deepEqual(lista("imageSizes"), [...BILD_BREDDER_SMA]);
  assert.deepEqual(lista("deviceSizes"), [...BILD_BREDDER_STORA]);
});

test("☠️ på datorn väljs en fil som är exakt så bred som rutan", () => {
  // Från 1180 px är sidan fast: en bärbar, en stor skärm och en surfplatta på tvären.
  for (const vw of [1180, 1280, 1366, 1440, 1536, 1728, 1920, 2560, 3840]) {
    assert.equal(vald(kortSizes(true), vw, 1), KORT_DATOR, `kort ${vw}`);
    assert.equal(vald(kortSizes(false), vw, 1), KORT_DATOR, `kort ensam ${vw}`);
    for (const dpr of [1, 2]) assert.equal(vald(HERO_SIZES, vw, dpr), HJALTE_DATOR * dpr, `hjälte ${vw}@${dpr}`);
    // Kortet i 2x: 750 px, 1,52 gånger det som ritas. Mätt 2026-12-30 på tio
    // foton: 95 % av den exakta filens kantskärpa, mot 83 % med 530-filen.
    assert.equal(vald(kortSizes(true), vw, 2), 750, `kort ${vw}@2`);
  }
});

test("☠️ vid zoom och skalning väljs en fil som är 1,5–2 gånger det som ritas (2026-12-09)", () => {
  // Leonard såg korten mjuka på datorn: hans Chrome stod på 90 % zoom och
  // fick en fil som var 11 % för bred. Mätt: 1,5–1,95 gånger det som ritas
  // är skarpast, en fil som nästan passar och en över 2 gånger är mjuka.
  // Chromes zoomsteg (75–110 %), Windows skalning (125–175 %), de två
  // tillsammans, och en Mac (2x) på 80, 90 och 110 %.
  const vanliga = [0.75, 0.8, 0.9, 1.1, 1.125, 1.25, 1.35, 1.375, 1.5, 1.6, 1.8, 2.2, 2.5];
  const fall = [
    // 75 % zoom står för sig nedan: mellan 247 och 384 finns ingen fil.
    ["kort", kortSizes(true), KORT_DATOR, [...vanliga.filter((d) => d !== 0.75), 1.75, 2, 3]],
    ["kort ensam", kortSizes(false), KORT_DATOR, [...vanliga.filter((d) => d !== 0.75), 1.75, 2, 3]],
    // Huvudbilden har ingen bredd mellan 1200 och 1920: 160 % på en Mac
    // (1,6 dppx) får 1920 (2,21x) och står därför inte här, liksom 175 %.
    ["hjälte", HERO_SIZES, HJALTE_DATOR, vanliga.filter((d) => d !== 1.6)],
  ] as const;
  for (const [namn, s, ruta, tatheter] of fall) {
    for (const vw of [1180, 1440, 1920, 2560]) {
      for (const dpr of tatheter) {
        const ritas = ruta * dpr;
        const fil = vald(s, vw, dpr);
        assert.ok(fil >= ritas * 1.45 && fil < ritas * 1.98, `${namn} ${vw}@${dpr}: ${fil} px för ${ritas.toFixed(1)} (${(fil / ritas).toFixed(2)}x)`);
      }
    }
  }
  // Kortet på 75 % zoom: 384 för 185 px, 2,07 gånger. Hellre det än 247 (1,33x).
  assert.equal(vald(kortSizes(true), 1920, 0.75), 384);
  // Det Leonard såg: 90 % zoom. Förut 265 och 530, nu 384 och 828.
  assert.equal(vald(kortSizes(true), 2133, 0.9), 384);
  assert.equal(vald(HERO_SIZES, 2133, 0.9), 828);
  // 125 % i Windows, den vanligaste skalningen på en bärbar: 530 och 1200.
  assert.equal(vald(kortSizes(true), 1536, 1.25), 530);
  assert.equal(vald(HERO_SIZES, 1536, 1.25), 1200);
  // 150 %: huvudbilden får 1200, inte 1920.
  assert.equal(vald(HERO_SIZES, 1280, 1.5), 1200);
});

test("zoomens villkor står bara i datorns gren", () => {
  for (const s of [kortSizes(true), kortSizes(false), HERO_SIZES]) {
    const delar = s.split(",").map((d) => d.trim());
    const forsta = delar.findIndex((d) => d.includes("resolution"));
    // Alla max-width-grenar kommer före: mobilen och mellanbredderna rörs inte.
    assert.ok(delar.slice(0, forsta).every((d) => d.startsWith("(max-width:")), s);
    assert.ok(delar.slice(forsta).every((d) => !d.includes("max-width")), s);
    // Inget vw i datorns del: Next läser vw-termerna för att stryka kandidater.
    assert.ok(delar.slice(forsta).every((d) => !/vw/.test(d)), s);
  }
  // Kortet: rutan i 1x, annars en större fil. Huvudbilden: rutan i 1x och 2x.
  assert.ok(kortSizes(true).endsWith("(resolution:1dppx) 247px, (-webkit-device-pixel-ratio:1) 247px, 375px"), kortSizes(true));
  assert.ok(
    HERO_SIZES.endsWith("(resolution:1dppx) 542px, (resolution:2dppx) 542px, (-webkit-device-pixel-ratio:1) 542px, (-webkit-device-pixel-ratio:2) 542px, (min-resolution:1.45dppx) 800px, 868px"),
    HERO_SIZES,
  );
});

test("Safari före 16 (utan `resolution`) får samma filer genom -webkit-villkoren", () => {
  // En webbläsare som inte förstår ett villkor räknar det som falskt. Stryk
  // resolution-villkoren och räkna som den: filerna ska ändå bli desamma.
  const utanResolution = (s: string) => s.split(", ").filter((d) => !/^\((min-)?resolution:/.test(d)).join(", ");
  for (const vw of [1180, 1440, 1920]) {
    for (const dpr of [1, 2]) {
      assert.equal(vald(utanResolution(kortSizes(true)), vw, dpr), vald(kortSizes(true), vw, dpr), `kort ${vw}@${dpr}`);
      assert.equal(vald(utanResolution(HERO_SIZES), vw, dpr), HJALTE_DATOR * dpr, `hjälte ${vw}@${dpr}`);
    }
  }
});

test("hjältebilden: sidans bredd minus marginalen på mobil, spalten mellan 761 och 1179 px", () => {
  // Mobilen: rutan är sidans bredd minus marginalen och ramen. Strängen säger
  // två pixlar mer (ramen), aldrig mindre.
  for (const vw of [360, 390, 414, 430, 600, 601, 760]) {
    const ruta = vw - marg(vw) - 2 * HJALTE_RAM;
    assert.ok(visad(HERO_SIZES, vw) >= ruta && visad(HERO_SIZES, vw) - ruta <= 2, `hjälte ${vw}`);
  }
  // Två spalter: (bredden − marginalen − mellanrummet) / 2, minus ramen.
  for (const vw of [761, 800, 890, 1000, 1100, 1179]) nara(visad(HERO_SIZES, vw), (vw - MARGINAL - PDP_GAP) / 2 - 2 * HJALTE_RAM, `hjälte ${vw}`);
  assert.equal(visad(HERO_SIZES, 1180), HJALTE_DATOR);
  assert.equal(visad(HERO_SIZES, 1440), HJALTE_DATOR);
});

test("bildrutorna: 35 % av galleriets bredd på telefon, 36 % upp till 760 px (.gtile)", () => {
  assert.match(css, /\n@media\(max-width:600px\)\{\.gtile\{flex-basis:35%\}\}/);
  for (const vw of [360, 390, 430, 600]) nara(visad(TILE_SIZES, vw), (vw - MARGINAL_MOBIL) * 0.35, `ruta ${vw}`);
  for (const vw of [601, 700, 760]) nara(visad(TILE_SIZES, vw), (vw - MARGINAL) * 0.36, `ruta ${vw}`);
  assert.equal(visad(TILE_SIZES, 1440), 180);
});

test("kortet: rutnätets kolumnbredd i varje brytpunkt", () => {
  // .prodgrid.listgrid upp till 540 px: inom sidans marginal, 12 px mellanrum.
  const listGap = tal(/\.prodgrid\.listgrid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:\d+px (\d+)px\}/, ".prodgrid.listgrid gap");
  const luft = 2 * KORT_LUFT;
  for (const vw of [360, 390, 414, 430, 540]) nara(visad(kortSizes(true), vw), (vw - MARGINAL_MOBIL - listGap) / 2 - luft, `två kort ${vw}`);
  // Ett kort i full bredd.
  nara(visad(kortSizes(false), 390), 390 - MARGINAL_MOBIL - luft, "ett kort 390");
  // Två kort med 20 px mellanrum, upp till 900 px.
  for (const vw of [541, 600, 601, 768, 880, 900]) nara(visad(kortSizes(true), vw), (vw - marg(vw) - KORT_GAP) / 2 - luft, `två kort ${vw}`);
  // Fyra kort upp till 1179 px, och sedan fast bredd.
  for (const vw of [901, 1000, 1100, 1179]) nara(visad(kortSizes(true), vw), (vw - MARGINAL - 3 * KORT_GAP) / 4 - luft, `fyra kort ${vw}`);
  for (const vw of [1180, 1181, 1440, 1920, 2560]) assert.equal(visad(kortSizes(true), vw), KORT_DATOR);
});

test("/alla-produkter och /rea: samma kort, men tre i bredd mellan 761 och 900 px", () => {
  // Rutnätet där har egna regler i smala fönster. Strängen är kortets vanliga,
  // och den får säga mer än rutan men aldrig märkbart mindre.
  assert.match(css, /@media\(max-width:900px\)\{\.alla-prod \.prodgrid\{grid-template-columns:repeat\(3,1fr\);gap:20px\}\}/);
  assert.match(css, /@media\(max-width:760px\)\{\.alla-prod \.prodgrid\{grid-template-columns:repeat\(2,1fr\);gap:16px\}\}/);
  const s = kortSizes(true);
  for (const vw of [761, 800, 900]) assert.ok(visad(s, vw) >= (vw - MARGINAL - 2 * 20) / 3 - 2 * KORT_LUFT, `tre kort ${vw}`);
  // Två kort med 16 px mellanrum: rutan är 2 px bredare än strängen säger (0,7 %).
  for (const vw of [600, 760]) assert.ok((vw - marg(vw) - 16) / 2 - 2 * KORT_LUFT - visad(s, vw) <= 2, `två kort ${vw}`);
  // Fyra kort från 901 px, med 28 px mellanrum: rutan är 6 px smalare än
  // strängen säger. Filen blir aldrig för liten, och högst 6 px för stor.
  for (const vw of [901, 1000, 1179]) {
    const ruta = (vw - MARGINAL - 3 * KORT_GAP_LUFTIG) / 4 - 2 * KORT_LUFT;
    assert.ok(visad(s, vw) >= ruta && visad(s, vw) - ruta <= 6.01, `fyra kort ${vw}: ${visad(s, vw)} mot ${ruta}`);
  }
});

test("telefonen får aldrig en för liten fil, och en lättare än förut", () => {
  // iPhone 390 px i 3x: hjälten 1084w, bildrutorna 384w.
  assert.equal(vald(HERO_SIZES, 390, 3), 1084);
  assert.equal(vald(TILE_SIZES, 390, 3), 384);
  // Kortet på telefon: rutan är 153 px på en iPhone (390 px), 459 px i 3x. Alla
  // vanliga telefoner i 3x hämtar samma fil som före 2026-12-30, så den ligger
  // redan varm hos Wix. En stor telefon (430 px) går från 640 till 530.
  for (const vw of [360, 375, 390, 393, 402, 412, 430]) assert.equal(vald(kortSizes(true), vw, 3), KORT_TELEFON, `kort ${vw}@3`);
  assert.equal(vald(kortSizes(true), 412, 2.625), KORT_TELEFON);
  assert.equal(vald(kortSizes(true), 414, 2), 384);
  // Aldrig färre pixlar än rutan gånger skärmens täthet.
  for (const [vw, dpr] of [[360, 2], [360, 3], [390, 3], [412, 2.625], [414, 2], [430, 3], [768, 2], [1024, 2], [1180, 2], [1440, 1], [1440, 2], [1920, 1]] as const) {
    for (const [namn, s] of [["hjälte", HERO_SIZES], ["ruta", TILE_SIZES], ["kort", kortSizes(true)], ["kort ensam", kortSizes(false)]] as const) {
      assert.ok(vald(s, vw, dpr) >= Math.floor(visad(s, vw) * dpr), `${namn} ${vw}@${dpr}`);
    }
  }
});

// 247w kom till för kortets skull (2026-12-30). Bildrutorna under huvudbilden är
// 173 px breda och får samma 265-fil som förut: 2 % skarpare, och den ligger
// redan färdig hos Wix för varje vara. Alla andra bredder är oförändrade.
test("☠️ produktsidans bildrutor hämtar samma filer som före kortets nya bredd", () => {
  assert.equal(rutansFil(KORT_DATOR), 265);
  for (const w of KANDIDATER.filter((k) => k !== KORT_DATOR)) assert.equal(rutansFil(w), w);
  assert.match(kod("lib", "hjalte-loader.ts"), /export function wixRutaLoader\(p: ImageLoaderProps\): string \{\s+return wixMainLoader\(\{ \.\.\.p, width: rutansFil\(p\.width\) \}\);\s+\}/);
  const galleri = kod("components", "gallery.tsx");
  assert.match(galleri, /src=\{video!\.poster\}\s+loader=\{wixRutaLoader\}/);
  assert.match(galleri, /loader=\{g\.includes\("static\.wixstatic\.com"\) \? wixRutaLoader : undefined\}/);
});

test("de första korten hämtas med hög prioritet (next/image sätter den inte själv)", () => {
  // Listsidornas största bild är första kortets. `priority` ger förladdning och
  // eager, men inte fetchpriority=high: på /kategori/fatoljer stod fyra
  // förladdningslänkar utan attributet, och bilderna köade efter skripten.
  const kort = readFileSync(new URL("../components/card-gallery.tsx", import.meta.url), "utf8");
  assert.match(kort, /priority=\{priority\}[\s\S]{0,600}fetchPriority=\{priority \? "high" : undefined\}/);
});

test("Next hittar en vw-term i varje sträng och stryker de minsta kandidaterna", () => {
  // Samma regex som next/dist/shared/lib/get-img-props.js. Minsta termen
  // avgör vilka kandidater som skrivs ut: kortet börjar på 265w, hjälten på 384w.
  const minst = (s: string) => Math.min(...[...s.matchAll(/(^|\s)(1?\d?\d)vw/g)].map((m) => Number(m[2])));
  assert.equal(minst(HERO_SIZES), 50);
  assert.equal(minst(TILE_SIZES), 15);
  assert.equal(minst(kortSizes(true)), 25);
  assert.equal(minst(kortSizes(false)), 25);
  const skrivs = (s: string) => KANDIDATER.filter((k) => k >= BILD_BREDDER_STORA[0] * minst(s) * 0.01);
  assert.equal(skrivs(kortSizes(true))[0], KORT_DATOR);
  assert.equal(skrivs(HERO_SIZES)[0], 384);
});

test("☠️ en bild i exakt storlek zoomar inte vid hover", () => {
  // scale(1.045) på kortets bild och scale(1.07) på huvudbilden skalade om
  // filen så att den blev suddigare än sina grannar (mätt 2026-11-25).
  const regler = css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(regler, /\.prod:hover \.pimg-main[^{]*\{[^}]*transform:scale/);
  assert.doesNotMatch(regler, /\.prod:hover \.pimg-alt[^{]*\{[^}]*transform:scale/);
  assert.doesNotMatch(regler, /\.gallery \.gmain:hover img\{[^}]*transform:scale/);
  // Kortet svarar ändå på pekaren: skuggan blir djupare.
  assert.match(regler, /\.prod:not\(\.auction-card\):hover\{box-shadow:var\(--e-kort-upp\)\}/);
});

test("☠️ skärpningen står i laddarna, inte i tightFillUrl", () => {
  // Båda laddarna lägger på Wix skärpning (lib/wix-crop.ts)…
  const global = kod("lib", "image-loader.ts");
  assert.match(global, /src\.slice\(0, i\) \+ medSkarpning\(svans\)/);
  assert.match(global, /\/v1\/fit\/w_\$\{width\},h_\$\{width\},q_\$\{quality \|\| 72\},\$\{WIX_SKARPNING\}\/file\.webp/);
  assert.match(kod("lib", "hjalte-loader.ts"), /return medSkarpning\(tightFillUrl\(src, width, width, quality \|\| 72\)\);/);
  // …men adressbyggaren gör det inte: den används också i flöden, mejl,
  // delningsbilder och kassans småbilder, som inte ska byta adress.
  assert.doesNotMatch(kod("lib", "wix-image.ts"), /usm_|medSkarpning|WIX_SKARPNING/);
});

test("☠️ bara kortet och huvudbilden hämtas i de egna bredderna 247, 530 och 542", () => {
  // Alla andra bilder går genom den globala laddaren och får 640 px för 530w
  // och 542w, som förut: en bild som beskärs i sin ruta behöver fler pixlar än
  // sizes säger (bloggkorten förstorades 1,16 gånger), och Unsplash-fotona har
  // ingen skärpning. Och 265 px för 247w (2026-12-30): kortets fil blev smalare
  // än Nexts 256, men bara kortet och produktsidans bildrutor får den.
  const global = kod("lib", "image-loader.ts");
  assert.match(global, /const SOM_FORR: Record<number, number> = \{ 247: 265, 530: 640, 542: 640 \};/);
  assert.match(global, /export default function fyndImageLoader\(\{ src, width: begard, quality \}: ImageLoaderProps\): string \{\s+const width = SOM_FORR\[begard\] \?\? begard;/);
  // Tabellen täcker varje bredd som finns för kortets eller huvudbildens skull,
  // utom 1084, som ersätter Nexts 1080 och aldrig är mindre än förut.
  const NEXTS = [32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];
  const nya = KANDIDATER.filter((k) => !NEXTS.includes(k));
  assert.deepEqual(nya, [KORT_DATOR, KORT_TELEFON, HJALTE_DATOR, 2 * HJALTE_DATOR]);
  assert.ok(2 * HJALTE_DATOR >= 1080 && 2 * HJALTE_DATOR < 1200);
  // Kortet har huvudbildens laddare på alla sina bilder och i förladdningen.
  const kort = kod("components", "card-gallery.tsx");
  assert.equal(kort.split("loader={wixMainLoader}").length - 1, 3, "huvudbilden, andra bilden och svepets bilder");
  assert.match(kort, /getImageProps\(\{ src, alt: "", fill: true, sizes: kortSizes\(tvaKolumner\), loader: wixMainLoader \}\)/);
  assert.match(kod("components", "kort-andra-bild.tsx"), /src=\{src\}\s+loader=\{loader\}/);
  // Fyndauktionens kort har flytande bredd och ska ha den globala laddaren.
  assert.doesNotMatch(kod("components", "auction-card.tsx"), /wixMainLoader/);
});
