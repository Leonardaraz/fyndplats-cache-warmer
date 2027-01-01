// Hur kundmejlen SER UT i en telefon.
//
// Leonard 2027-01-01: "Gör audit att allt är visuellt perfekt". Alla 24 mejl ritades upp i
// 390 och 700 px, och samma småfel fanns i nästan alla: telefonnumret bröts mitt i,
// länkarna hade en blekare orange (#E5681F, 3,3:1 mot vitt) än knapparna och prisraden
// (#C2410C), bilden låg 6 px från texten i fyra mejl och 16 i ett, och "Behöver du hjälp?"
// stod två gånger direkt efter varandra.
import "./prov-tsx.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Los = any;
const { render } = (await import("@react-email/render")) as Los;
const { createElement } = (await import("react")) as Los;

const BILD = "https://static.wixstatic.com/media/prov.jpg";
const varor = [
  { name: "Hantelställ med två hyllor", qty: 1, unitPrice: 1299, lineTotal: 1299, imageUrl: BILD, variant: "Svart" },
  { name: "Arbetsbord i rostfritt stål", qty: 2, unitPrice: 1749, lineTotal: 3498, imageUrl: BILD },
];
const mall = async (fil: string, del: string, props: Los): Promise<string> =>
  render(createElement(((await import(`../emails/${fil}.tsx`)) as Los)[del], props));

const gemensamt = { firstName: "Anna", orderNumber: "10042" };
const leverans = (status: string, mer: Los = {}) =>
  mall("delivery-notification", "default", { ...gemensamt, status, items: varor, trackingNumber: "LP00472891SE", carrier: "PostNord", ...mer });

/** Varje mejl som en kund kan få, med påhittade uppgifter. */
const MEJL: Record<string, string> = {
  order: await mall("order-confirmation", "default", {
    ...gemensamt, orderDate: "1 januari 2027", items: varor, subtotal: 4797, tax: 919.4, shipping: 0, discount: 200, total: 4597, currency: "SEK",
    shippingAddress: { fullName: "Anna Andersson", addressLine: "Storgatan 1", postalCode: "111 22", city: "Stockholm", country: "Sverige" },
    paymentMethod: "Klarna", estimatedDelivery: "tis 5 januari – fre 8 januari", orderUrl: "https://www.fyndplats.se/sparning", villkorBifogade: true,
  }),
  skickat: await mall("shipping-confirmation", "default", { ...gemensamt, trackingNumber: "LP00472891SE", carrier: "PostNord", items: varor }),
  "skickat, två paket": await mall("shipping-confirmation", "default", {
    ...gemensamt, items: varor,
    shipments: [{ trackingNumber: "LP00472891SE", carrier: "PostNord", items: [varor[0]] }, { trackingNumber: "4711223344556", carrier: "DHL", items: [varor[1]] }],
  }),
  "på väg": await leverans("in_transit"),
  "kan hämtas": await leverans("available_for_pickup", { pickupLocation: "Ombudet", pickupCode: "482913", pickupDeadline: "fredag 15 januari" }),
  levererat: await leverans("delivered", { reviewUrl: "https://www.fyndplats.se/omdome/prov" }),
  retur: await mall("return-confirmation", "default", { ...gemensamt, productName: "Hantelställ", returadress: null }),
  ångrat: await mall("withdrawal-receipt", "default", {
    caseId: "ANG-1A2B3C", orderNumber: "10042", receivedAt: "1 januari 2027 kl. 08:12", items: [{ name: "Hantelställ", qty: 1, lineMinor: 129900, image: BILD }], returadress: null,
  }),
  återbetalt: await mall("refund-confirmation", "default", { ...gemensamt, refundAmount: 1299, currency: "SEK", refundMethod: "Klarna" }),
  avbruten: await mall("order-cancellation", "default", { ...gemensamt, totalAmount: 1299, currency: "SEK", paymentMethod: "Klarna" }),
  omdöme: await mall("trustpilot-review-request", "default", { firstName: "Anna", reviewUrl: "https://www.fyndplats.se", orderNumber: "10042", productName: "Hantelställ med två hyllor" }),
  nyhetsbrev: await mall("newsletter-welcome", "default", { unsubscribeUrl: "https://www.fyndplats.se/avregistrera" }),
  kundvagn: (
    await ((await import("../emails/abandoned-cart-1.tsx")) as Los).renderAbandonedCart1({
      items: varor.map((v) => ({ name: v.name, quantity: v.qty, imageUrl: v.imageUrl, priceMinor: v.unitPrice * 100 })),
      recoverUrl: "https://www.fyndplats.se", subtotalMinor: 479700, currency: "SEK", unsubscribeUrl: "https://www.fyndplats.se/avregistrera",
    })
  ).html,
  inloggning: await mall("medlem-inloggning", "default", { lank: "https://www.fyndplats.se/konto", kod: "482913" }),
  välkommen: await mall("medlem-valkommen", "default", { niva: "Brons", belopp: "4 597 kr", nasta: { niva: "Silver", kvar: "5 403 kr" } }),
  "ny nivå": await mall("medlem-ny-niva", "default", { niva: "Silver", belopp: "10 240 kr", nasta: null }),
  "nivån sjunker": await mall("medlem-niva-sjunker", "default", { niva: "Silver", nyNiva: "Brons", datum: "1 februari 2027", behovs: "1 200 kr" }),
  företag: await mall("medlem-foretag", "default", { namn: "Provbolaget AB" }),
  offert: await mall("medlem-offert", "default", { foretagNamn: "Provbolaget AB", lank: "https://www.fyndplats.se/offert/prov", sistaDag: "15 januari" }),
};
const alla = Object.entries(MEJL);

