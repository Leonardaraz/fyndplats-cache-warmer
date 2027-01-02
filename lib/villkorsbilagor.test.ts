// Orderbekräftelsens bilagor: köpvillkoren och ångerblanketten.
//
// Distansavtalslagen 2 kap. 4 §: bekräftelsen ska ges "i en handling eller i
// någon annan läsbar och varaktig form" och innehålla informationen i 2 § och
// blanketten i 2 a §. En länk räcker inte (EU-domstolen, C-49/11). Till och med
// 2026-12-23 fick kunden bara en länk till /angra-kop, och blanketten fanns inte.
// Run: node --test --experimental-strip-types lib/villkorsbilagor.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { join } from "node:path";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { createElement } from "react";
import "./prov-tsx.mjs";

const { default: Villkorssidan } = await import("../app/kopvillkor/page.tsx");
const { Villkorstext, VILLKOR_DATUM } = await import("../app/kopvillkor/villkorstext.tsx");
const { BLANKETT } = await import("./angerblankett.ts");
const { pdfBlock } = await import("./pdf-block.ts");
const { angerblankettPdf, byggVillkorsbilagor, kopvillkorPdf } = await import("./villkorsbilagor.ts");
const { renderToStaticMarkup } = await import("react-dom/server");

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");
/** Utan mellanrum, och utan det osynliga tecken som håller ihop "3–6" på sidan (lib/hart-mellanslag.ts). */
const tatt = (s: string) => s.replace(/[\s\u2060]+/g, "");

/** Det som ritats i pdf:en, i ordning. Standardtypsnitten skrivs som WinAnsi i hex. */
function ritat(pdf: Uint8Array) {
  const ra = Buffer.from(pdf);
  const winansi = new TextDecoder("windows-1252");
  const ut: { fet: boolean; storlek: number; x: number; y: number; text: string }[] = [];
  let i = 0;
  while ((i = ra.indexOf("stream\n", i)) !== -1) {
    const start = i + "stream\n".length;
    const slut = ra.indexOf("endstream", start);
    let bit: Buffer;
    try { bit = inflateSync(ra.subarray(start, slut)); } catch { i = slut; continue; }
    for (const [, typsnitt, storlek, x, y, hex] of bit.toString("latin1").matchAll(/\/(\S+) ([\d.]+) Tf\s[^<]*?1 0 0 1 ([\d.]+) ([\d.]+) Tm\s<([0-9A-Fa-f]+)> Tj/g)) {
      ut.push({ fet: /Bold/.test(typsnitt), storlek: Number(storlek), x: Number(x), y: Number(y), text: winansi.decode(Buffer.from(hex, "hex")) });
    }
    i = slut + "endstream".length;
  }
  return ut;
}
const textUr = (pdf: Uint8Array) => ritat(pdf).map((r) => r.text + " ").join("");

/** Den synliga texten i ett React-element, utan taggar. */
const synlig = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");

describe("köpvillkoren som pdf", () => {
  it("bär varje ord ur sidans villkor, i samma ordning", async () => {
    // Pdf:en skriver ut adressen efter en intern länk och har en sidfot på varje
    // sida. Allt annat är ordagrant.
    const pdf = tatt(textUr(await kopvillkorPdf()).replace(/Fyndplats · www\.fyndplats\.se Sida \d+ av \d+ /g, ""))
      .replace(/\(www\.fyndplats\.se\/[a-z-]*\)/g, "");
    const sidan = tatt(synlig(renderToStaticMarkup(createElement(Villkorstext))));
    assert.ok(sidan.length > 9000, "sidans villkor är misstänkt korta");
    let i = 0;
    const start = pdf.indexOf(sidan.slice(0, 40));
    while (i < sidan.length && pdf[start + i] === sidan[i]) i++;
    assert.equal(sidan.slice(i, i + 60), "", `pdf:en skiljer sig från sidan vid tecken ${i}: ${pdf.slice(start + i, start + i + 60)}`);
  });

  it("bär säljaren, datumet och adressen till en intern länk", async () => {
    const pdf = textUr(await kopvillkorPdf()).replace(/\s+/g, " ");
    for (const bit of ["Bergviksgatan 10", "Organisationsnummer:", "Allmänna reklamationsnämnden", `Senast uppdaterad: ${VILLKOR_DATUM}`]) assert.ok(pdf.includes(bit), bit);
    assert.match(pdf, /Ångra köp \( ?www\.fyndplats\.se\/angra-kop ?\)/);
  });

  it("fet text börjar där den vanliga slutar, så att mellanrummet inte försvinner", async () => {
    // widthOfTextAtSize räknar in kerning som drawText inte ritar. Mätt på hela
    // texten blev raden för kort, och "eller Klarna" stod ihop.
    const doc = await PDFDocument.create();
    const [vanlig, fet] = await Promise.all([doc.embedFont(StandardFonts.Helvetica), doc.embedFont(StandardFonts.HelveticaBold)]);
    const delar = ritat(await kopvillkorPdf());
    const byten = delar.flatMap((d, i) => (i > 0 && delar[i - 1].y === d.y && d.y > 40 ? [[delar[i - 1], d]] : []));
    assert.ok(byten.length > 20, "hittar inga byten mellan fet och vanlig text");
    for (const [a, b] of byten) {
      const bredd = [...a.text].reduce((n, tecken) => n + (a.fet ? fet : vanlig).widthOfTextAtSize(tecken, a.storlek), 0);
      assert.ok(Math.abs(a.x + bredd - b.x) < 0.01, `${(b.x - a.x - bredd).toFixed(2)} punkter fel mellan "${a.text.slice(-15)}" och "${b.text.slice(0, 15)}"`);
    }
  });

  it("sidan ritar samma text som bilagan", () => {
    const sidan = tatt(synlig(renderToStaticMarkup(createElement(Villkorssidan))));
    assert.ok(sidan.includes(tatt(synlig(renderToStaticMarkup(createElement(Villkorstext))))));
    assert.ok(sidan.includes(tatt(`Senast uppdaterad: ${VILLKOR_DATUM}`)));
  });

  it("ett okänt element stoppar bygget i stället för att texten tyst faller bort", () => {
    assert.throws(() => pdfBlock(createElement("table", null, "Viktigt villkor")), /table/);
  });
});

