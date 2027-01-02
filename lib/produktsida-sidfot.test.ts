// Produktsidan och sidfoten på mobilen (Leonard 2026-12-06): fraktraden, måtten
// i cm, fördelningen per betyg, "Om produkten" med "Läs mer", nyckelfakta och
// sidfotens nya ordning. Bakgrunden står i CLAUDE.md, "Produktsidan och
// sidfoten på mobilen".
// Run: node --test --experimental-strip-types lib/produktsida-sidfot.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fraktRad, FRI_FRAKT_GRANS, FRI_FRAKT_VARAN, FREE_SHIPPING_FROM_KR } from "./shipping.ts";
import { cmText, harMattVal, mattUppgifter } from "./spec-facets.ts";
import { betygsFordelning, stapelProcent } from "./betygsfordelning.ts";
import { delaBeskrivning, forstaEgenskaper } from "./om-produkten.ts";
import { knappensRuta } from "./upp-knapp.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");

describe("fraktraden följer fraktKr för varans pris", () => {
  it("fri frakt på varan från gränsen, annars gränsen", () => {
    assert.equal(FRI_FRAKT_GRANS, "Fri frakt över 499 kr");
    assert.equal(fraktRad(FREE_SHIPPING_FROM_KR), FRI_FRAKT_VARAN);
    assert.equal(fraktRad(1799), "Fri frakt på den här varan");
    assert.equal(fraktRad(499), FRI_FRAKT_GRANS);
    assert.equal(fraktRad(499.5), FRI_FRAKT_GRANS);
  });

  it("ett okänt pris ger gränsen, aldrig ett löfte", () => {
    for (const p of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) assert.equal(fraktRad(p), FRI_FRAKT_GRANS, String(p));
  });

  it("produktsidan räknar på det valda alternativets pris", () => {
    assert.match(las("components", "productview.tsx"), /\{fraktRad\(currentPriceNum\)\}/);
  });
});

