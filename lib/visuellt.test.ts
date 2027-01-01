// Det ögat ser: fel som bara syns i en webbläsare, fastspikade i stilmallen.
//
// Leonard 2027-01-01: "Gör audit att allt är visuellt perfekt". 55 sidor och 25 öppna lägen
// lästes i telefon, surfplatta och dator. Varje prov här är ett fel som syntes då.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const las = (fil: string) => readFileSync(join(import.meta.dirname, "..", fil), "utf8").replace(/\/\*[\s\S]*?\*\//g, (k) => k.replace(/[^\n]/g, ""));
const CSS = las("app/globals.css");

/** Värdet som gäller sist i filen för exakt den här väljaren, utanför och innanför @media. */
function gallerSist(valjare: string, egenskap: string): { varde: string; plats: number }[] {
  const ut: { varde: string; plats: number }[] = [];
  for (const m of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].split(",").map((v) => v.trim()).includes(valjare)) continue;
    const e = m[2].match(new RegExp(`(?:^|;)\\s*${egenskap}\\s*:\\s*([^;]+)`));
    if (e) ut.push({ varde: e[1].trim(), plats: m.index });
  }
  return ut;
}

test("☠️ bildvisningens räknare ligger inte på texten under den", () => {
  // `.lb-count{bottom:46px}` för telefonen stod FÖRE grundregeln med 22px, och samma
  // väljare längre ner vinner. "7 / 17" låg mitt på "Nyp för att zooma".
  const regler = gallerSist(".lb-count", "bottom");
  assert.equal(regler.at(-1)?.varde, "46px", `sist i filen gäller ${regler.at(-1)?.varde}`);
});

/** Varje regel i en stilmall: raden, @media-villkoret den står i (tomt = alltid), väljaren och innehållet. */
function regler(fil: string): { nr: number; rad: number; media: string; valjare: string[]; egenskaper: Map<string, string> }[] {
  const css = las(fil);
  const ut: ReturnType<typeof regler> = [];
  const stack: string[] = [];
  let text = "";
  let borjan = 0;
  for (let i = 0; i < css.length; i++) {
    const t = css[i];
    if (t === "{") {
      stack.push(text.trim());
      text = "";
      borjan = i;
    } else if (t === "}") {
      const huvud = stack.pop() ?? "";
      if (huvud && !huvud.startsWith("@") && !stack.some((s) => s.startsWith("@keyframes"))) {
        const egenskaper = new Map<string, string>();
        for (const e of text.split(/;(?![^(]*\))/)) {
          const k = e.indexOf(":");
          if (k > 0) egenskaper.set(e.slice(0, k).trim(), e.slice(k + 1).trim());
        }
        ut.push({
          nr: ut.length,
          rad: css.slice(0, borjan).split("\n").length,
          media: stack.filter((s) => /^@(media|container|supports)/.test(s)).join(" "),
          valjare: huvud.split(",").map((v) => v.replace(/\s+/g, " ").trim()),
          egenskaper,
        });
      }
      text = "";
    } else if (t === ";" && !stack.length) text = "";
    else text += t;
  }
  return ut;
}

/** `margin` längre ner nollar också `margin-bottom` i en @media-regel ovanför. */
const DELAR: Record<string, string[]> = {
  margin: ["margin-top", "margin-right", "margin-bottom", "margin-left"],
  padding: ["padding-top", "padding-right", "padding-bottom", "padding-left"],
  inset: ["top", "right", "bottom", "left"],
  overflow: ["overflow-x", "overflow-y"],
  gap: ["row-gap", "column-gap"],
};