describe("ångerblanketten", () => {
  // Bilaga I B till direktiv 2011/83/EU i lydelsen från 2022-05-28.
  const LAGENS_RADER = [
    "(Blanketten ska fyllas i och återsändas bara om du vill frånträda avtalet)",
    "Jag/Vi (*) meddelar härmed att jag/vi (*) frånträder mitt/vårt (*) köpeavtal avseende följande varor (*)/tjänster (*)",
    "Beställdes den (*)/mottogs den (*)",
    "Konsumentens/konsumenternas namn:",
    "Konsumentens/konsumenternas adress:",
    "Konsumentens/konsumenternas underskrift (endast om denna blankett meddelas på papper)",
    "Datum:",
    "(*) Stryk det som inte är tillämpligt.",
  ];

  it("har lagens alla rader, ordagrant och i ordning, med säljarens namn, adress och e-post", async () => {
    const pdf = textUr(await angerblankettPdf()).replace(/\s+/g, " ");
    let fran = 0;
    for (const rad of LAGENS_RADER) {
      const plats = pdf.indexOf(rad, fran);
      assert.ok(plats >= 0, `saknas eller fel ordning: ${rad}`);
      fran = plats + rad.length;
    }
    assert.match(pdf, /Till Fyndplats, Bergviksgatan 10, 152 44 Södertälje, info@fyndplats\.com/);
  });

  it("står i villkoren på sidan, och punkt 7 pekar dit", () => {
    const html = renderToStaticMarkup(createElement(Villkorssidan));
    assert.match(html, /<h2 id="angerblankett"/);
    for (const rad of LAGENS_RADER) assert.ok(synlig(html).replace(/\s+/g, " ").includes(rad), rad);
    const punkt7 = html.slice(html.indexOf('id="angerratt"'), html.indexOf('id="reklamation"'));
    assert.match(punkt7, /<a href="#angerblankett">ångerblanketten<\/a>/);
    assert.match(html, /href="\/angerblankett\.pdf"/);
    assert.equal(BLANKETT.rader.length, 7);
  });

  it("går att hämta på sajten, och från sidan där man ångrar köpet", () => {
    assert.match(las("app", "angerblankett.pdf", "route.ts"), /angerblankettPdf\(\)/);
    assert.match(las("app", "angra-kop", "page.tsx"), /href="\/angerblankett\.pdf"/);
  });
});

describe("bilagorna i orderbekräftelsen", () => {
  it("två små pdf-filer med namn som alla mejlprogram klarar", async () => {
    const bilagor = (await byggVillkorsbilagor())!;
    assert.deepEqual(bilagor.map((b) => b.filename), ["Kopvillkor-Fyndplats.pdf", "Angerblankett-Fyndplats.pdf"]);
    for (const b of bilagor) {
      const fil = Buffer.from(b.content, "base64");
      assert.equal(fil.subarray(0, 5).toString("latin1"), "%PDF-");
      assert.ok(fil.length < 100_000, `${b.filename}: ${fil.length} byte`);
      assert.equal(b.contentType, "application/pdf");
    }
  });

  it("☠️ ett fel i pdf:en stoppar aldrig orderbekräftelsen", async (t) => {
    const fel = t.mock.method(console, "error", () => {});
    const bilagor = await byggVillkorsbilagor(async () => { throw new Error("trasig"); });
    // undefined och inte []: då skickas inget bilagefält alls till mejltjänsten.
    assert.equal(bilagor, undefined);
    assert.equal(fel.mock.callCount(), 1);
  });

  it("följer med i båda vägarna som skickar bekräftelsen, och mejlet säger det", () => {
    for (const fil of [["app", "api", "wix-webhook", "route.ts"], ["app", "api", "admin", "resend-order-confirmation", "route.ts"]]) {
      const kod = las(...fil);
      assert.match(kod, /const bilagor = await villkorsbilagor\(\);/, fil.join("/"));
      assert.match(kod, /OrderConfirmationEmail\(\{ \.\.\.props, villkorBifogade: Boolean\(bilagor\) \}\)/, fil.join("/"));
      assert.match(kod, /attachments: bilagor,/, fil.join("/"));
    }
  });
});

describe("mejlets text om bilagorna", async () => {
  const { default: Mejl } = await import("../emails/order-confirmation.tsx");
  const { render } = await import("@react-email/render");
  const props = {
    firstName: "Test", orderNumber: "10000", orderDate: "23 december 2026",
    items: [{ name: "Provvara", qty: 1, unitPrice: 100, lineTotal: 100 }],
    subtotal: 80, tax: 20, shipping: 0, total: 100, currency: "SEK", shippingAddress: {},
  };

  it("nämner dem bara när de verkligen följer med", async () => {
    const MENING = /Köpvillkoren och ångerblanketten ligger som pdf i det här mejlet/;
    assert.match(await render(Mejl({ ...props, villkorBifogade: true })), MENING);
    assert.doesNotMatch(await render(Mejl(props)), MENING);
  });
});