describe("måttsektionen: mm och m blir cm med decimalkomma", () => {
  const soffbord = `<h2>Tekniska specifikationer</h2><ul>
    <li>Mått med skivan nere (längd × bredd × höjd): 1000 × 480 × 405 mm</li>
    <li>Mått med skivan lyft (längd × bredd × höjd): 1000 × 480 × 545 mm</li>
    <li>Material: Massiv furu, MDF och PVC-yta</li><li>Vikt: 16,6 kg</li></ul>`;

  it("soffbordet: 405 mm blir 40,5 cm, vikten och materialet som de står", () => {
    const m = mattUppgifter("Lyftbart soffbord", soffbord);
    assert.deepEqual(m.rader, [
      { etikett: "Längd", varde: "100 cm" },
      { etikett: "Bredd", varde: "48 cm" },
      { etikett: "Höjd", varde: "40,5 cm" },
      { etikett: "Vikt", varde: "16,6 kg" },
      { etikett: "Material", varde: "Massiv furu, MDF och PVC-yta" },
    ]);
    assert.deepEqual(m.skiss, {
      forsta: { etikett: "Längd", text: "100 cm", cm: 100 },
      andra: { etikett: "Bredd", text: "48 cm", cm: 48 },
      hojd: { etikett: "Höjd", text: "40,5 cm", cm: 40.5 },
    });
  });

  it("förklaringen i nyckeln avgör vilket tal som är höjden och vad måtten heter", () => {
    const bdh = mattUppgifter("Skåp", "<ul><li>Mått (B × D × H): 80 × 40 × 180 cm</li></ul>");
    assert.deepEqual(bdh.rader.map((r) => `${r.etikett} ${r.varde}`), ["Bredd 80 cm", "Djup 40 cm", "Höjd 180 cm"]);
    const hbd = mattUppgifter("Skåp", "<ul><li>Mått (höjd × bredd × djup): 180 × 80 × 40 cm</li></ul>");
    assert.deepEqual(hbd.rader.map((r) => `${r.etikett} ${r.varde}`), ["Bredd 80 cm", "Djup 40 cm", "Höjd 180 cm"]);
  });

  it("bokstäver i värdet och meter räknas också om", () => {
    const l = mattUppgifter("Paviljong", "<ul><li>Mått: L245 x B200 x H198 cm</li></ul>");
    assert.deepEqual(l.rader.map((r) => `${r.etikett} ${r.varde}`), ["Längd 245 cm", "Bredd 200 cm", "Höjd 198 cm"]);
    const meter = mattUppgifter("Tält", "<ul><li>Mått: 3 × 3 × 2,6 m</li></ul>");
    assert.deepEqual(meter.rader.map((r) => r.varde), ["300 cm", "300 cm", "260 cm"]);
  });

  it("☠️ förklaringen sist i värdet ger etiketterna, också med enstaka bokstäver (2026-12-07)", () => {
    // Runbooken skriver förklaringen efter talen. Med B × D × H stod det förut
    // "Längd 103 cm, Bredd 43 cm" på garderoben och "Bredd 1,7 cm" på rumsavdelaren.
    const rad = (v: string) => mattUppgifter("Vara", `<ul><li>Mått: ${v}</li></ul>`).rader.map((r) => `${r.etikett} ${r.varde}`);
    assert.deepEqual(rad("103 × 43 × 162,5 cm (b × d × h)"), ["Bredd 103 cm", "Djup 43 cm", "Höjd 162,5 cm"]);
    assert.deepEqual(rad("180 × 1,7 × 180 cm (B × D × H), utfälld"), ["Bredd 180 cm", "Djup 1,7 cm", "Höjd 180 cm"]);
    assert.deepEqual(rad("80 × 35 × 180 cm (bredd × djup × höjd)"), ["Bredd 80 cm", "Djup 35 cm", "Höjd 180 cm"]);
    assert.deepEqual(rad("180 × 60 × 2 cm (H × B × D)"), ["Bredd 60 cm", "Djup 2 cm", "Höjd 180 cm"]);
    assert.deepEqual(rad("40 × 80 × 180 cm (D × B × H)"), ["Bredd 80 cm", "Djup 40 cm", "Höjd 180 cm"]);
    assert.deepEqual(rad("200 × 90 × 45 cm (L × B × H)"), ["Längd 200 cm", "Bredd 90 cm", "Höjd 45 cm"]);
    assert.deepEqual(rad("200 × 60 × 75 cm (längd × djup × höjd)"), ["Längd 200 cm", "Djup 60 cm", "Höjd 75 cm"]);
    assert.deepEqual(rad("120 × 79 cm (bredd × höjd)"), ["Bredd 120 cm", "Höjd 79 cm"]);
    // Utan förklaring som förut, och en parentes utan × är ingen förklaring.
    assert.deepEqual(rad("90 × 60 × 75 cm"), ["Längd 90 cm", "Bredd 60 cm", "Höjd 75 cm"]);
    assert.deepEqual(rad("90 × 60 × 75 cm (ca)"), ["Längd 90 cm", "Bredd 60 cm", "Höjd 75 cm"]);
  });

  it("materialet börjar med stor bokstav, och bara en gemen först ändras (Leonard 2026-12-07)", () => {
    const mat = (v: string) => mattUppgifter("Vara", `<ul><li>Material: ${v}</li></ul>`).rader.find((r) => r.etikett === "Material")?.varde;
    assert.equal(mat("fiberduk, plast och stålrör"), "Fiberduk, plast och stålrör");
    assert.equal(mat("återvunnen plast."), "Återvunnen plast");
    assert.equal(mat("MDF och stål"), "MDF och stål");
    assert.equal(mat("100 % polyester"), "100 % polyester");
  });

  it("separata rader, och ett spann blir från–till", () => {
    const m = mattUppgifter("Pall", "<ul><li>Bredd: 60 cm</li><li>Djup: 30 cm</li><li>Höjd: 450–600 mm</li></ul>");
    assert.deepEqual(m.rader.map((r) => `${r.etikett} ${r.varde}`), ["Bredd 60 cm", "Djup 30 cm", "Höjd 45–60 cm"]);
    assert.equal(m.skiss?.hojd.text, "45–60 cm");
    assert.equal(m.skiss?.hojd.cm, 52.5, "spannets mittvärde, för bildens proportioner");
  });

  it("☠️ flera storlekar i samma värde: inga mått alls, hellre än fel", () => {
    assert.deepEqual(mattUppgifter("Set", "<ul><li>Mått: S 50 × 40 cm, M 60 × 50 cm</li></ul>").rader, []);
  });

  it("☠️ kartongens mått räknas inte som varans", () => {
    const m = mattUppgifter("Byrå", "<ul><li>Mått förpackning: 100 × 50 × 20 cm</li><li>Vikt: 12 kg</li></ul>");
    assert.deepEqual(m.rader, [{ etikett: "Vikt", varde: "12 kg" }]);
    assert.equal(m.skiss, null);
  });

  it("skissen kräver alla tre måtten", () => {
    const tva = mattUppgifter("Matta", "<ul><li>Längd: 200 cm</li><li>Bredd: 140 cm</li></ul>");
    assert.equal(tva.skiss, null);
    assert.equal(tva.rader.length, 2);
    assert.deepEqual(mattUppgifter("Vara", "<p>Ingen specifikation.</p>"), { skiss: null, rader: [] });
  });

  it("cmText skriver decimalkomma och tankstreck", () => {
    assert.equal(cmText(40.5), "40,5 cm");
    assert.equal(cmText([40.5, 54.5]), "40,5–54,5 cm");
    assert.equal(cmText(100), "100 cm");
  });

  it("☠️ val som gäller storlek döljer sektionen: måtten gäller då bara ett val", () => {
    assert.equal(harMattVal(["Färg"], ["Svart", "Vit"]), false);
    assert.equal(harMattVal(["Storlek"], ["S", "M"]), true);
    assert.equal(harMattVal(["Variant"], ["120 × 60 cm", "140 × 70 cm"]), true);
    assert.equal(harMattVal(["Längd"], ["Kort"]), true);
    const sida = las("app", "produkt", "[slug]", "page.tsx");
    assert.match(sida, /const matt = mattVal \? null : mattUppgifter\(p\.name, p\.descriptionHtml \|\| "", specLines\);/);
  });
});