test("varje mall som en kund får är med i provet", () => {
  const mallar = readdirSync(join(import.meta.dirname, "../emails")).filter((f) => f.endsWith(".tsx") && !f.startsWith("_") && !f.includes(".dk."));
  assert.equal(mallar.length, 16, `ny mall? lägg in den i MEJL ovan: ${mallar.join(", ")}`);
});

test("telefonnumret bryts aldrig mitt i", () => {
  for (const [namn, html] of alla) {
    assert.ok(html.includes("+46\u00a073\u00a0663\u00a009\u00a090"), `${namn}: numret har vanliga mellanslag`);
  }
});

test("orange text är en enda orange, den som går att läsa", () => {
  for (const [namn, html] of alla) {
    // Stjärnorna och linjen under loggan är inte text.
    const bleka = [...html.matchAll(/<(\w+)[^>]*style="[^"]*(?<![-\w])color:\s*(#E5681F|#F47A35)[^"]*"[^>]*>([^<]*)/gi)].filter((m) => !/^[★\s]*$/.test(m[3]));
    assert.deepEqual(bleka.map((m) => m[3]), [], `${namn}: blek orange text`);
  }
});

test("Behöver du hjälp? står en gång", () => {
  for (const [namn, html] of alla) assert.equal(html.split("Behöver du hjälp?").length - 1, 1, namn);
});

test("bilden och texten bredvid har samma avstånd i alla mejl", () => {
  let rader = 0;
  for (const [namn, html] of alla) {
    for (const m of html.matchAll(/<td[^>]*>\s*<img[^>]*src="[^"]*prov\.jpg"[^>]*>\s*<\/td>\s*(<td[^>]*>)/g)) {
      rader++;
      assert.match(m[1], /padding-left:\s*12px/, `${namn}: ${m[1]}`);
    }
  }
  assert.ok(rader >= 12, `bara ${rader} rader med bild hittades`);
});

test("hämtkodens etikett står mitt över koden", () => {
  const etikett = MEJL["kan hämtas"].match(/<p[^>]*style="([^"]*)"[^>]*>Hämtkod<\/p>/);
  assert.ok(etikett, "etiketten saknas");
  assert.match(etikett[1], /text-align:\s*center/);
});

test("omdömesmejlet skriver inte 'din Hantelställ'", () => {
  assert.doesNotMatch(MEJL.omdöme, /din Hantelställ/);
  assert.match(MEJL.omdöme, /Hantelställ med två hyllor/);
});

test("kundvagnsmejlet har en linje före summan, inte två, och riktig ordföljd", () => {
  const slut = MEJL.kundvagn.slice(MEJL.kundvagn.lastIndexOf("Antal:"), MEJL.kundvagn.indexOf("Summa"));
  assert.ok(slut.length > 0);
  assert.equal((slut.match(/border-top:|<hr/g) ?? []).length, 0, "två linjer i rad före Summa");
  assert.doesNotMatch(MEJL.kundvagn, /men hann inte/);
});

test("den största texten säger vad mejlet handlar om", () => {
  // "Hej Anna!" stod störst och "Ditt paket kan hämtas" under, i små versaler.
  for (const [mejl, rubrik] of [["kan hämtas", "Ditt paket kan hämtas"], ["levererat", "Ditt paket har levererats!"], ["på väg", "Ditt paket är på väg!"]]) {
    const storst = MEJL[mejl].match(/<p[^>]*style="font-size:24px[^"]*"[^>]*>([^<]*)<\/p>/);
    assert.equal(storst?.[1], rubrik, mejl);
    assert.match(MEJL[mejl].replace(/<[^>]+>/g, ""), /Hej Anna! /, `${mejl}: hälsningen ska finnas kvar`);
  }
});

test("en vara utan bild står i linje med dem som har en", async () => {
  const html = await mall("shipping-confirmation", "default", { ...gemensamt, trackingNumber: "LP00472891SE", items: [varor[0], { name: "Utan bild", qty: 1 }] });
  const fore = html.slice(0, html.indexOf("Utan bild</p>"));
  const cell = fore.slice(fore.lastIndexOf("<td"));
  assert.match(cell, /padding-left:\s*12px/);
});

test("en länk i löptexten ser likadan ut i alla mejl", () => {
  // <a> är understruken av sig själv och <Link> är det inte: adressen till kundtjänst var
  // understruken i tre mejl och bara färgad i tre.
  for (const [namn, html] of alla) {
    const kropp = html.slice(0, html.indexOf("Behöver du hjälp?"));
    for (const [, stil] of kropp.matchAll(/<a [^>]*style="([^"]*)"/g)) {
      if (/background|border:|font-size:0/.test(stil)) continue; // knapparna
      assert.match(stil, /text-decoration:underline/, `${namn}: ${stil}`);
    }
  }
});

