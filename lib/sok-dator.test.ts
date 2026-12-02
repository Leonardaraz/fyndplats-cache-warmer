// Run: node --test --experimental-strip-types lib/sok-dator.test.ts
//
// DATORNS SÖKPANEL (Leonard 2026-12-01: "kan du göra sökfältet för dator i
// samma nivå och funktionell som på telefonen för just nu är den skit").
// Datorns förslag var en lista lika bred som fältet, med bilder på 46 px. Nu
// öppnas en bred panel under sidhuvudets rad: en vänsterspalt med förslag och
// kategorier, och varorna i ett rutnät med fyra kort i bredd.
//
// Proven läser källkoden. Det som syns (panelens mått, bildfilerna, pilarna,
// skuggan och axe) mäts med Playwright mot bygget.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");
const utanKommentarer = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const ruta = las("components", "searchbox.tsx");
const sida = las("components", "site.tsx");
const css = utanKommentarer(las("app", "globals.css"));
const tal = (re: RegExp, text: string) => {
  const m = re.exec(text);
  assert.ok(m, `hittades inte: ${re}`);
  return Number(m[1]);
};

describe("bara datorns ruta i sidhuvudet öppnar den breda panelen", () => {
  it("sidhuvudets rad bär bred, mobilens sökrad helskarm och mobilmenyns ruta ingetdera", () => {
    assert.match(sida, /<HemLank className="brand"><Mark \/>Fyndplats<\/HemLank>\s*<SearchBox bred \/>/);
    assert.match(sida, /<SearchBox helskarm \/>/);
    assert.doesNotMatch(las("components", "mobilenav.tsx"), /<SearchBox[^>]*\b(bred|helskarm)\b/);
  });

  it("sidhuvudets rad syns bara över 900 px: där finns ingen telefon att ta hänsyn till", () => {
    assert.match(css, /@media\(max-width:900px\)\{[^@]*\.hrow \.searchwrap\{display:none\}/);
  });
});

describe("rutnätet: fyra kort i bredd och två hela rader", () => {
  const varor = tal(/const DATOR_VAROR = (\d+);/, ruta);
  const kolumner = tal(/const DATOR_KOLUMNER = (\d+);/, ruta);

  it("åtta varor i fyra kolumner", () => {
    assert.equal(varor, 8);
    assert.equal(kolumner, 4);
    assert.equal(varor % kolumner, 0, "hela rader");
    assert.match(css, new RegExp(`\\.sugg-bred-rutnat\\{display:grid;grid-template-columns:repeat\\(${kolumner},minmax\\(0,1fr\\)\\)`));
    assert.match(css, new RegExp(`\\.sugg-bred \\.sugg-skelett\\{grid-template-columns:repeat\\(${kolumner},minmax\\(0,1fr\\)\\)`));
    // Medan indexet hämtas: lika många platser som varor.
    const skelett = /className="sugg-skelett" aria-hidden="true">((?:<span \/>)+)<\/div>/g;
    const platser = [...ruta.matchAll(skelett)].map((m) => m[1].split("<span />").length - 1);
    assert.ok(platser.includes(varor), `platserna: ${platser.join(", ")}`);
  });

  it("sökningen ber rankningen om åtta, och visar alla åtta: ingenting tar plats från varorna", () => {
    assert.match(ruta, /const varorFor = \(\) => \(helskarm && arSmal\(\) \? RUTNAT : bred \? DATOR_VAROR : SUGGESTION_COUNT\);/);
    assert.match(ruta, /bred \? \(isPopular \? popular : hits\)\.slice\(0, DATOR_VAROR\) : iListan;/);
  });

  it("samma kort som mobilens sökläge, och musen väljer kortet den står på", () => {
    assert.equal(ruta.split("kortet(h, hi)").length - 1, 2, "sökläget och datorns panel");
    assert.match(ruta, /onMouseEnter=\{bred \? \(\) => setActive\(i\) : undefined\}/);
    // Alla åtta syns direkt: bilderna hämtas på en gång.
    assert.match(ruta, /loading=\{bred \|\| hi < BILDER_DIREKT \|\| allaBilder \? "eager" : "lazy"\}/);
  });
});

describe("panelen är lika bred som sidhuvudets rad", () => {
  it("bredden och vänsterkanten mäts mot raden, från loggan till kundvagnen", () => {
    assert.match(ruta, /const rad = wrap\.closest\("\.hrow"\);/);
    assert.match(ruta, /wrap\.style\.setProperty\("--sok-vanster", `\$\{Math\.round\(ruta\.left - fran\)\}px`\);/);
    assert.match(ruta, /wrap\.style\.setProperty\("--sok-bredd", `\$\{Math\.round\(r\.width - parseFloat\(stil\.paddingLeft\) - parseFloat\(stil\.paddingRight\)\)\}px`\);/);
    assert.match(css, /\.sugg-bred\{left:calc\(-1 \* var\(--sok-vanster,0px\)\);right:auto;width:var\(--sok-bredd,100%\);/);
  });

  it("kortets bredd i DATOR_SIZES följer panelens mått: 192 px från 1 180 px, annars 25vw minus 103", () => {
    const sizes = /const DATOR_SIZES = "([^"]+)";/.exec(ruta)?.[1] ?? "";
    assert.match(sizes, /^\(min-width:1180px\) 192px, calc\( 25vw - 103px\)$/);
    const container = tal(/\.container\{max-width:(\d+)px;/, css);
    const radKant = tal(/\.hrow\{padding:12px (\d+)px 8px\}/, css);
    const panelKant = tal(/\.sugg-bred\{[^}]*padding:20px (\d+)px 16px;/, css);
    // Panelens ram ärvs från .sugg (1 px) och ligger innanför bredden.
    const ram = tal(/\.sugg\{position:absolute;[^}]*border:(\d+)px solid/, css);
    const spalt = tal(/\.sugg-bred\{[^}]*grid-template-columns:(\d+)px minmax\(0,1fr\);/, css);
    const mellan = tal(/\.sugg-bred\{[^}]*column-gap:(\d+)px;/, css);
    const kortMellan = tal(/\.sugg-bred-rutnat\{[^}]*gap:20px (\d+)px\}/, css);
    const kort = (skarm: number) => {
      const panel = Math.min(skarm, container) - 2 * radKant;
      return (panel - 2 * ram - 2 * panelKant - spalt - mellan - 3 * kortMellan) / 4;
    };
    assert.equal(kort(1180), 192);
    assert.equal(kort(1920), 192);
    for (const skarm of [901, 1024, 1100, 1179]) assert.ok(Math.abs(kort(skarm) - (skarm * 0.25 - 103)) < 0.01, `${skarm} px`);
    // ☠️ 25vw, inte 100vw: Next skriver annars bara ut filerna från 640 px.
    assert.doesNotMatch(sizes, /100vw/);
  });

  it("en Retina-skärm väljer 384-filen: samma fil som mobilens rutnät och listornas kort", () => {
    const storlekar = /imageSizes: \[([^\]]+)\]/.exec(las("next.config.ts"))?.[1] ?? "";
    assert.ok(storlekar.split(",").map((t) => Number(t.trim())).includes(192 * 2), storlekar);
    assert.match(ruta, /<Image src=\{tightFillUrl\(h\.i, 600, 600\)\}/);
  });
});