describe("fördelningen per betyg räknas på alla omdömen", () => {
  it("antal per betyg 5 till 1", () => {
    assert.deepEqual(betygsFordelning([5, 5, 4]), [2, 1, 0, 0, 0]);
    assert.deepEqual(betygsFordelning([]), [0, 0, 0, 0, 0]);
    assert.deepEqual(betygsFordelning([1, 2, 3, 4, 5, 5]), [2, 1, 1, 1, 1]);
  });

  it("samma avrundning och klämning som snittet i lib/reviews.ts", () => {
    assert.deepEqual(betygsFordelning([4.6, 0, 7, Number.NaN]), [4, 0, 0, 0, 0]);
    assert.deepEqual(betygsFordelning([4.6]), [1, 0, 0, 0, 0]);
    assert.deepEqual(betygsFordelning([0]), [1, 0, 0, 0, 0], "0 räknas som 5 (|| 5)");
    assert.deepEqual(betygsFordelning([7]), [1, 0, 0, 0, 0]);
    assert.deepEqual(betygsFordelning([-3]), [0, 0, 0, 0, 1]);
  });

  it("staplarnas längd", () => {
    assert.equal(stapelProcent(2, 3), 67);
    assert.equal(stapelProcent(0, 3), 0);
    assert.equal(stapelProcent(1, 0), 0);
  });

  it("☠️ recensionerna räknar på hela listan, inte de som visas", () => {
    const rec = las("components", "ProductReviews.tsx");
    assert.match(rec, /betygsFordelning\(reviews\.map\(\(r\) => r\.rating\)\)/);
    assert.match(rec, /stapelProcent\(antal, reviews\.length\)/);
    assert.doesNotMatch(rec, /betygsFordelning\(shown/);
  });
});

describe("Om produkten: första stycket syns, resten bakom Läs mer", () => {
  it("delar efter första stycket på toppnivå", () => {
    assert.deepEqual(delaBeskrivning("<p>Ett.</p><h3>Rubrik</h3><p>Två.</p>"), { forsta: "<p>Ett.</p>", resten: "<h3>Rubrik</h3><p>Två.</p>" });
    assert.deepEqual(delaBeskrivning("<h3>R</h3><p>Ett.</p><ul><li>a</li></ul>"), { forsta: "<h3>R</h3><p>Ett.</p>", resten: "<ul><li>a</li></ul>" });
  });

  it("☠️ delar aldrig inne i en lista eller ett block", () => {
    const html = "<ul><li><p>I listan.</p></li></ul><p>Ute.</p><p>Sist.</p>";
    assert.deepEqual(delaBeskrivning(html), { forsta: "<ul><li><p>I listan.</p></li></ul><p>Ute.</p>", resten: "<p>Sist.</p>" });
  });

  it("bara ett stycke, eller ingen text efter: ingen Läs mer", () => {
    assert.deepEqual(delaBeskrivning("<p>Bara ett.</p>"), { forsta: "<p>Bara ett.</p>", resten: "" });
    assert.deepEqual(delaBeskrivning("<p>Ett.</p><p>&nbsp;</p>"), { forsta: "<p>Ett.</p><p>&nbsp;</p>", resten: "" });
    assert.deepEqual(delaBeskrivning(""), { forsta: "", resten: "" });
  });

  it("☠️ ingen text tas bort: första delen och resten är hela beskrivningen", () => {
    const html = "<p>Ett.</p><h3>Två</h3><p>Tre <a href=\"/produkt/x\">länk</a>.</p><h3>Egenskaper</h3><ul><li>A</li></ul>";
    const { forsta, resten } = delaBeskrivning(html);
    assert.equal(forsta + resten, html);
  });

  it("rubriken heter Om produkten och resten står i HTML:en, dold med hidden", () => {
    const vy = las("components", "productview.tsx");
    assert.match(vy, /<h2>Om produkten<\/h2>/);
    assert.doesNotMatch(vy, /<h2>Beskrivning<\/h2>/);
    assert.match(vy, /hidden=\{!helaBeskrivningen\}/);
    assert.match(vy, /dangerouslySetInnerHTML=\{\{ __html: hartHtml\(beskrivning\.resten\) \}\}/);
    assert.match(vy, /aria-controls="pdp-om-resten"/);
    // Måtten står före beskrivningen.
    assert.ok(vy.indexOf("<MattSektion") > -1 && vy.indexOf("<MattSektion") < vy.indexOf("<h2>Om produkten</h2>"));
  });

  it("☠️ Visa mindre fäller ihop texten och ställer Om produkten under sidhuvudet (Leonard 2026-12-07)", () => {
    const vy = las("components", "productview.tsx");
    // Knappen finns bara när texten är utfälld, under den, och styr samma ruta.
    assert.match(vy, /\{helaBeskrivningen && \(\s*<button\s+type="button"\s+className="pdp-las-mer"\s+aria-expanded=\{true\}\s+aria-controls="pdp-om-resten"/);
    assert.match(vy, /fallIhop\.current = true;\s*setHelaBeskrivningen\(false\);\s*\}\}\s*>\s*Visa mindre/);
    const knapp = vy.search(/>\s*Visa mindre\s*<\/button>/);
    assert.ok(knapp > -1 && vy.indexOf('id="pdp-om-resten"') < knapp, "knappen står under den utfällda texten");
    // Före nästa bild (useLayoutEffect), och bara om rubriken hamnat ovanför sidhuvudet.
    assert.match(vy, /useLayoutEffect\(\(\) => \{\s*if \(helaBeskrivningen \|\| !fallIhop\.current\) return;/);
    assert.match(vy, /const huvud = document\.querySelector\("header"\)\?\.getBoundingClientRect\(\)\.height \?\? 0;\s*const topp = sek\.getBoundingClientRect\(\)\.top;\s*if \(topp < huvud\) rullaDirekt\(scrollY \+ topp - huvud - 16\);/);
    assert.match(vy, /lasMerRef\.current\?\.focus\(\{ preventScroll: true \}\);/);
    assert.match(vy, /<div className="pdp-section pdp-om" ref=\{omRef\}>/);
    assert.match(vy, /ref=\{lasMerRef\}\s+type="button"\s+className="pdp-las-mer"\s+aria-expanded=\{false\}/);
  });
});

describe("nyckelfakta: de fyra första punkterna under Egenskaper, ordagrant", () => {
  it("h2-rubrik, högst fyra punkter, taggar bort och tecken avkodade", () => {
    const html = "<h2>Egenskaper</h2><ul><li>Ett &amp; två</li><li><strong>Tre</strong> fyra</li><li>Fem</li><li>Sex</li><li>Sju</li></ul>";
    assert.deepEqual(forstaEgenskaper(html), ["Ett & två", "Tre fyra", "Fem", "Sex"]);
  });

  it("fet rubrik i ett stycke räknas också", () => {
    assert.deepEqual(forstaEgenskaper("<p><strong>Egenskaper:</strong></p><ul><li>A</li><li>B</li></ul>"), ["A", "B"]);
  });

  it("☠️ ingen rubrik eller ingen lista före nästa rubrik: ingen ruta", () => {
    assert.deepEqual(forstaEgenskaper("<ul><li>A</li></ul>"), []);
    assert.deepEqual(forstaEgenskaper("<h2>Egenskaper</h2><p>Text.</p><h2>Annat</h2><ul><li>A</li></ul>"), []);
    assert.deepEqual(forstaEgenskaper(""), []);
  });

  it("☠️ Wix-redigerarens fetstil (span med font-weight) räknas som rubrik: 6 av 150 sidor saknade rutan", () => {
    // Som paviljongen på www 2026-12-07: rubriken och punkternas början i fet stil via style.
    const html =
      '<p>Inledning.</p><p><span style="font-weight: 700">Egenskaper</span></p><ul>' +
      '<li><p><span style="font-weight: 700">3 × 3 meter</span> – gott om plats.</p></li>' +
      '<li><p><span style="font-weight: 700">Stålstomme</span> – stabil.</p></li></ul>';
    assert.deepEqual(forstaEgenskaper(html), ["3 × 3 meter – gott om plats.", "Stålstomme – stabil."]);
    assert.deepEqual(forstaEgenskaper('<p><span style="font-weight:bold">Egenskaper:</span></p><ul><li>A</li></ul>'), ["A"]);
    assert.deepEqual(forstaEgenskaper('<p><span style="color: #000"><span style="font-weight: 600">Egenskaper</span></span></p><ul><li>A</li></ul>'), ["A"]);
    assert.deepEqual(forstaEgenskaper("<h5>Egenskaper</h5><ul><li>A</li></ul>"), ["A"]);
    // Inte fet: inget rubrikstycke.
    assert.deepEqual(forstaEgenskaper('<p><span style="color: red">Egenskaper</span></p><ul><li>A</li></ul>'), []);
    assert.deepEqual(forstaEgenskaper('<p><span style="font-weight: 400">Egenskaper</span></p><ul><li>A</li></ul>'), []);
  });

  it("☠️ listan måste stå före nästa rubrik, också en rubrik i form av ett fetstilat stycke", () => {
    // Rubriken utan egen lista: listan under nästa rubrik är inte varans egenskaper.
    const span = '<p><span style="font-weight: 700">Egenskaper</span></p><p>Text.</p><p><span style="font-weight: 700">I förpackningen</span></p><ul><li>Skruvar</li></ul>';
    assert.deepEqual(forstaEgenskaper(span), []);
    assert.deepEqual(forstaEgenskaper("<h3>Egenskaper</h3><p>Text.</p><p><strong>I förpackningen</strong></p><ul><li>Skruvar</li></ul>"), []);
    assert.deepEqual(forstaEgenskaper("<h3>Egenskaper</h3><p>Text.</p><h5>I förpackningen</h5><ul><li>Skruvar</li></ul>"), []);
    // Fetstilade stycken inne i listan bryter den inte.
    assert.deepEqual(forstaEgenskaper("<h3>Egenskaper</h3><ul><li><p><strong>Robust</strong></p></li><li>B</li></ul>"), ["Robust", "B"]);
    // Ett vanligt stycke mellan rubriken och listan går bra, som förut.
    assert.deepEqual(forstaEgenskaper("<h3>Egenskaper</h3><p>Det här får du:</p><ul><li>A</li></ul>"), ["A"]);
  });

  it("rutan står mellan Klarna-raden och köpknappen och syns bara med punkter", () => {
    const vy = las("components", "productview.tsx");
    const klarna = vy.indexOf("<KlarnaOSM");
    const ruta = vy.indexOf('className="pdp-nyckel"');
    const kop = vy.indexOf('className="buy"');
    assert.ok(klarna > -1 && klarna < ruta && ruta < kop);
    assert.match(vy, /\{nyckelfakta\.length > 0 && \(/);
    assert.match(las("app", "produkt", "[slug]", "page.tsx"), /const nyckelfakta = forstaEgenskaper\(p\.descriptionHtml \|\| ""\);/);
  });
});

describe("produktsidans övriga ändringar", () => {
  const vy = las("components", "productview.tsx");
  const css = las("app", "globals.css");

  it("raden Fyndplats ovanför namnet är borta", () => {
    assert.doesNotMatch(vy, /<div className="eyebrow"[^>]*>Fyndplats<\/div>\s*<h1>/);
  });

  it("☠️ antalväljaren är borta och köpknappen lägger alltid en", () => {
    assert.doesNotMatch(vy, /pdp-qty|qstep|setQty/);
    assert.match(vy, /await add\(productId, variantId \|\| undefined, 1, \{/);
  });

  it("ordinarie pris svart, reapriset som förut", () => {
    assert.match(vy, /className=\{ordinarie > 0 \? "pdp-price pdp-price-rea" : "pdp-price"\}/);
    assert.match(css, /\.pdp-price\{[^}]*color:var\(--ink\)/);
    assert.match(css, /\.pdp-price\.pdp-price-rea\{color:var\(--brand\)\}/);
  });

  it("Spara bredvid hjärtat, med ordet i knappens namn", () => {
    assert.match(vy, /<FavoritKnapp[\s\S]{0,400}?medText\s*\/>/);
    const ws = las("components", "wishlist.tsx");
    assert.match(ws, /aria-label=\{medText \? "Spara i favoriter" : h\.text\}/);
    assert.match(ws, /<span className="fav-text" aria-hidden="true">Spara<\/span>/);
    // GoWish står kvar bredvid.
    assert.match(vy, /\{inStock && <GowishKnapp slug=\{slug\} \/>\}/);
  });

  it("räknaren 1 / 6 på huvudbilden, bara med fler än en bild", () => {
    const g = las("components", "gallery.tsx");
    assert.match(g, /\{imgs\.length > 1 && \(?\s*<span className="gmain-rakn" aria-hidden data-text=\{`\$\{active \+ 1\} \/ \$\{imgs\.length\}`\} \/>/);
    assert.match(css, /\.gmain-rakn\{position:absolute;right:10px;bottom:10px;/);
  });

  it("☠️ Föregående/Nästa står ovanför bilden på mobilen, inte under köpdelen", () => {
    const mobil = css.slice(css.indexOf("/* ── Mobil: produkten först"), css.indexOf("/* cart */"));
    assert.doesNotMatch(mobil, /\.pbrowse\{order:/);
    assert.match(mobil, /\.pdp-sida>\.pbrowse\{margin:0 0 4px;padding:0 0 10px\}/);
    const sida = las("app", "produkt", "[slug]", "page.tsx");
    assert.ok(sida.indexOf("<ProductBrowse") < sida.indexOf("<ProductView"));
  });

  it("☠️ hela namnet finns kvar i rubriken, JSON-LD och brödsmulan", () => {
    assert.match(vy, /<h1><NamnText text=\{name\} \/><\/h1>/);
    const sida = las("app", "produkt", "[slug]", "page.tsx");
    assert.match(sida, /name: p\.name,/);
    assert.match(sida, /position: breadcrumbItems\.length \+ 1, name: p\.name/);
  });

  it("luckan ovanför recensionerna på telefonen: ingen andra linje och 16 px i stället för 48 (Leonard 2026-12-07)", () => {
    assert.match(css, /\.revsec\{padding:48px 0;border-top:1px solid var\(--line\)\}/, "datorn som förut");
    assert.match(css, /@media\(max-width:760px\)\{\.revsec\{border-top:0;padding-top:16px\}\}/);
  });
});

describe("sidfoten på mobilen", () => {
  const sidfot = las("components", "site.tsx");
  const css = las("app", "globals.css");

  it("fyra stora hjälpknappar till rätt sidor", () => {
    const nav = sidfot.slice(sidfot.indexOf('<nav className="fhjalp"'), sidfot.indexOf("</nav>"));
    const lankar = [...nav.matchAll(/<a className="fhjalp-knapp" href="([^"]+)">[\s\S]*?<\/svg>\s*([^<]+?)\s*<\/a>/g)].map((m) => `${m[1]} ${m[2]}`);
    assert.deepEqual(lankar, ["/sparning Spåra paket", "/returer Returer &amp; ångerrätt", "/kontaktaoss Kontakta oss", "/vanliga-fragor Vanliga frågor"]);
  });

  it("☠️ alla länkar från förut finns kvar i HTML:en", () => {
    for (const href of [
      "/butik", "/fyndauktion", "/omoss", "/omdomen", "/blogg", "/vanliga-fragor", "/returer", "/angra-kop",
      "/eu-lager-garanti", "/kopvillkor", "/sparning", "/kontaktaoss", "/kundtjanst", "mailto:info@fyndplats.com",
      "tel:+46736630990", "/sekretesspolicy", "/vara-butikspolicyer",
    ]) assert.ok(sidfot.includes(`href="${href}"`), href);
    assert.match(sidfot, /<KontoFotLank \/><ForetagFotLank \/>/);
    assert.match(sidfot, /<CookieSettingsLink \/>\s*<TillToppenLank \/>/);
  });

  it("☠️ datorn som förut: knapparna dolda, spalten med alla länkar", () => {
    assert.match(css, /\.fhjalp,\.fhead-mobil,\.fkontakt-ikon\{display:none\}/);
    const mobil = css.slice(css.indexOf("/* ── Sidfoten på mobilen"));
    assert.match(mobil, /^[\s\S]*?@media\(max-width:760px\)\{/);
    assert.match(mobil, /\.fcol-hjalp \.fhjalp-dubbel\{display:none\}/);
    assert.match(mobil, /\.fhjalp-knapp\{[^}]*min-height:60px;[^}]*border-radius:14px;/);
  });

  it("Mer hjälp och Kontakt på mobilen, och vänsterställt", () => {
    assert.match(sidfot, /<span className="fhead-mobil">Mer hjälp<\/span>/);
    assert.match(sidfot, /<span className="fhead-mobil">Kontakt<\/span>/);
    const mobil = css.slice(css.indexOf("/* ── Sidfoten på mobilen"));
    assert.match(mobil, /grid-template-areas:"brand brand" "hjalp hjalp" "handla mer" "handla kontakt" "betala betala"/);
    assert.match(mobil, /\.fpay \.paymarks\{justify-content:flex-start\}/);
    assert.match(mobil, /\.fbar\{text-align:left;/);
  });
});

describe("upp-pilen göms över de fällbara raderna (Leonard 2026-12-07)", () => {
  it("bevakningens ruta är knappens egen ruta", () => {
    // iPhone 13: 44 px knapp 16 px från höger och 84 px upp.
    assert.equal(knappensRuta(16, 84, 44, 44, 390, 664), "-536px -16px -84px -330px");
    // Dator: 48 px knapp 22 px från höger och 26 px upp.
    assert.equal(knappensRuta(22, 26, 48, 48, 1440, 900), "-826px -22px -26px -1370px");
  });

  it("knappen bevakar sidans <summary>-rader och får klassen over-rad", () => {
    const knapp = las("components", "backtotop.tsx");
    assert.match(knapp, /const rader = document\.getElementsByTagName\("summary"\);/);
    assert.match(knapp, /knappensRuta\(parseFloat\(stil\.right\) \|\| 0, parseFloat\(stil\.bottom\) \|\| 0, bredd, hojd, vy\.clientWidth, vy\.clientHeight\)/);
    assert.match(knapp, /setOverRad\(under\.size > 0\);/);
    assert.match(knapp, /\$\{overRad \? " over-rad" : ""\}/);
    // Sidbyten byter raderna medan knappen står kvar: rullningen bygger om bevakningen.
    assert.match(knapp, /window\.addEventListener\("scroll", folj, \{ passive: true \}\);/);
  });

  it("over-rad gömmer knappen som vid sidfoten, och står efter .show så att den vinner", () => {
    const css = las("app", "globals.css");
    const dold = css.indexOf(".backtotop.over-rad{opacity:0;visibility:hidden;transform:translateY(12px)}");
    assert.ok(dold > 0, "regeln saknas");
    assert.ok(dold > css.indexOf(".backtotop.show{"), "over-rad måste stå efter .show");
  });
});