test("☠️ en regel för telefonen står efter regeln den ändrar", () => {
  // Samma väljare väger lika, och då vinner den som står sist. En @media-regel före sin
  // grundregel gäller aldrig, och det syns inte i koden. Fem sådana fanns 2027-01-01:
  // räknaren i bildvisningen, sökförslagens höjd, variantvalens bredd och två i kassan.
  const doda: string[] = [];
  for (const fil of ["app/globals.css", "app/startsida.css", "app/butik/butik.css", "app/kassa/kassa.module.css", "app/konto/konto.module.css"]) {
    const alla = regler(fil);
    const grund = new Map<string, { nr: number; rad: number; varde: string }[]>();
    for (const r of alla.filter((r) => !r.media)) {
      for (const v of r.valjare) {
        for (const [k, varde] of r.egenskaper) {
          if (varde.includes("!important")) continue;
          for (const e of [k, ...(DELAR[k] ?? [])]) grund.set(`${v}|${e}`, [...(grund.get(`${v}|${e}`) ?? []), { nr: r.nr, rad: r.rad, varde }]);
        }
      }
    }
    for (const r of alla.filter((r) => r.media)) {
      for (const v of r.valjare) {
        for (const [k, varde] of r.egenskaper) {
          if (varde.includes("!important")) continue;
          const sen = (grund.get(`${v}|${k}`) ?? []).filter((g) => g.nr > r.nr).at(-1);
          if (sen && sen.varde !== varde) doda.push(`${fil}:${r.rad} ${v}{${k}:${varde}} gäller aldrig, rad ${sen.rad} säger ${sen.varde}`);
        }
      }
    }
  }
  assert.deepEqual(doda, []);
});

test("brödsmulorna har samma avstånd på varje sida, och börjar där rubriken börjar", () => {
  // Tre uppsättningar regler: "Hem / Butik / Rea", "Hem / Butik  / Möbler" och
  // "Hem /   Möbler /   Under 1000 kr", och de två sista började 2 och 8 px in.
  for (const v of [".crumbs", ".butik-crumbs"]) {
    assert.ok(gallerSist(v, "display").some((r) => r.varde === "flex"), `${v} är inte en rad`);
    assert.ok(gallerSist(v, "gap").concat(gallerSist(v, "column-gap")).some((r) => /\b8px$/.test(r.varde)), `${v} har inte 8 px mellan leden`);
    assert.match(gallerSist(`${v} a`, "margin").at(-1)?.varde ?? "", /-2px/, `${v} a: länkens luft flyttar in texten`);
  }
  assert.deepEqual(gallerSist(".crumbs span", "margin").map((r) => r.varde), [], "avdelaren har egen luft ovanpå radens");
  assert.doesNotMatch(CSS, /\.prog-hero \.crumbs ?>? ?span/, "samlingssidorna har egna regler");
});

test("en överrubrik till vänster har strecket efter, inte på båda sidor", () => {
  // "—— FORMULÄR ——" över en vänsterställd rubrik. Två streck hör till en mittad.
  assert.equal(gallerSist(".eyebrow::before", "display").at(-1)?.varde, "none");
  for (const mittad of [".sechead .eyebrow::before", ".pagehero .eyebrow::before"]) assert.equal(gallerSist(mittad, "display").at(-1)?.varde, "block", mittad);
});

test("överrubrikens streck ritas av stilen, aldrig med ett skrivet tecken", () => {
  // "─ Nyhetsbrev" stod mittat med streck på bara den ena sidan.
  const kod = las("components/newsletter.tsx");
  assert.match(kod, /<div className="eyebrow nl-eyebrow">Nyhetsbrev<\/div>/);
  assert.match(CSS, /\.nl-eyebrow::before\{display:block\}/);
  for (const fil of ["app/konto/page.tsx", "app/konto/mina-sidor.tsx", "app/konto/foretagssida.tsx", "app/offert/[id]/page.tsx"]) assert.match(las(fil), /className="eyebrow"/, fil);
});

test("varusidans rubriker har samma storlek hela vägen ner", () => {
  // "Kundrecensioner" och "Liknande produkter" stod i 28 px och "Utforska fler avdelningar" i 22.
  const storlek = gallerSist(".prog-h2", "font-size").at(-1)?.varde;
  assert.ok(storlek);
  for (const v of [".relsec .sechead h2", ".revsec .sechead h2"]) assert.equal(gallerSist(v, "font-size").at(-1)?.varde, storlek, v);
});

test("köpspalten på en bred telefon: bevakningsrutan är lika bred som resten", () => {
  assert.deepEqual(gallerSist(".restock-box", "max-width"), []);
});

test("en sida som slutar med en färgad ruta går rakt över i sidfoten", () => {
  // /sparning och /kontaktaoss hade 64 px vitt mellan den ljusa rutan och den svarta foten.
  assert.match(CSS, /main:has\(\.om-slut\)\+footer,main:has\(\.sist-band\)\+footer\{margin-top:0\}/);
  for (const fil of ["app/sparning/page.tsx", "app/kontaktaoss/page.tsx"]) assert.match(las(fil), /`om-sektion sist-band \$\{s\.\w+\}`/, fil);
});