describe("pilarna, skuggan och tangentraden", () => {
  it("pilarna går dit de pekar i datorns rutnät (lib/sok-tangenter.ts)", () => {
    assert.match(ruta, /if \(bred && arPil\(e\.key\)\) \{\s+const nasta = nastaIRutnat\(active, e\.key, rader, DATOR_KOLUMNER\);\s+if \(nasta !== null\) \{ e\.preventDefault\(\); pilTill\(nasta\); \}\s+return;\s+\}/);
    // Kategorierna står i vänsterspalten, inte bland valen: varje val är en vara.
    assert.match(ruta, /const katRader = rutnat \|\| bred \? \[\] : kategorier;/);
  });

  it("tangentraden visar alla fyra pilarna", () => {
    assert.match(ruta, /<span><kbd>←<\/kbd><kbd>↑<\/kbd><kbd>↓<\/kbd><kbd>→<\/kbd> bläddra<\/span>/);
  });

  it("☠️ bara pilarna rullar fram valet: musen över korten får inte panelen att hoppa", () => {
    // Uppmätt 2026-12-01: 1 280 × 560, panelen hoppade 0 → 111 → 54 px under musen.
    assert.match(ruta, /if \(active >= 0 && pilFlytt\.current\) document\.getElementById\(`\$\{uid\}-rad-\$\{active\}`\)\?\.scrollIntoView\(\{ block: "nearest" \}\);\s+pilFlytt\.current = false;/);
    // Varje pil går genom pilTill, i rutnätet och i listan, och pilTill sätter
    // flaggan bara när valet faktiskt flyttas: annars körs effekten inte och
    // flaggan ligger kvar till nästa musrörelse.
    const tangent = ruta.slice(ruta.indexOf("const onKeyDown = "), ruta.indexOf("// PANELEN SLUTAR OVANFÖR TANGENTBORDET"));
    assert.doesNotMatch(tangent, /setActive\(/);
    assert.equal((tangent.match(/pilTill\(/g) ?? []).length, 3);
    assert.match(ruta, /const pilTill = \(i: number\) => \{\s+if \(i === active\) return;\s+pilFlytt\.current = true;\s+setActive\(i\);\s+\};/);
    // Musen sätter valet utan flaggan.
    assert.doesNotMatch(ruta, /onMouseEnter=\{[^}]*(pilFlytt|pilTill)/);
  });

  it("skuggan sätts medan panelen syns och tas bort när den stängs", () => {
    // ☠️ Inte i telefonbredd: där är sidhuvudets ruta dold, och sidan blev mörk utan panel.
    assert.match(ruta, /const skugga = bred && panelSyns && !smal;/);
    assert.match(css, /@media\(max-width:900px\)\{[^@]*\.hrow \.searchwrap\{display:none\}/);
    assert.match(ruta, /const SOKLAGE_MEDIA = "\(max-width: 900px\)";/);
    assert.match(ruta, /rot\.setAttribute\("data-sok-dator", ""\);\s+return \(\) => rot\.removeAttribute\("data-sok-dator"\);\s+\}, \[skugga\]\);/);
  });

  it("☠️ skuggan ligger under sidhuvudet: fältet och panelen står i full färg", () => {
    const skugga = tal(/html\[data-sok-dator\] body::after\{[^}]*z-index:(\d+);/, css);
    const huvud = tal(/header\{position:sticky;top:0;z-index:(\d+);/, css);
    assert.ok(skugga < huvud, `skuggan ${skugga}, sidhuvudet ${huvud}`);
    assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{html\[data-sok-dator\] body::after\{animation:none\}/);
  });

  it("rubriken med Visa alla står utanför listboxen också i datorns panel", () => {
    const panel = ruta.slice(ruta.indexOf('className="sugg sugg-bred"'), ruta.indexOf("{panelSyns && !bred && ("));
    const rubrik = panel.indexOf('<div className="sugg-rubrik">');
    const listbox = panel.indexOf('<div role="listbox"');
    assert.ok(rubrik > 0 && rubrik < listbox);
    // Listboxen bär bara korten.
    assert.match(panel, /<div role="listbox" id=\{listaId\} aria-label="Förslag" className="sugg-bred-rutnat">\s+\{showing\.map\(\(h, hi\) => kortet\(h, hi\)\)\}\s+<\/div>/);
  });
});