test("korgen heter varukorg i mejlen, som i butiken", () => {
  for (const [namn, html] of alla) assert.doesNotMatch(html, /kundvagn/i, namn);
  const rader = readFileSync(join(import.meta.dirname, "abandoned-cart.ts"), "utf8").split("\n").filter((r) => /subject =|body: '/.test(r));
  assert.equal(rader.length, 2);
  for (const r of rader) assert.match(r, /varukorg/);
});

test("telefonnumret i sidfoten går att ringa med ett tryck, i alla mejl", () => {
  for (const [namn, html] of alla) assert.match(html, /<a [^>]*href="tel:\+46736630990"[^>]*>\+46\u00a073\u00a0663\u00a009\u00a090<\/a>/, namn);
});

test("ett mått och en leveransdag delas inte mellan två rader", async () => {
  // "91 / × 61 cm" i varans namn och "fre 8 / januari" i den smala spalten.
  const html = await mall("order-confirmation", "default", {
    ...gemensamt, orderDate: "1 januari 2027", items: [{ ...varor[0], name: "Arbetsbord i rostfritt stål, 91 x 61 cm, med hylla" }], subtotal: 1299, tax: 259.8, shipping: 0, total: 1299, currency: "SEK",
    shippingAddress: { fullName: "Anna Andersson", addressLine: "Storgatan 1", postalCode: "111 22", city: "Stockholm", country: "Sverige" },
    paymentMethod: "Klarna", estimatedDelivery: "tis 5 januari – fre 8 januari", orderUrl: "https://www.fyndplats.se/sparning",
  });
  assert.match(html, />Arbetsbord i rostfritt stål, 91\u00a0×\u00a061\u00a0cm, med hylla</);
  assert.match(html, /tis\u00a05\u00a0januari – fre\u00a08\u00a0januari/);
  for (const [namn, h] of [["order", html], ...alla]) assert.ok(!h.includes("\u2060"), `${namn}: ett osynligt tecken som äldre mejlprogram ritar som en ruta`);
});
