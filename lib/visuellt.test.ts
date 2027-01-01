// Det ögat ser: fel som bara syns i en webbläsare, fastspikade i stilmallen.
//
// Leonard 2027-01-01: "Gör audit att allt är visuellt perfekt". 55 sidor och 25 öppna lägen
// lästes i telefon, surfplatta och dator. Varje prov här är ett fel som syntes då.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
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
  // På en låg skärm är texten borta, och där står räknaren på 9 px (provet om bildvisningen längre ner).
  const regler = gallerSist(".lb-count", "bottom").filter((r) => r.varde !== "9px");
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
  assert.equal(las("components/productview.tsx").match(/__html: (?:flikRubriker\()?hartHtml\(/g)?.length, 3);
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

test("en hopfälld fråga har samma tecken överallt: + stängd och − öppen", () => {
  // Öppen fråga visade "×" på infosidorna, "–" i köpguiderna och "−" på varusidan.
  const delad = CSS.match(/\.faq summary::after,\.om-fragor summary::after,\.pdp-flik summary::after\{([^}]*)\}/)?.[1] ?? "";
  assert.match(delad, /content:"\+"/);
  assert.match(delad, /color:var\(--brand\)/);
  assert.match(CSS, /\.faq details\[open\] summary::after,\.om-fragor details\[open\] summary::after,\.pdp-flik\[open\] summary::after\{content:"−"\}/);
  for (const fil of ["app/globals.css", "app/sparning/sparning.module.css"]) assert.doesNotMatch(las(fil), /\[open\] summary::after\s*\{[^}]*rotate\(45deg\)/, fil);
  assert.match(las("app/sparning/page.tsx"), /<div className=\{?[`"]om-fragor/);
});

test("köpguiden: samma luft ovanför och under frågorna", () => {
  // 160 px ovanför "Vanliga frågor" och 16 px under, innan "Fortsätt utforska".
  assert.equal(gallerSist(".prog-faq-sec", "padding-top").at(-1)?.varde, gallerSist(".prog-links-sec", "padding-top").at(-1)?.varde);
  assert.deepEqual(gallerSist(".prog-faq-sec", "padding-bottom"), []);
});

test("fakta i siffror skrivs likadant på alla infosidor", () => {
  // "24 h" på en sida och "24 timmar" på en annan, "3–6" med och utan arbetsdagar.
  for (const fil of ["app/vanliga-fragor/page.tsx", "app/kopvillkor/page.tsx", "app/kundtjanst/page.tsx"]) {
    assert.match(las(fil), /<small> arbetsdagar<\/small><\/b>\s*<span>Normal leveranstid<\/span>/, fil);
    assert.doesNotMatch(las(fil), /<b>24 h<\/b>/, fil);
  }
});

/** Kod utan kommentarer, så att ett tecken i en förklaring inte räknas som text på sidan. */
const utanKommentarer = (fil: string) => las(fil).replace(/(^|[\s;,{(])\/\/[^\n]*/g, "$1");
/** Allt kunden läser: sidorna, delarna och mejlen. Panelen och rutterna är inte kundens. */
const kundfiler = (mapp: string): string[] =>
  readdirSync(join(import.meta.dirname, "..", mapp), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".tsx") && !/(^|[\\/])(admin|api)[\\/]/.test(f))
    .map((f) => `${mapp}/${f}`);

test("tankstrecket är kort och citattecknen svenska i all text kunden läser", () => {
  // "—" på retursidorna, i guiderna och i mejlen, "–" på resten. “soffa” i sökningen och
  // "de minimis" om tullen, medan offerten hade ”…”.
  const BARA_FOR_OSS = new Set(["components/klarna-osm.tsx", "components/admin-rerun-button.tsx"]);
  const texter = ["abandoned-cart", "category-content", "rea", "retur-policy", "seo", "seo/programmatic-templates"].map((f) => `lib/${f}.ts`);
  const fel: string[] = [];
  for (const fil of [...kundfiler("app"), ...kundfiler("components"), ...kundfiler("emails"), ...texter]) {
    if (BARA_FOR_OSS.has(fil)) continue;
    utanKommentarer(fil).split("\n").forEach((rad, i) => {
      if (/—|“|&quot;/.test(rad)) fel.push(`${fil}:${i + 1} ${rad.trim().slice(0, 80)}`);
    });
  }
  assert.deepEqual(fel, []);
});

test("startsidans överrad har samma streck som de andra", () => {
  const sida = las("app/page.tsx");
  assert.match(sida, /<span className="h1-marke">Fyndplats<span className="sr-only"> –<\/span><\/span>/);
  const start = las("app/startsida.css");
  assert.match(start, /\.hem2 \.h1-marke::after\{content:"";width:22px;height:2px;background:currentColor;border-radius:2px;opacity:\.55\}/);
});

test("varukorgen och favoriterna visar antalet på samma sätt", () => {
  // "Varukorg (1)" bredvid "Mina favoriter" med talet i en rund bricka.
  for (const fil of ["components/cart.tsx", "components/favoriter-lada.tsx"]) assert.match(las(fil), /<strong className="panel-rubrik">\s*(?:Varukorg|Mina favoriter)\s*\{count > 0 \? <span className="panel-antal" aria-label=\{`\$\{count\} st`\}>\{count\}<\/span> : null\}/, fil);
});

test("kategorilistan har samma typsnitt i alla rader", () => {
  // Avdelningen stod i rubriktypsnittet och underkategorierna i det andra, som i menyn 2027-01-01.
  for (const v of [".catdrop-main-name", ".catdrop-btn-name"]) assert.deepEqual(gallerSist(v, "font-family"), [], v);
});

test("bakom en förstorad bild lyser ingen text igenom", () => {
  assert.equal(gallerSist(".lightbox", "background").at(-1)?.varde, "#14120f");
});

test("kontaktformulärets hjälptext är lika liten som de andra formulärens", () => {
  // `.om-sektion p` vann över `.kprod-tips` och gjorde raden större än sin egen etikett.
  assert.equal(gallerSist(".cform .kprod-tips", "font-size").at(-1)?.varde, "var(--text-xs)");
});

test("varje formulär säger själv vad som fattas, i butikens stil", () => {
  // Webbläsarens egen ruta la sig över knappen "Bevaka", och dess text följer telefonens språk.
  for (const fil of ["components/restock-form.tsx", "components/contactform.tsx"]) assert.match(las(fil), /<form className="[^"]+" onSubmit=\{\w+\} noValidate>/, fil);
  for (const v of [".cform-fel", ".track-err", ".restock-error", ".angra-error", ".rf-error", ".drawer-offert-fel"]) assert.equal(gallerSist(v, "color").at(-1)?.varde, "var(--sale-fill)", v);
});

test("ett varunamn ritas på samma sätt överallt", () => {
  // Kortet, korgen och favoriterna höll ihop "212 cm"; korgens förslag, kassan, auktionen och
  // tacksidan visade namnet rakt av, och 1 410 varor har bokstaven x i sitt mått.
  assert.match(las("components/namn-text.tsx"), /radDelar\(gangertecken\(text\)\)/);
  for (const [fil, falt] of [["components/cart.tsx", "r.name"], ["components/auction-card.tsx", "a.name"], ["components/auction-hero-card.tsx", "a.name"], ["components/tack-order.tsx", "r.namn"], ["components/review-form.tsx", "vara.name"], ["components/kontakt-produkt.tsx", "produkt.namn"], ["app/kassa/kassa.tsx", "namn"]])
    assert.ok(las(fil).includes(`<NamnText text={${falt}} />`), `${fil}: ${falt}`);
  assert.match(las("components/searchbox.tsx"), /const highlight = \(rakt: string\) => \{\s*const name = gangertecken\(rakt\);/);
});

test("kontaktformulärets fält fyller kortet de står i", () => {
  // 560 px fält i ett kort på 700: 26 px luft till vänster och 116 till höger.
  assert.equal(gallerSist(".cform", "max-width").at(-1)?.varde ?? "none", "none");
});

test("nyhetsbrevets samtycke bryter inte e-postadress", () => {
  assert.match(las("components/newsletter.tsx"), /<span>\{hartMellanslag\("Jag godkänner att Fyndplats sparar min e-postadress för marknadsföring \(kan avregistreras när som helst\)\."\)\}<\/span>/);
});

test("auktionens ljusfläck ritas inte utanför sidan", () => {
  // Den gjorde sidans innehåll 73 px bredare än telefonen. Inget syntes, för html klipper,
  // men en webbläsare som räknar innehållet kan låta sidan glida i sidled.
  assert.equal(gallerSist(".a-stage", "overflow-x").at(-1)?.varde, "clip");
});

test("länkarna i spårningssidans tre hjälpkort är lika stora", () => {
  assert.match(las("app/sparning/page.tsx"), /<p><a href="\/angra-kop">Ångra köp<\/a> · <a href="\/returer">/);
});

test("Mina sidor: knapparna, frågan och namnen ser ut som i resten av butiken", () => {
  // "Lägg i varukorgen" var svart här, plustecknet grått och blev ett kryss, och "270 / kg" delades.
  const css = las("app/konto/konto.module.css");
  for (const v of ["sparknapp", "knappFylld"]) assert.match(css, new RegExp(`\\.${v} \\{[^}]*background: var\\(--brand\\);`), v);
  assert.match(css, /\.forklaring summary::after \{[^}]*content: "\+";[^}]*color: var\(--brand\);/);
  assert.match(css, /\.forklaring\[open\] summary::after \{\s*content: "−";\s*\}/);
  assert.match(las("app/konto/mina-sidor.tsx"), /<NamnText text=\{forsta\.namn\} \/>[\s\S]{0,40}<NamnText text=\{forsta\.namn\} \/>/);
  assert.equal(las("app/konto/foretag.tsx").match(/\.gata\}\s*<br \/>/g)?.length, 2, "gatan på en rad och postorten på nästa");
});

test("inloggningen på telefonen: rutorna slutar där knapparna ovanför slutar", () => {
  // 460 px breda rutor under ett val på 486: kanterna stämde inte i en bred telefon.
  const css = las("app/konto/konto.module.css");
  for (const v of ["inloggning", "foretagsrad", "foretagsstart"]) {
    const i = css.lastIndexOf(`.${v} {\n    `);
    assert.match(css.slice(i, css.indexOf("}", i)), /max-width: none;/, v);
  }
});

test("den ljusa orangen är aldrig textfärg, bara ikon och yta", () => {
  // #F47A35 mot vitt är 2,8:1. Länkarna "Läs mer på bloggen" hade den, bredvid länkar i #C2410C.
  const fel: string[] = [];
  for (const r of regler("app/globals.css")) {
    if (r.egenskaper.get("color") !== "var(--orange)") continue;
    for (const v of r.valjare) if (!/svg$/.test(v)) fel.push(`${v} (rad ${r.rad})`);
  }
  assert.deepEqual(fel, []);
});

test("loggan i mejlen och delningsbilden har butikens feta text, rubrikens typsnitt och rätt kub", async () => {
  // Bildritaren har bara ett tunt typsnitt och struntar tyst i fontWeight 800: loggan blev tunn i varje
  // mejl och i varje delad länk, och kubens vänstra sida var rosa i delningsbilden.
  await import("./prov-tsx.mjs");
  const sharp = (await import("sharp")).default;
  const rita = async (fil: string, namn: string) => {
    const modul = (await import(fil)) as Record<string, () => Response | Promise<Response>>;
    const { data, info } = await sharp(Buffer.from(await (await modul[namn]()).arrayBuffer())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, bredd: info.width };
  };
  type Bild = Awaited<ReturnType<typeof rita>>;
  const ruta = (b: Bild, [x0, y0, x1, y1]: number[], vill: (r: number, g: number, bl: number) => boolean) => {
    let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * b.bredd + x) * 3; if (vill(b.data[i], b.data[i + 1], b.data[i + 2])) n++; }
    return n / ((x1 - x0) * (y1 - y0));
  };
  const mejl = await rita("../app/email-logo/route.tsx", "GET");
  const delad = await rita("../app/opengraph-image.tsx", "default");
  const vit = ruta(mejl, [190, 40, 490, 105], (r, g, b) => r > 200 && g > 200 && b > 200);
  const svart = ruta(delad, [215, 90, 560, 175], (r, g, b) => r < 90 && g < 90 && b < 90);
  const rod = (r: number, g: number, b: number) => r > 240 && g > 40 && g < 90 && b < 40;
  assert.ok(vit > 0.24, `loggan i mejlen är tunn: ${vit.toFixed(3)}`);
  assert.ok(svart > 0.24, `loggan i delningsbilden är tunn: ${svart.toFixed(3)}`);
  assert.ok(ruta(mejl, [120, 40, 190, 100], rod) > 0.12, "kuben i mejlen");
  assert.ok(ruta(delad, [100, 80, 200, 180], rod) > 0.12, "kuben i delningsbilden");
  assert.match(las("app/opengraph-image.tsx"), /fontFamily: "Newsreader"/);
});

test("felsidan utan layout har två lika höga knappar i samma typsnitt", () => {
  // En knapp ärver inte typsnittet, och bara den ena hade en kant: 2 px olika höga, i två typsnitt.
  const sida = las("app/global-error.tsx");
  assert.equal(sida.match(/fontFamily: "inherit"/g)?.length, 2);
  assert.equal(sida.match(/border: "1px solid #[0-9a-zA-Z]+"/g)?.length, 2);
});

test("varunamnen i offerten hålls ihop som i resten av butiken", () => {
  assert.match(las("app/offert/[id]/offert-vy.tsx"), /<td><NamnText text=\{r\.namn\} \/><\/td>/);
});

test("butiken har ett grönt", () => {
  // Elva nyanser för samma sak: i varukorgen stod tre i samma låda, och på varusidan var ikonen
  // ljusare än texten bredvid. Kassans #157A3A klarar 4,8:1 på alla butikens ljusgröna ytor.
  assert.match(las("app/globals.css"), /--gron:#157A3A;/);
  const gamla = /#(0B6B3A|1B8A52|157A43|157A3A|1B7A3D|1E9E57|1F6B3A|1D6B3A|16804A|1F8A4C|137040|14532D|065F46)\b/i;
  const fel: string[] = [];
  for (const fil of ["app/globals.css", "app/konto/konto.module.css", "app/kassa/kassa.module.css", "app/fyndauktion/fyndauktion.module.css"]) {
    for (const r of regler(fil)) for (const [e, v] of r.egenskaper) if (e !== "--gron" && gamla.test(v)) fel.push(`${fil}:${r.rad} ${r.valjare[0]} ${e}`);
  }
  assert.deepEqual(fel, []);
});

test("spårningen och slutsåld har butikens orange och röda", () => {
  // Den gamla korallen (#F84848) låg kvar i spårningens kant och punkt, och steget paketet är i var rött som ett fel.
  const css = las("app/globals.css");
  assert.match(css, /\.track-result::before\{[^}]*var\(--brand\)\)\}/);
  // Brickan "På väg till dig" var 4,1:1 i 12 px.
  assert.match(css, /\.track-badge\.transit\{background:#FCE7D8;color:#A8380A\}/);
  assert.match(css, /\.step\.current \.dot\{background:var\(--brand\);border-color:var\(--brand\);/);
  for (const v of ["\\.oos-banner-chip", "\\.varcard-oos", "\\.varswatch-oos", "\\.li-x:hover:not\\(:disabled\\)"]) {
    assert.match(css, new RegExp(`(?:^|[\\n}])\\s*${v}\\{[^}]*var\\(--sale-fill\\)`), v);
  }
  assert.match(las("app/konto/konto.module.css"), /\.faltFel \{\s*color: var\(--sale-fill\);\s*font-weight: 600;/);
});

test("tre punkter är tecknet …, också i köpraden på telefonen", () => {
  assert.doesNotMatch(las("components/productview.tsx"), /"\.\.\."/);
  assert.match(las("components/productview.tsx"), /added \? "✓" : busy \? "…" : "Lägg i varukorgen"/);
});

test("måttet i varans namn ser ut som resten av namnet på tacksidan", () => {
  // ".tack-rad-text span" träffade också namnets hopbundna del: "bär" i fet svart och "270 kg" i liten grå.
  const css = las("app/globals.css");
  assert.match(css, /\.tack-rad-text>span\{/);
  assert.doesNotMatch(css, /\.tack-rad-text span\{/);
});

test("bildvisningen: pilarna och krysset syns också när bilden når ut till dem", () => {
  // I en telefon är bilden 92 % bred och pilarna låg halvt bakom den. I liggande läge var krysset vitt på vitt.
  const css = las("app/globals.css");
  const i = css.indexOf("@media (max-width:1020px),(max-height:560px){\n  .lb-nav,.lb-close{z-index:2;background:rgba(28,27,24,.6)}");
  assert.ok(i > css.indexOf("@media(max-width:540px){.lb-nav{"), "regeln ska stå efter grundreglerna");
  const j = css.indexOf("@media (max-height:560px){\n  .lb-stage{height:calc(100dvh - 88px)}\n  .lb-hint{display:none}\n  .lb-count{bottom:9px}");
  assert.ok(j > css.indexOf("@media(hover:none) and (pointer:coarse){.lb-count{bottom:46px}}"), "låg skärm: räknaren under bilden");
});

test("varukorgen på en liggande telefon: hela lådan rullar, så att varorna syns", () => {
  // Huvudet och foten tog 360 av 390 px, och raden med varan var 30 px hög.
  const css = las("app/globals.css");
  const i = css.indexOf("@media (max-height:560px){\n  .drawer{overflow-y:auto}\n  .drawer-head{position:sticky;top:0;z-index:2;background:#fff}\n  .drawer-body{flex:none;overflow:visible}");
  assert.ok(i > css.indexOf("\n.drawer-body{flex:1;"), "regeln ska stå efter grundregeln");
});

test("omdömesformuläret ser ut som butikens andra formulär", () => {
  const form = las("components/review-form.tsx");
  const css = las("app/globals.css");
  // Webbläsarens filknapp var grå och stod på telefonens språk ("Choose Files").
  assert.match(form, /className="rf-valj"/);
  assert.match(form, /"Välj bilder"/);
  assert.match(form, /className="btn btn-primary rf-submit"/);
  // Samma kant, text och markering som i kontaktformuläret (.cform).
  assert.match(css, /\.rf-textarea,\.rf-input\{[^}]*border:1\.5px solid var\(--line\)[^}]*font-size:var\(--text-base\)/);
  assert.match(css, /\.rf-textarea:focus,\.rf-input:focus\{outline:none;border-color:var\(--orange\)\}/);
  // Rubriken var mittad och texten under den till vänster.
  assert.match(las("app/omdome/[token]/page.tsx"), /<h1>Vad tyckte du\?<\/h1>\s*<p>/);
});

test("offerten: kolumnerna har luft och summorna står under varandra", () => {
  const css = las("app/konto/konto.module.css");
  assert.match(css, /\.offertTabell td:nth-child\(n \+ 2\),\s*\.offertTabell th:nth-child\(n \+ 2\) \{[^}]*padding-left: 16px;/);
  // "Gäller till och med 14 / januari" på en smal telefon.
  assert.match(las("app/offert/[id]/offert-vy.tsx"), /\{hartMellanslag\(`Begärd \$\{/);
  assert.match(css, /\.offertTabell td:last-child,\s*\.offertTabell th:last-child \{\s*padding-right: 0;/);
});

test("knapparna sida vid sida har samma form, och fältet med fel får röd kant", () => {
  // "Börja handla" var en rektangel och "Till Mina sidor" bredvid en lägre pastill.
  assert.match(las("app/konto/foretag-start.tsx"), /className=\{`btn \$\{i === 0 \? "btn-primary" : "btn-ghost"\} \$\{s\.knapp\}`\}/);
  assert.match(las("app/konto/konto.module.css"), /\[aria-invalid="true"\][^{]*\{\s*border-color: var\(--sale-fill\);/);
});

test("köpvägen har butikens ikoner, inga emojier", () => {
  // En emoji ritas olika på varje telefon, och EU-flaggan blir bokstäverna "EU" i Windows.
  const emoji = /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}]/u;
  for (const fil of ["components/cart.tsx", "components/productview.tsx"]) {
    const rader = las(fil).split("\n").filter((r) => emoji.test(r) && !/^\s*(\/\/|\*|\{?\/\*)/.test(r));
    assert.deepEqual(rader, [], fil);
  }
});

test("mejladressen i spårningens besked ser ut som en länk", () => {
  assert.match(las("app/globals.css"), /\.track-eta a\{color:var\(--brand\);font-weight:600;text-decoration:underline/);
});
