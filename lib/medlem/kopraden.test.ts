// Mobilens fasta köprad visar medlemmens pris (granskningen 2026-12-10).
//
// Köpraden längst ner på telefonen visade alltid listpriset, också när rutan
// ovanför sa "Ditt medlemspris". Nu får produktsidan rutans belopp genom
// `onVisat` (components/medlemspris.tsx), och köpraden visar det med en
// etikett framför valet. Komponenterna är TSX och körs inte av node --test,
// så proven läser källan, som galleriets prov gör (lib/zoom-bild.test.ts).

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const rot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const las = (...del: string[]) => readFileSync(join(rot, ...del), "utf8");
const ruta = las("components", "medlemspris.tsx");
const sida = las("components", "productview.tsx");

/** Rutans beslutsfunktion, från signaturen till nästa toppnivådeklaration. */
function rutansKropp(): string {
  const start = ruta.indexOf("function rutan(");
  assert.ok(start > 0, "rutan() finns");
  const slut = ruta.indexOf("\ntype Kassasvar", start);
  assert.ok(slut > start, "rutan() slutar före Kassasvar");
  return ruta.slice(start, slut);
}

describe("köpraden visar rutans pris", () => {
  it("☠️ varje utfall i rutan säger vad köpraden ska visa", () => {
    const kropp = rutansKropp();
    // Varje objekt med innehall har också visat, så att inget utfall glömmer
    // köpraden (då hade den stått kvar med förra varans eller variantens pris).
    const utfall = kropp.match(/utfall:/g)?.length ?? 0;
    const visat = kropp.match(/visat:/g)?.length ?? 0;
    assert.ok(utfall >= 8, `minst åtta utfall, hittade ${utfall}`);
    assert.equal(visat, utfall, "lika många visat som utfall");
  });

  it("☠️ beloppet är rutans eget: samma uttryck för privat och företag", () => {
    const kropp = rutansKropp();
    assert.match(kropp, /visat: \{ belopp: kronorText\(v\.pOre\), etikett: "Ditt medlemspris" \}/);
    assert.match(kropp, /<span className="medlemspris-belopp">\{kronorText\(v\.pOre\)\}<\/span>/);
    assert.match(kropp, /belopp: kronorText\(rabatt \? v\.pOreExMoms : v\.aOreExMoms\),/);
    assert.match(kropp, /\{kronorText\(rabatt \? v\.pOreExMoms : v\.aOreExMoms\)\} <small>exkl\. moms<\/small>/);
    // "Exkl. moms" först: köpraden klipper med … i slutet. Raden är 114 px
    // på en 320 px bred telefon, och "Företagspris exkl. moms" behövde 133 px
    // innan "moms" stod med (mätt på förhandsbygget 2026-12-10).
    assert.match(kropp, /etikett: rabatt \? "Exkl\. moms, företagspris" : "Exkl\. moms",/);
  });

  it("rean, en vara utan medlemspris och en nivå utan rabatt ger listpriset", () => {
    const kropp = rutansKropp();
    // Rean: texten om rean, inget pris till köpraden.
    assert.match(kropp, /if \(v\.orsak === "rea"\) \{\s+return \{\s+utfall: "text",\s+visat: null,/);
    // Den privata varan som inte omfattas.
    assert.match(kropp, /begransning === "golv" && v\.pOre >= v\.aOre\)\) \{\s+return \{\s+utfall: "text",\s+visat: null,/);
    // Brons (ingen rabatt på nivån).
    assert.match(kropp, /if \(v\.pOre >= v\.aOre\) return \{ innehall: null, utfall: [^}]+, visat: null \};/);
  });

  it("☠️ procenten står aldrig i köpraden (regeln om det tidigare priset gäller rutan)", () => {
    const visatRader = rutansKropp().split("\n").filter((r) => /visat: \{|belopp:|etikett:/.test(r));
    for (const r of visatRader) assert.doesNotMatch(r, /procent|%/, r.trim());
  });

  it("☠️ sidan ritas inte om i onödan: beroendet är en sträng", () => {
    assert.match(ruta, /const visatText = visat \? `\$\{visat\.belopp\}\\n\$\{visat\.etikett\}` : "";/);
    assert.match(ruta, /\}, \[visatText, onVisat\]\);/);
  });

  it("produktsidan skickar priset till köpraden, och listpriset står utan medlemspris", () => {
    assert.match(sida, /const \[medlemsVisat, setMedlemsVisat\] = useState<VisatMedlemspris \| null>\(null\);/);
    assert.match(sida, /<Medlemspris[\s\S]{0,200}onVisat=\{setMedlemsVisat\}/);
    assert.match(sida, /<div className="sticky-buy-price">\{medlemsVisat \? medlemsVisat\.belopp : displayPrice\}<\/div>/);
    assert.match(sida, /\$\{medlemsVisat\.etikett\} · \$\{variantLabel \? fmtDim\(variantLabel\) : name\}/);
    // Utan medlemspris: varans namn och valet, som förut.
    assert.match(sida, /: variantLabel\s+\? `\$\{name\} · \$\{fmtDim\(variantLabel\)\}`\s+: name\)\}/);
  });
});
