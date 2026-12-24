// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Småfelen ur granskningen 2026-12-23: texter som hunnit bli fel, för ljusa
// siffror och två knappar vars synliga text inte fanns i namnet.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const las = (vag: string) => readFileSync(vag, "utf8");
/** Texten som kunden ser den: utan taggar, kommentarer och radbrytningar. */
const text = (vag: string) =>
  las(vag)
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:"])\/\/.*$/gm, "$1 ")
    .replace(/<\/?[A-Za-z][^>]*>/g, "")
    .replace(/\s+/g, " ");

describe("integritetstexten säger det butiken gör", () => {
  const t = text("app/sekretesspolicy/page.tsx");

  it("ett enda mejl om varukorgen, ungefär en timme senare", () => {
    // Mejl 2 och 3 togs bort 2026-12-01 (lib/abandoned-cart.ts).
    assert.doesNotMatch(t, /tre mejl/);
    assert.match(t, /ungefär en timme senare/);
    assert.match(t, /ett enda mejl/);
    const kod = las("lib/abandoned-cart.ts");
    assert.match(kod, /PAMINNELSE_EFTER_MS = 1 \* ONE_HOUR_MS/);
    assert.match(kod, /COOLDOWN_DAYS = 30/);
    assert.match(t, /högst en påminnelse per 30 dagar/);
  });

  it("Google får signaler utan cookies också när kunden bara valt nödvändiga", () => {
    // lib/consent.ts laddar taggen med alla fyra signalerna nekade (Leonard 2026-09-08).
    assert.doesNotMatch(t, /\(Meta, TikTok, Google\) – aktiveras endast vid samtycke/);
    assert.match(t, /Google Analytics – [^<]*vad kunderna söker efter[^<]*Väljer du bara nödvändiga cookies får Google ändå signaler [^<]*utan cookies/);
  });

  it("nämner inga mottagare som butiken inte har", () => {
    assert.doesNotMatch(t, /TikTok/);
  });
});

describe("kakrutan", () => {
  it("nämner marknadsföring: Godkänn alla släpper på GoWish, Trustpilot och Googles annonssignaler", () => {
    assert.match(text("components/cookieconsent.tsx"), /varukorg, önskelista, statistik och marknadsföring/);
  });
});

describe("EU-lagersidan", () => {
  const t = text("app/eu-lager-garanti/page.tsx");

  it("skriver om 1 juli och 1 november 2026 som det som har hänt", () => {
    assert.doesNotMatch(t, /tas bort den 1 juli 2026/);
    assert.doesNotMatch(t, /planeras/);
    assert.match(t, /När började de nya tullreglerna gälla\?/);
  });

  it("har hanteringsavgiften på 2 euro, som tullinlägget", () => {
    assert.match(t, /hanteringsavgift på 2 euro per vara/);
    assert.match(text("content/blog/nya-tullreglerna-2026-eu-lager.md"), /Hanteringsavgift på 2 euro per vara/);
  });
});