test("korten på retursidorna har samma streck som stegen bredvid", () => {
  for (const fil of ["app/returer/returer.module.css", "app/angra-kop/angra-kop.module.css"]) {
    const css = las(fil);
    assert.doesNotMatch(css, /border-top:\s*3px/, fil);
    assert.match(css, /\.period::before \{[^}]*height: 3px;[^}]*background: var\(--brand\)/, fil);
  }
});

test("textsidorna håller ihop tal, belopp och enheter", () => {
  // "5 / 000 kr", "3– / 6 arbetsdagar" och "+46 73 663 / 09 90" bröts mellan två rader.
  for (const fil of [
    "app/returer/page.tsx", "app/angra-kop/page.tsx", "app/kopvillkor/page.tsx", "app/vanliga-fragor/page.tsx", "app/kundtjanst/page.tsx",
    "app/omoss/page.tsx", "app/sparning/page.tsx", "app/eu-lager-garanti/page.tsx", "app/kontaktaoss/page.tsx", "app/villkor/foretag/page.tsx",
    "app/vara-butikspolicyer/page.tsx", "app/sekretesspolicy/page.tsx", "app/omdomen/page.tsx", "app/butik/page.tsx", "app/rea/page.tsx",
    "app/kopguider/[type]/page.tsx", "app/for-dig-som/[interest]/page.tsx", "app/fyndauktion/page.tsx", "components/price-hub-page.tsx",
    "components/price-tier-page.tsx", "components/programmatic.tsx",
  ]) assert.match(las(fil), /return hartNod\(/, fil);
  assert.match(las("app/blogg/[slug]/page.tsx"), /__html: hartHtml\(html\)/);
  assert.match(las("components/product-index.tsx"), /__html: hartHtml\(indexHtml\(groups\)\)/);
  assert.equal(las("components/productview.tsx").match(/__html: hartHtml\(/g)?.length, 3);
});

test("en rubrik med egen storlek har rubriktypsnittet, utom i köpspalten och kassan", () => {
  // "Vårt löfte" och "Kontakt" stod i brödtextens typsnitt på sidor där alla andra var serif.
  for (const fil of ["app/eu-lager-garanti/eu-lager-garanti.module.css", "app/kundtjanst/kundtjanst.module.css"])
    for (const m of las(fil).matchAll(/([^{}]*\bh2)\s*\{([^}]*font-size[^}]*)\}/g)) assert.match(m[2], /font-family:\s*var\(--font-display\)/, `${fil} ${m[1].trim()}`);
});

test("alla paneler har samma rubrik och samma kryss", () => {
  // Filter och Alla kategorier hade serif, korgen, favoriterna och menyn inte. Krysset var ett
  // tecken i tre av dem (ritat av telefonens eget symboltypsnitt) och en inringad ikon i en.
  const paneler = ["components/cart.tsx", "components/favoriter-lada.tsx", "components/categorydropdown-client.tsx", "components/shopbrowser.tsx", "components/mobilenav.tsx"];
  for (const fil of paneler) {
    const kod = las(fil);
    assert.match(kod, /import \{ Kryss \} from "\.\/kryss";/, fil);
    assert.match(kod, /className="panel-kryss"[^>]*(?:>|=>)[\s\S]{0,120}<Kryss \/>/, fil);
  }
  for (const fil of [...paneler, "components/gallery.tsx"]) assert.doesNotMatch(las(fil).replace(/^\s*\/\/.*$/gm, ""), />\s*✕\s*</, fil);
  for (const v of [".panel-titel", ".catdrop-panel-head"]) assert.deepEqual(gallerSist(v, "font-family"), [], v);
  assert.equal(gallerSist(".panel-titel", "font-size").at(-1)?.varde, gallerSist(".drawer-head", "font-size").at(-1)?.varde);
  assert.equal(gallerSist(".catdrop-panel-head", "font-size").at(-1)?.varde, gallerSist(".drawer-head", "font-size").at(-1)?.varde);
});

test("Lägg i varukorgen har samma färg överallt", () => {
  // I favoriterna var knappen svart.
  assert.equal(gallerSist(".fav-kop", "background")[0]?.varde, gallerSist(".buy", "background")[0]?.varde);
});

test("köpraden är lika bred som rutorna under den", () => {
  // Knappen stannade vid 340 px, så raden slutade 35 px före leveransrutan på datorn.
  assert.equal(gallerSist(".buy-rad .buy", "max-width")[0]?.varde, "none");
});