describe("kassan", () => {
  it("säger vid e-postfältet att en påminnelse kan komma, men inte till medlemmar: de får ingen", () => {
    const kassa = las("app/kassa/kassa.tsx");
    assert.match(kassa, /last \? \(\s*\/\/ Medlemskorgen[^\n]*\s*"Orderbekräftelsen och spårningen kommer hit\."\s*\) : \(\s*"Orderbekräftelsen och spårningen kommer hit, och en påminnelse ifall du inte hinner klart\."/);
  });
});

// ── Kontrast (WCAG 1.4.3: 4,5:1 för vanlig text) ────────────────────────────

const css = las("app/globals.css");
const hex = (namn: string) => {
  const m = new RegExp(`--${namn}:(#[0-9a-fA-F]{6})`).exec(css);
  assert.ok(m, `--${namn} hittades inte`);
  return [1, 3, 5].map((i) => parseInt(m[1].slice(i, i + 2), 16));
};
function kontrast(a: number[], b: number[]): number {
  const lum = (rgb: number[]) => {
    const [r, g, bl] = rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [ljus, mork] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (ljus + 0.05) / (mork + 0.05);
}

describe("de ljusa texterna går att läsa", () => {
  const VIT = [255, 255, 255];
  for (const klass of ["subchip-n", "kprod-valfritt"]) {
    it(`.${klass} når 4,5:1 mot vitt och mot den krämfärgade ytan`, () => {
      const regel = new RegExp(`\\.${klass}\\{([^}]*)\\}`).exec(css);
      assert.ok(regel, `.${klass} hittades inte`);
      const opacitet = Number(/opacity:([\d.]+)/.exec(regel[1])?.[1] ?? 1);
      for (const yta of [VIT, hex("surface-1")]) {
        const syns = hex("soft").map((v, i) => v * opacitet + yta[i] * (1 - opacitet));
        const k = kontrast(syns, yta);
        assert.ok(k >= 4.5, `${k.toFixed(2)}:1`);
      }
    });
  }
});

describe("produktbildens knappar", () => {
  const g = las("components/gallery.tsx");

  it("den synliga räknaren, förstoringstecknet och videons tid är dekor, inte text i knappen", () => {
    // Skärmläsaren och röststyrningen går på knappens namn. Text som syns i
    // knappen men saknas i namnet är ett fel (WCAG 2.5.3), och "1 / 9" är inget
    // namn på en knapp. Texten ritas därför av CSS ur ett attribut.
    assert.match(g, /<span className="gmain-rakn" aria-hidden data-text=\{`\$\{active \+ 1\} \/ \$\{imgs\.length\}`\} \/>/);
    assert.match(g, /<span className="gmain-zoom" aria-hidden \/>/);
    assert.match(g, /<span className="gtile-langd" aria-hidden data-text=\{langdText\(video!\.langdSek\)\} \/>/);
    assert.match(css, /\.gmain-rakn::after,\.gtile-langd::after\{content:attr\(data-text\)\}/);
    assert.match(css, /\.gmain-zoom::after\{content:"⤢"\}/);
  });

  it("namnet säger vilken bild som förstoras", () => {
    assert.match(g, /aria-label=\{imgs\.length > 1 \? `Förstora bild \$\{active \+ 1\} av \$\{imgs\.length\}` : "Förstora bilden"\}/);
  });
});

describe("mobilens sidhuvud", () => {
  // Raden behöver: loggan + knapparna 158 (medlem, hjärta, vagn 38 och menyn 44)
  // + fyra mellanrum. Bredderna är mätta i webbläsaren.
  const block = (fraga: string) => css.slice(css.indexOf(fraga), css.indexOf("\n}", css.indexOf(fraga)));

  it("loggan börjar där resten av sidan börjar, inte vid skärmens kant", () => {
    // Tre punkter är luft i själva märket.
    assert.match(block("@media(max-width:900px){\n  .hrow{padding:15px 0}"), /\.hrow \.brand\{margin-left:calc\(var\(--sidkant\) - 3px\)\}/);
  });

  it("raden ryms på varje bredd från 340 punkter, med medlemsikonen", () => {
    const rad = (logga: number, mellanrum: number, marginal: number) => logga + 158 + 4 * mellanrum + marginal;
    // 340–359: den mindre loggan. 360–374: tätare i loggan. 375–389: tätare i raden.
    assert.ok(rad(132, 8, 13) <= 340);
    assert.ok(rad(156, 8, 13) <= 360);
    assert.ok(rad(159, 10, 13) <= 375);
    assert.ok(rad(159, 12, 13) <= 390);
    assert.match(css, /@media\(max-width:359px\)\{\s*\.hrow \.brand\{gap:8px;font-size:20px\}\s*\.hrow \.brand \.mark\{width:28px;height:28px\}\s*\.hrow:has\(\.konto-btn\)\{gap:8px\}/);
    assert.match(css, /@media\(min-width:360px\) and \(max-width:374px\)\{\s*\.hrow \.brand\{gap:7px\}\s*\.hrow:has\(\.konto-btn\)\{gap:8px\}/);
    assert.match(css, /@media\(min-width:375px\) and \(max-width:389px\)\{\s*\.hrow:has\(\.konto-btn\)\{gap:10px\}/);
  });

  it("under 340 punkter finns ingen plats för marginalen", () => {
    assert.match(css, /@media\(max-width:339px\)\{\s*\.hrow\{gap:8px\}\s*\.hrow \.brand\{margin-left:0\}/);
  });
});

describe("varukorgens låda på mobilen", () => {
  it("har korta datum och tätare rader, så att förslagen under varan syns", () => {
    const korg = las("components/cart.tsx");
    assert.match(korg, /leveransIntervall\(new Date\(\), DELIVERY_MIN_DAYS, DELIVERY_MAX_DAYS, "short"\)/);
    assert.match(css, /@media\(max-width:600px\)\{\s*\.drawer-head\{padding:6px 10px 6px var\(--sidkant\)\}\s*\.freeship\{padding:10px var\(--sidkant\)\}/);
  });

  it("betalmärkena ryms på en rad på en 360 punkter bred telefon", () => {
    // Lådan är 90 % av skärmen. Klarna 60, fem märken på 40 och fem mellanrum på 5.
    const inre = 360 * 0.9 - 2 * 16;
    assert.ok(60 + 5 * 40 + 5 * 5 <= inre, `${inre}`);
    assert.match(css, /\.drawer-foot\{padding:12px var\(--sidkant\)\}/);
    assert.match(css, /\.drawer-foot \.pay:not\(\.pay-klarna\)\{width:40px;height:28px\}/);
  });

  it("flaggan står intill sin text också när raden bryts", () => {
    // Texten tar hela bredden när den bryts. Centrerad stod den då långt från flaggan.
    assert.match(css, /\.drawer-eu\{[^}]*text-align:left;[^}]*justify-content:center/);
  });
});

describe("Next.js och AI-filen", () => {
  it("lägger inte in egna uppgraderingsinstruktioner i AGENTS.md", () => {
    assert.match(las("next.config.ts"), /agentUpgrade: false,/);
    assert.doesNotMatch(las("AGENTS.md"), /agent-upgrade/);
  });
});

describe("den tomma kassan", () => {
  it("håller sidfoten under skärmens kant, så att den inte hoppar upp när formuläret byts mot beskedet", () => {
    const stil = las("app/kassa/kassa.module.css");
    assert.match(stil, /\.innehallTom \{\s*min-height: calc\(100vh - 61px\);\s*\}/);
    assert.match(las("app/kassa/kassa.tsx"), /className=\{`\$\{s\.innehall\} \$\{s\.innehallTom\}`\}>\s*<div className=\{s\.tom\}>/);
  });
});
