// Snabbkassan: Apple Pay och Google Pay överst på /kassa (lib/kassa/snabbkassa.ts).
// Kör: node --test --experimental-strip-types lib/kassa/snabbkassa.test.ts

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FRAKT_ID,
  PLANBOK_SAKNAR_TELEFON,
  PLANBOK_TEXT,
  SNABB_HOJD,
  SNABB_MAX_RADER,
  forberedFel,
  fraktval,
  klickSvar,
  kronor,
  planbocker,
  planbokFel,
  minnsStripesSvar,
  minnsUtanPlanbok,
  planbokGissning,
  planbokMinne,
  planbokNamn,
  planbokPlats,
  PLANBOK_MINNE,
  PLANBOK_MINNE_MS,
  PLANBOK_SKRIPT,
  snabbBekrafta,
  snabbknappar,
  snabbRader,
  webblasarensPlanbok,
  webblasarensPlanbokPlats,
  type PlanbokGissning,
  type PlanbokHandelse,
  type Sammandrag,
  type SnabbDeps,
} from "./snabbkassa.ts";
import { delaNamn, kundFranPlanbok, provaKassa, type PlanbokVarde } from "./formular.ts";
import { BETALFALT, betalfelText, elementsInstallningar } from "./stripe-klient.ts";
import { avsiktParametrar } from "./flode.ts";

const DAGAR = { min: 3, max: 6 };

const SAMMANDRAG: Sammandrag = {
  rader: [
    { namn: "Pedalhink 20 l", antal: 1, radOre: 69900 },
    { namn: "Trädgårdsbänk", antal: 2, radOre: 259800 },
  ],
  delsummaOre: 329700,
  rabattOre: 0,
  kupong: null,
  fraktOre: 0,
  fraktnamn: "Spårbar standardleverans",
  totalOre: 329700,
  dagar: DAGAR,
};

const summa = (l: { amount: number }[]) => l.reduce((n, x) => n + x.amount, 0);

// Telefonnumret ur PTS serie för fiktiva nummer (070-174 06 05 – 070-174 06 99).
const APPLE_PAY: PlanbokVarde = {
  billingDetails: { name: "Prov Provsson", email: "kund@exempel.se", phone: "+46 70 174 06 05" },
  shippingAddress: {
    name: "Anna Maria Provsson",
    address: { line1: "Provgatan 1", line2: null, city: "Kungsbacka", state: "Hallands län", postal_code: "43430", country: "SE" },
  },
};

const GISSNINGAR: readonly PlanbokGissning[] = ["apple", "google", "ingen"];

// Webbläsarnas egna namn. De tre sista är inbyggda webbläsare i appar på
// Android (WebView, märket "; wv)"), som den som trycker på en annons hamnar i.
const UA = {
  chromeDator: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
  chromeAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36",
  edge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.0.0",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:144.0) Gecko/20100101 Firefox/144.0",
  samsung: "Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36",
  safariIphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  safariMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  instagramAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240205.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/141.0.0.0 Mobile Safari/537.36 Instagram 350.0.0.0.0 Android",
  facebookAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240205.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/141.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0.0.0.0;]",
  tiktokAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A.240205.002; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/141.0.0.0 Mobile Safari/537.36 trill_360000 BytedanceWebview/d8a21c6",
} as const;
const UTAN_APPLE = [UA.chromeDator, UA.chromeAndroid, UA.edge, UA.firefox, UA.samsung];
const APPAR = [UA.instagramAndroid, UA.facebookAndroid, UA.tiktokAndroid];

// ── Knapparna ──────────────────────────────────────────────────────────────

test("knapparna: bara Apple Pay och Google Pay, aldrig Klarna, Link, PayPal eller Amazon Pay", () => {
  for (const g of GISSNINGAR) {
    const o = snabbknappar(null, g);
    assert.notEqual(o.paymentMethods?.applePay, "never", g);
    assert.notEqual(o.paymentMethods?.googlePay, "never", g);
    // Betaltjänstlagen: Klarna (kredit) står sist i betalfältet och får aldrig stå först på sidan.
    assert.equal(o.paymentMethods?.klarna, "never", g);
    assert.equal(o.paymentMethods?.link, "never", g);
    assert.equal(o.paymentMethods?.paypal, "never", g);
    assert.equal(o.paymentMethods?.amazonPay, "never", g);
    assert.deepEqual(o.paymentMethodOrder, ["apple_pay", "google_pay"], g);
  }
});

test("Google Pay visas för alla utanför Apples webbläsare, inte bara för den som redan sparat ett kort hos Google (Leonard 2026-11-14)", () => {
  // Med "auto" visar Stripe knappen bara för den som har Google Pay uppsatt:
  // kassan på www visade ingen knapp alls i Chrome (svar efter 12 s, 2026-11-14).
  // Med "always" kom knappen på 3–4 s i samma webbläsare.
  assert.equal(snabbknappar(null, "google").paymentMethods?.googlePay, "always");
  assert.equal(snabbknappar(null, "ingen").paymentMethods?.googlePay, "always");
  // I Apples webbläsare är knappen Apple Pay, och platsen som hålls rymmer EN
  // knapp. Två knappar hade knuffat ned formuläret när Stripe svarade.
  assert.equal(snabbknappar(null, "apple").paymentMethods?.googlePay, "auto");
});

test("Apple Pay visas i Apples webbläsare också utan kort i plånboken (Leonard 2026-11-15)", () => {
  // Med "auto" visade Stripe knappen bara när plånboken hade ett kort: på en
  // iPhone utan kort syntes platshållaren en halv sekund och försvann sedan.
  // Med "always" lägger kunden in kortet i Apples eget blad.
  assert.equal(snabbknappar(null, "apple").paymentMethods?.applePay, "always");
  // Utanför Apples webbläsare kvar på "auto": med "always" visar Stripe Apple Pay
  // också i Chrome på Mac, bredvid Google Pay, och platsen rymmer en knapp.
  assert.equal(snabbknappar(null, "google").paymentMethods?.applePay, "auto");
  assert.equal(snabbknappar(null, "ingen").paymentMethods?.applePay, "auto");
  // Aldrig två plånböcker på "always" samtidigt, i någon webbläsare.
  for (const g of GISSNINGAR) {
    const pm = snabbknappar(null, g).paymentMethods ?? {};
    assert.ok(!(pm.applePay === "always" && pm.googlePay === "always"), g);
  }
});

test("knapparna: plånboken ger e-post, telefon och en svensk leveransadress, så kunden slipper formuläret", () => {
  const o = snabbknappar(null, "google");
  assert.equal(o.emailRequired, true);
  assert.equal(o.phoneNumberRequired, true);
  assert.equal(o.shippingAddressRequired, true);
  assert.deepEqual(o.allowedShippingCountries, ["SE"]);
  assert.equal(o.business?.name, "Fyndplats");
  // Stripe tillåter 40–55 px.
  assert.ok(SNABB_HOJD >= 40 && SNABB_HOJD <= 55);
  assert.equal(o.buttonHeight, SNABB_HOJD);
});

test("☠️ knapparnas layout är en Stripe godtar: overflow \"never\" bara med maxRows 0", () => {
  // Annars kastar Stripe IntegrationError och inga knappar ritas (lokalt prov 2026-11-06).
  for (const g of GISSNINGAR) {
    const l = snabbknappar(null, g).layout;
    assert.ok(l && typeof l === "object");
    if (l.overflow === "never") assert.equal(l.maxRows, 0);
    assert.equal(l.maxColumns, 1);
  }
});

test("knapparna skapas med samma rader och frakt som trycket svarar med", () => {
  const k = klickSvar(SAMMANDRAG);
  for (const g of GISSNINGAR) {
    const o = snabbknappar(SAMMANDRAG, g);
    assert.deepEqual(o.lineItems, k.lineItems);
    assert.deepEqual(o.shippingRates, k.shippingRates);
    assert.equal("lineItems" in snabbknappar(null, g), false);
  }
});

test("snabbkassans grupp har samma valuta och dragning som betalningen servern skapar", () => {
  const e = elementsInstallningar(SAMMANDRAG.totalOre);
  const p = avsiktParametrar("korg-1", SAMMANDRAG.totalOre, []);
  assert.equal(e.currency, p.currency);
  assert.equal(e.captureMethod, p.capture_method);
  // Plånboken sätter leveransadressen vid bekräftelsen; servern får aldrig sätta den.
  assert.equal("shipping" in p, false);
});

test("betalfältet visar inte plånböckerna som står överst", () => {
  assert.equal(BETALFALT.wallets?.applePay, "never");
  assert.equal(BETALFALT.wallets?.googlePay, "never");
  for (const g of GISSNINGAR) {
    const knappar = snabbknappar(null, g).paymentMethods ?? {};
    assert.ok(knappar.applePay === "auto" || knappar.applePay === "always", g);
    assert.ok(knappar.googlePay === "auto" || knappar.googlePay === "always", g);
  }
  assert.ok(!(BETALFALT.paymentMethodOrder ?? []).some((t) => t === "apple_pay" || t === "google_pay"));
});

// ── Bladets rader ──────────────────────────────────────────────────────────

test("raderna: varje vara för sig, antal före namnet, och raderna plus frakten är totalen", () => {
  const r = snabbRader(SAMMANDRAG);
  assert.deepEqual(r, [
    { name: "Pedalhink 20 l", amount: 69900 },
    { name: "2 × Trädgårdsbänk", amount: 259800 },
  ]);
  assert.equal(summa(r) + SAMMANDRAG.fraktOre, SAMMANDRAG.totalOre);
});

test("raderna: rabatten är en negativ rad med koden, och frakten under fri-frakt-gränsen räknas in", () => {
  const s: Sammandrag = {
    ...SAMMANDRAG,
    rader: [{ namn: "Pedalhink 20 l", antal: 1, radOre: 49900 }],
    delsummaOre: 49900,
    rabattOre: 2495,
    kupong: "VALKOMMEN5",
    fraktOre: 1900,
    totalOre: 49900 - 2495 + 1900,
  };
  const r = snabbRader(s);
  assert.deepEqual(r, [
    { name: "Pedalhink 20 l", amount: 49900 },
    { name: "Rabatt (VALKOMMEN5)", amount: -2495 },
  ]);
  assert.equal(summa(r) + s.fraktOre, s.totalOre);
});

test("raderna: går de inte jämnt upp med Wix delsumma blir det en rad med alla varor", () => {
  // Medlemspriset eller en ändrad auktion: korgens radpris är inte Wix räkning.
  const s: Sammandrag = { ...SAMMANDRAG, delsummaOre: 320000, totalOre: 320000 };
  assert.deepEqual(snabbRader(s), [{ name: "Varor (3 st)", amount: 320000 }]);
  // Och går inte ens delsumman upp mot totalen: raden är totalen minus frakten.
  const t: Sammandrag = { ...SAMMANDRAG, delsummaOre: 320000, totalOre: 300000, fraktOre: 1900 };
  assert.deepEqual(snabbRader(t), [{ name: "Varor (3 st)", amount: 298100 }]);
});

test("raderna: för många varor, eller en rad utan pris, blir en rad", () => {
  const manga: Sammandrag = {
    ...SAMMANDRAG,
    rader: Array.from({ length: SNABB_MAX_RADER + 1 }, (_, i) => ({ namn: `Vara ${i}`, antal: 1, radOre: 1000 })),
    delsummaOre: (SNABB_MAX_RADER + 1) * 1000,
    totalOre: (SNABB_MAX_RADER + 1) * 1000 + 1900,
    fraktOre: 1900,
  };
  assert.deepEqual(snabbRader(manga), [{ name: `Varor (${SNABB_MAX_RADER + 1} st)`, amount: (SNABB_MAX_RADER + 1) * 1000 }]);
  const utanPris: Sammandrag = { ...SAMMANDRAG, rader: [{ ...SAMMANDRAG.rader[0], radOre: null }, SAMMANDRAG.rader[1]] };
  assert.deepEqual(snabbRader(utanPris), [{ name: "Varor (3 st)", amount: 329700 }]);
});

test("raderna: långa namn kortas, tomma heter Vara, och ingen total ger inga rader", () => {
  const lang = "Uppresningsfåtölj med massage och värme, elektrisk, i konstläder med mugghållare och fjärrkontroll";
  const r = snabbRader({ ...SAMMANDRAG, rader: [{ namn: lang, antal: 1, radOre: 329700 }] });
  assert.equal(r.length, 1);
  assert.ok(r[0].name.length <= 60 && r[0].name.endsWith("…"), r[0].name);
  assert.equal(snabbRader({ ...SAMMANDRAG, rader: [{ namn: "  ", antal: 1, radOre: 329700 }] })[0].name, "Vara");
  assert.deepEqual(snabbRader({ ...SAMMANDRAG, totalOre: 0 }), []);
});

test("raderna plus frakten är alltid totalen (20 000 slumpade korgar)", () => {
  let fro = 20261106;
  const slump = (max: number) => {
    fro = (fro * 1103515245 + 12345) % 2 ** 31;
    return fro % max;
  };
  for (let i = 0; i < 20_000; i++) {
    const n = 1 + slump(9);
    const rader = Array.from({ length: n }, (_, k) => {
      const antal = 1 + slump(3);
      return { namn: `Vara ${k}`, antal, radOre: slump(10) === 0 ? null : (1000 + slump(500000)) * antal };
    });
    const radSumma = rader.reduce((x, r) => x + (r.radOre ?? 0), 0);
    // Ibland stämmer korgens rader med Wix, ibland inte (medlemspris, ändrat pris).
    const delsummaOre = slump(3) === 0 ? radSumma + slump(5000) : radSumma;
    const rabattOre = slump(4) === 0 ? Math.min(slump(20000), delsummaOre) : 0;
    const fraktOre = delsummaOre - rabattOre >= 50000 ? 0 : 1900;
    const totalOre = slump(5) === 0 ? delsummaOre - rabattOre + fraktOre + slump(300) : delsummaOre - rabattOre + fraktOre;
    const s: Sammandrag = { rader, delsummaOre, rabattOre, kupong: rabattOre ? "KOD" : null, fraktOre, fraktnamn: null, totalOre, dagar: DAGAR };
    const r = snabbRader(s);
    assert.equal(summa(r) + fraktval(s)[0].amount, totalOre, JSON.stringify(s));
    assert.ok(r.length <= SNABB_MAX_RADER + 1);
  }
});

test("fraktvalet: Wix frakt och namn, leveranstiden i arbetsdagar", () => {
  const [f] = fraktval({ ...SAMMANDRAG, fraktOre: 1900, fraktnamn: null });
  assert.equal(f.id, FRAKT_ID);
  assert.equal(f.amount, 1900);
  assert.equal(f.displayName, "Spårbar standardleverans");
  assert.deepEqual(f.deliveryEstimate, { minimum: { unit: "business_day", value: 3 }, maximum: { unit: "business_day", value: 6 } });
  assert.equal(fraktval({ ...SAMMANDRAG, fraktnamn: "Fri frakt" })[0].displayName, "Fri frakt");
});

// ── Plånböckerna ───────────────────────────────────────────────────────────

test("plånböckerna: rutan syns bara när Stripe hittar Apple Pay eller Google Pay", () => {
  const ingen = { amazonPay: false, applePay: false, googlePay: false, link: false, paypal: false, klarna: false };
  assert.deepEqual(planbocker(undefined), []);
  assert.deepEqual(planbocker(ingen), []);
  // Link och Klarna räknas inte: knapparna visar dem aldrig.
  assert.deepEqual(planbocker({ ...ingen, link: true, klarna: true }), []);
  assert.deepEqual(planbocker({ ...ingen, applePay: true }), ["apple_pay"]);
  assert.deepEqual(planbocker({ ...ingen, applePay: true, googlePay: true }), ["apple_pay", "google_pay"]);
  assert.equal(planbokNamn(["apple_pay"]), "Apple Pay");
  assert.equal(planbokNamn(["google_pay"]), "Google Pay");
  assert.equal(planbokNamn(["apple_pay", "google_pay"]), "Apple Pay eller Google Pay");
  assert.equal(planbokNamn([]), "Apple Pay eller Google Pay");
});

test("gissningen före Stripes svar: Apple där Apple Pay finns, Google i andra webbläsare, ingen i en app", () => {
  // Apples webbläsare (Safari, och alla webbläsare på iPhone) har ApplePaySession.
  for (const ua of Object.values(UA)) assert.equal(planbokGissning({ applePaySession: true, userAgent: ua }), "apple", ua);
  // Utan Apple Pay visar Stripe Google Pay (läget "always"): mätt 2026-11-14 i
  // Chrome på dator och Android, också utan PaymentRequest i webbläsaren.
  for (const ua of UTAN_APPLE) assert.equal(planbokGissning({ applePaySession: false, userAgent: ua }), "google", ua);
  // ☠️ En inbyggd webbläsare i en app på Android (märket "; wv)") får aldrig
  // någon knapp av Stripe, varken med "always" eller "auto" (mätt 2026-11-14
  // med Instagrams, Facebooks och TikToks namn). Där hålls ingen plats:
  // annars försvann rutan efter tre sekunder och formuläret hoppade upp.
  for (const ua of APPAR) assert.equal(planbokGissning({ applePaySession: false, userAgent: ua }), "ingen", ua);
  // Märket ska stå som det gör i ett riktigt namn, inte som en bokstavsföljd var som helst.
  assert.equal(planbokGissning({ applePaySession: false, userAgent: "Mozilla/5.0 (X11; Linux x86_64) wvdial; wview" }), "google");
  assert.equal(planbokGissning({ applePaySession: false, userAgent: "" }), "google");
});

test("skriptet före första ritningen ger <html> samma svar som planbokGissning", () => {
  for (const apple of [true, false]) {
    for (const ua of Object.values(UA)) {
      const satt: Record<string, string> = {};
      const fonster: Record<string, unknown> = { navigator: { userAgent: ua }, ...(apple ? { ApplePaySession: function ApplePaySession() {} } : {}) };
      const dokument = { documentElement: { setAttribute: (k: string, v: string) => void (satt[k] = v) } };
      new Function("document", "window", PLANBOK_SKRIPT)(dokument, fonster);
      assert.deepEqual(satt, { "data-planbok": planbokGissning({ applePaySession: apple, userAgent: ua }) }, `${apple} ${ua}`);
      // Kassan och knapparna läser webbläsaren på samma sätt som skriptet.
      const g = globalThis as { window?: unknown };
      const fore = g.window;
      try {
        g.window = fonster;
        assert.equal(webblasarensPlanbok(), satt["data-planbok"], `${apple} ${ua}`);
      } finally {
        if (fore === undefined) delete g.window;
        else g.window = fore;
      }
    }
  }
  // Ett fel i skriptet får aldrig stoppa sidan.
  assert.doesNotThrow(() => new Function("document", "window", PLANBOK_SKRIPT)({}, {}));
  assert.doesNotThrow(() => new Function("document", "window", PLANBOK_SKRIPT)({ documentElement: { setAttribute() {} } }, {}));
  // Inget som en gammal webbläsare inte kan läsa: skriptet står i varje sidas <head>.
  assert.doesNotMatch(PLANBOK_SKRIPT, /=>|\b(?:const|let)\b|`|\?\.|\(\?<[=!]/);
});

test("minnet: ett svar utan plånbok minns 30 dygn, bara för samma gissning och bara när det går att läsa", () => {
  const nu = Date.parse("2026-11-15T03:00:00Z");
  const dygn = 24 * 60 * 60 * 1000;
  assert.equal(PLANBOK_MINNE, "fp_planbok_tom");
  assert.equal(PLANBOK_MINNE_MS, 30 * dygn);
  assert.equal(planbokMinne("google", nu + 0.7), `google:${nu}`);
  for (const g of ["apple", "google"] as const) {
    assert.equal(minnsUtanPlanbok(planbokMinne(g, nu), g, nu), true, g);
    assert.equal(minnsUtanPlanbok(planbokMinne(g, nu - 29 * dygn), g, nu), true, `${g} 29 dygn`);
    // 30 dygn och äldre: glömt.
    assert.equal(minnsUtanPlanbok(planbokMinne(g, nu - 30 * dygn), g, nu), false, `${g} 30 dygn`);
    // En tid i framtiden (fel klocka) räknas inte.
    assert.equal(minnsUtanPlanbok(planbokMinne(g, nu + 60_000), g, nu), false, `${g} framtid`);
  }
  // En annan gissning än den som sparades: en dator som bytt webbläsare har ett eget minne,
  // men samma lagring ska aldrig låta Apples svar gälla Google eller tvärtom.
  assert.equal(minnsUtanPlanbok(planbokMinne("apple", nu), "google", nu), false);
  assert.equal(minnsUtanPlanbok(planbokMinne("google", nu), "apple", nu), false);
  // I en app hålls ingen plats ändå; minnet ändrar ingenting.
  assert.equal(minnsUtanPlanbok(planbokMinne("google", nu), "ingen", nu), false);
  for (const trasigt of [null, undefined, "", "google", "google:", "google:abc", "kanske:123", ` google:${nu}`, `google:${nu}x`, "google:12345678901234567"]) {
    assert.equal(minnsUtanPlanbok(trasigt, "google", nu), false, String(trasigt));
  }
  assert.equal(planbokPlats("google", planbokMinne("google", nu), nu), "ingen");
  assert.equal(planbokPlats("apple", planbokMinne("apple", nu), nu), "ingen");
  assert.equal(planbokPlats("google", null, nu), "google");
  assert.equal(planbokPlats("apple", planbokMinne("google", nu), nu), "apple");
  assert.equal(planbokPlats("ingen", null, nu), "ingen");
});

test("skriptet läser minnet som planbokPlats, och en lagring som kastar ändrar ingenting", () => {
  const nu = Date.now();
  const dygn = 24 * 60 * 60 * 1000;
  const fall: { minne: string | null; kastar?: boolean }[] = [
    { minne: null },
    { minne: planbokMinne("google", nu - 1000) },
    { minne: planbokMinne("apple", nu - 1000) },
    { minne: planbokMinne("google", nu - 31 * dygn) },
    { minne: planbokMinne("apple", nu - 31 * dygn) },
    { minne: planbokMinne("google", nu + 10 * 60_000) },
    { minne: "google:inte-ett-tal" },
    { minne: planbokMinne("google", nu - 1000), kastar: true },
  ];
  for (const apple of [true, false]) {
    for (const ua of [UA.chromeDator, UA.chromeAndroid, UA.safariIphone, UA.instagramAndroid]) {
      for (const f of fall) {
        const satt: Record<string, string> = {};
        const lagring = {
          getItem(k: string) {
            if (f.kastar) throw new Error("SecurityError");
            return k === PLANBOK_MINNE ? f.minne : null;
          },
        };
        const fonster: Record<string, unknown> = {
          navigator: { userAgent: ua },
          localStorage: lagring,
          ...(apple ? { ApplePaySession: function ApplePaySession() {} } : {}),
        };
        const dokument = { documentElement: { setAttribute: (k: string, v: string) => void (satt[k] = v) } };
        new Function("document", "window", PLANBOK_SKRIPT)(dokument, fonster);
        const gissning = planbokGissning({ applePaySession: apple, userAgent: ua });
        const vantat = planbokPlats(gissning, f.kastar ? null : f.minne, Date.now());
        assert.deepEqual(satt, { "data-planbok": vantat }, `${apple} ${ua} ${f.minne} ${f.kastar ?? false}`);
        // Kassan läser webbläsaren och minnet på samma sätt som skriptet.
        const g = globalThis as { window?: unknown };
        const fore = g.window;
        try {
          g.window = fonster;
          assert.equal(webblasarensPlanbokPlats(), vantat, `${apple} ${ua} ${f.minne} plats`);
          assert.equal(webblasarensPlanbok(), gissning, `${apple} ${ua} ${f.minne} gissning`);
        } finally {
          if (fore === undefined) delete g.window;
          else g.window = fore;
        }
      }
    }
  }
});

test("Stripes svar: utan plånbok sparas utfallet och <html> släpper platsen, med plånbok glöms det", () => {
  const lagrat = new Map<string, string>();
  const attr: Record<string, string> = {};
  const lagring = {
    getItem: (k: string) => lagrat.get(k) ?? null,
    setItem: (k: string, v: string) => void lagrat.set(k, v),
    removeItem: (k: string) => void lagrat.delete(k),
  };
  const g = globalThis as { window?: unknown; document?: unknown };
  const [foreW, foreD] = [g.window, g.document];
  const satt = (ua: string, apple: boolean) => {
    g.window = { navigator: { userAgent: ua }, localStorage: lagring, ...(apple ? { ApplePaySession: function ApplePaySession() {} } : {}) };
    g.document = { documentElement: { setAttribute: (k: string, v: string) => void (attr[k] = v) } };
  };
  try {
    satt(UA.chromeDator, false);
    const fore = Date.now();
    minnsStripesSvar([]);
    const sparat = lagrat.get(PLANBOK_MINNE) ?? "";
    assert.match(sparat, /^google:\d+$/);
    assert.ok(Number(sparat.slice(7)) >= fore);
    assert.equal(attr["data-planbok"], "ingen");
    assert.equal(webblasarensPlanbokPlats(), "ingen");
    // Nästa gång visar Stripe Google Pay: minnet glöms och platsen hålls igen.
    minnsStripesSvar(["google_pay"]);
    assert.equal(lagrat.has(PLANBOK_MINNE), false);
    assert.equal(attr["data-planbok"], "google");
    assert.equal(webblasarensPlanbokPlats(), "google");
    // Safari utan kort i Wallet: Apples gissning minns.
    satt(UA.safariIphone, true);
    minnsStripesSvar([]);
    assert.match(lagrat.get(PLANBOK_MINNE) ?? "", /^apple:\d+$/);
    assert.equal(attr["data-planbok"], "ingen");
    // I en app sparas ingenting: där hålls ingen plats ändå.
    lagrat.clear();
    satt(UA.instagramAndroid, false);
    minnsStripesSvar([]);
    assert.equal(lagrat.size, 0);
    assert.equal(attr["data-planbok"], "ingen");
    // En lagring som kastar stoppar aldrig kassan.
    g.window = { navigator: { userAgent: UA.chromeDator }, get localStorage() { throw new Error("SecurityError"); } };
    assert.doesNotThrow(() => minnsStripesSvar([]));
    assert.equal(webblasarensPlanbokPlats(), "google");
  } finally {
    if (foreW === undefined) delete g.window;
    else g.window = foreW;
    if (foreD === undefined) delete g.document;
    else g.document = foreD;
  }
});

test("bara Stripes uttryckliga svar sparas: inte tidsgränsen och inte ett fel att ladda", () => {
  const krok = readFileSync(new URL("../../app/kassa/use-stripe-betalning.ts", import.meta.url), "utf8");
  // Exakt ett anrop, i knapparnas "ready" efter att läget satts.
  assert.equal(krok.match(/minnsStripesSvar\(/g)?.length, 1);
  const ready = /knappar\.on\("ready", \(h\) => \{([\s\S]*?)\n {12}\}\);/.exec(krok);
  assert.ok(ready, "knapparnas ready saknas");
  assert.match(ready[1], /setSnabbLage\(p\.length > 0 \? "redo" : "tom"\);[\s\S]*minnsStripesSvar\(p\);/);
  // Tidsgränsen (SNABB_VANTA_MS) och loaderror rör inte minnet.
  const vanta = /SNABB_VANTA_MS\);[\s\S]{0,40}/.exec(krok);
  assert.ok(vanta);
  assert.match(krok, /knappar\.on\("loaderror", \(\) => setSnabbLage\("fel"\)\);/);
});

test("platsen hålls där en plånbok väntas, och knapparna får samma gissning som platsen", () => {
  const kassa = readFileSync(new URL("../../app/kassa/kassa.tsx", import.meta.url), "utf8");
  const krok = readFileSync(new URL("../../app/kassa/use-stripe-betalning.ts", import.meta.url), "utf8");
  // Kassan: platsen hålls utom i läget "ingen", och läget räknar med minnet
  // (PLANBOK_MINNE), samma som skriptet. Sant från början, också på servern.
  assert.match(kassa, /const \[planbokMojlig, setPlanbokMojlig\] = useState\(true\);/);
  assert.match(kassa, /setPlanbokMojlig\(webblasarensPlanbokPlats\(\) !== "ingen"\);/);
  assert.equal(kassa.match(/webblasarensPlanbokPlats\(\)/g)?.length, 1);
  assert.equal(kassa.match(/webblasarensPlanbok\(\)/g), null);
  // ☠️ Knapparna: Google Pay "always" väljs ur WEBBLÄSAREN, aldrig ur minnet.
  // Med minnet hade en Safari utan kort fått "ingen", och då Google Pay på
  // "always": två knappar där platsen rymmer en (se snabbknappar).
  assert.match(krok, /g\.create\("expressCheckout", snabbknappar\(snabbKoppling\.current\.start\(\), webblasarensPlanbok\(\)\)\)/);
  assert.equal(krok.match(/webblasarensPlanbok\(\)/g)?.length, 1);
  assert.equal(krok.match(/webblasarensPlanbokPlats/g), null);
});

test("utan väntad plånbok hålls ingen plats före hydreringen: layouten kör skriptet och CSS:en flyttar ut rutan", () => {
  const layout = readFileSync(new URL("../../app/layout.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../../app/kassa/kassa.module.css", import.meta.url), "utf8");
  const kassa = readFileSync(new URL("../../app/kassa/kassa.tsx", import.meta.url), "utf8");
  assert.match(layout, /<script dangerouslySetInnerHTML=\{\{ __html: PLANBOK_SKRIPT \}\} \/>/);
  // Rutan flyttas ut på samma sätt som utan plånbok, men bara medan Stripe svarar:
  // knapparna måste vara monterade (inte display: none) för att Stripe ska kunna svara.
  const regel = /\.snabb\[data-visas="nej"\],\s*:global\(html\[data-planbok="ingen"\]\) \.snabb\[data-snabb="laddar"\]\s*\{([^}]*)\}/.exec(css);
  assert.ok(regel, "regeln för rutan saknas");
  assert.match(regel[1], /left: -10000px/);
  assert.match(regel[1], /visibility: hidden/);
  assert.doesNotMatch(regel[1], /display: none/);
  assert.match(css, /:global\(html\[data-planbok="ingen"\]\) \.eller\[data-snabb="laddar"\]\s*\{\s*display: none;/);
  // Rutan och skiljeraden bär Stripes läge, så att regeln släpper när knapparna finns.
  assert.equal(kassa.match(/data-snabb=\{snabbLage\}/g)?.length, 2);
  // Det gamla attributet finns inte kvar någonstans: en regel på det hade aldrig träffat.
  for (const [namn, text] of [["css", css], ["kassa", kassa], ["layout", layout], ["skript", PLANBOK_SKRIPT]] as const) {
    assert.doesNotMatch(text, /data-applepay/, namn);
  }
});

test("Stripes knapp tonar fram över platshållaren: inget vitt blink när Stripe svarar (Leonard 2026-11-08)", () => {
  const css = readFileSync(new URL("../../app/kassa/kassa.module.css", import.meta.url), "utf8");
  const kassa = readFileSync(new URL("../../app/kassa/kassa.tsx", import.meta.url), "utf8");
  // Platshållaren står kvar i läget "redo" och ligger före Stripes plats, som är
  // positionerad: Stripes genomskinliga ram ritas över den.
  assert.match(kassa, /snabbLage === "laddar" \|\| snabbLage === "redo" \? <div className=\{s\.snabbSkelett\} aria-hidden="true" \/>/);
  const skelett = kassa.indexOf("className={s.snabbSkelett}");
  const plats = kassa.indexOf("ref={snabbPlats}");
  assert.ok(skelett > 0 && plats > skelett, "platshållaren ska stå före Stripes plats");
  assert.match(kassa, /<div ref=\{snabbPlats\} className=\{s\.snabbKnappar\} \/>/);
  assert.match(css, /\n\.snabbKnappar \{\s*position: relative;\s*\}/);
  // Den tonar bort först när Stripes knapp sedan länge syns: Stripe lägger in vyn
  // upp till 150 ms efter "ready" och tonar sedan 160 + 400 ms (uppmätt 2026-11-08).
  const ut = /\.snabb\[data-snabb="redo"\] \.snabbSkelett \{\s*animation: snabbSkelettUt ([\d.]+)s ease ([\d.]+)s forwards;\s*\}/.exec(css);
  assert.ok(ut, "regeln för läget redo saknas");
  assert.ok(Number(ut[2]) >= 1.5, `för kort väntan: ${ut[2]} s`);
  assert.match(css, /@keyframes snabbSkelettUt \{\s*to \{\s*opacity: 0;\s*visibility: hidden;/);
  // Den tar aldrig ett tryck, inte heller skimmern utanför Safari.
  const bas = /\n\.snabbSkelett \{([^}]*)\}/.exec(css);
  assert.ok(bas, ".snabbSkelett saknas");
  assert.match(bas[1], /pointer-events: none;/);
  assert.match(bas[1], /inset: 0;/);
  assert.match(bas[1], /border-radius: 10px;/);
  // Apples knapp i Safari har Stripes Apple Pay-mått: 50 px hög överst i ytan.
  const apple = /:global\(html\[data-planbok="apple"\]\) \.snabbSkelett \{([^}]*)\}/.exec(css);
  assert.ok(apple, "Safari-platshållaren saknas");
  assert.match(apple[1], /bottom: auto;/);
  assert.match(apple[1], /height: 50px;/);
  // Google Pay: Stripes knapp är svart och 52 px hög, med en grå kant som är en
  // punkt bred och inte helt tät (uppmätt i fyrdubbel förstoring 2026-11-14).
  // Platshållaren ligger en punkt innanför platsen, helt under knappens svarta
  // yta: låg den under kanten syntes den igenom, och kanten ljusnade när
  // platshållaren togs bort två sekunder senare. Med 11 px hörn ändras ingen
  // bildpunkt mer än 2 nivåer av 255 vid borttagningen (9 px: 28 bildpunkter).
  const google = /\n:global\(html\[data-planbok="google"\]\) \.snabbSkelett \{([^}]*)\}/.exec(css);
  assert.ok(google, "platshållaren för Google Pay saknas");
  assert.match(google[1], /inset: 1px;/);
  assert.match(google[1], /border-radius: 11px;/);
  assert.match(google[1], /overflow: hidden;/);
  assert.match(google[1], /background: #000;/);
  // Skimmern ligger i ::after, så att den kan tona ut när Stripe svarar. På
  // själva platshållaren byttes rörelsen mot borttagningens i samma ögonblick,
  // och det ljusa bandet hoppade till kanten och stod stilla under knappen.
  assert.match(google[1], /animation: none;/);
  assert.doesNotMatch(google[1], /height|bottom|linear-gradient/);
  const skimmer = /\n:global\(html\[data-planbok="google"\]\) \.snabbSkelett::after \{([^}]*)\}/.exec(css);
  assert.ok(skimmer, "skimmern för Google Pay saknas");
  assert.match(skimmer[1], /content: "";/);
  assert.match(skimmer[1], /background: linear-gradient\(90deg, rgba\(47, 47, 47, 0\) 25%, #2f2f2f 50%, rgba\(47, 47, 47, 0\) 75%\);/);
  assert.match(skimmer[1], /animation: skimmer 1\.2s linear infinite;/);
  assert.match(skimmer[1], /transition: opacity 0\.15s ease;/);
  assert.match(css, /\n:global\(html\[data-planbok="google"\]\) \.snabb\[data-snabb="redo"\] \.snabbSkelett::after \{\s*opacity: 0;\s*\}/);
  // Borttagningen gäller fortfarande Google-platshållaren: regeln för läget redo
  // väger tyngre (tre klasser) än Google-regeln (två och ett element), så
  // "animation: none" där stänger inte av den.
  assert.ok(css.indexOf('.snabb[data-snabb="redo"] .snabbSkelett {') >= 0 && !/html\[data-planbok="google"\]\) \.snabb\[data-snabb="redo"\] \.snabbSkelett \{/.test(css));
  // Med minskad rörelse finns ingen skimmer alls: helsvart, inte en stilla toning.
  const stilla = css.indexOf('@media (prefers-reduced-motion: reduce) {\n  :global(html[data-planbok="google"]) .snabbSkelett::after {\n    content: none;\n  }\n}');
  assert.ok(stilla > css.indexOf(':global(html[data-planbok="google"]) .snabbSkelett::after {'), "regeln för minskad rörelse saknas eller står före skimmern");
  assert.equal(SNABB_HOJD, 52);
  assert.match(css, /\.snabbYta \{[^}]*min-height: 52px;/);
});

test("texten nämner rätt plånbok från första ritningen och står still när Stripe svarar", () => {
  const css = readFileSync(new URL("../../app/kassa/kassa.module.css", import.meta.url), "utf8");
  const kassa = readFileSync(new URL("../../app/kassa/kassa.tsx", import.meta.url), "utf8");
  // När Stripe har svarat: plånbokens namn ur svaret.
  assert.match(kassa, /const planbokText = snabbLage === "redo" \? planbokNamn\(snabbPlanbocker\) : null;/);
  // Medan Stripe svarar: båda namnen står i sidan, och CSS:en visar det ena efter
  // data-planbok. React vet inte webbläsaren förrän efter hydreringen, och ett
  // namn som byttes då ("Apple Pay" till "Google Pay") hade synts i Chrome.
  assert.match(kassa, /hämtas från \{planbokText \?\? <><span className=\{s\.planbokApple\}>Apple Pay<\/span><span className=\{s\.planbokGoogle\}>Google Pay<\/span><\/>\}\. Du fyller inte i något\./);
  assert.match(css, /\n\.planbokGoogle \{\s*display: none;\s*\}/);
  assert.match(css, /\n:global\(html\[data-planbok="google"\]\) \.planbokApple \{\s*display: none;\s*\}/);
  assert.match(css, /\n:global\(html\[data-planbok="google"\]\) \.planbokGoogle \{\s*display: inline;\s*\}/);
  // Länken i betalfältet står bara när Stripe har svarat, alltså alltid med ett namn.
  assert.match(kassa, /\{snabbLage === "redo" \? \(\s*<button type="button" className=\{`\$\{s\.lankLiten\} \$\{s\.tillSnabb\}`\} onClick=\{tillSnabbkassan\}>\s*Betala med \{planbokText\} i stället/);
});

// ── Plånbokens uppgifter som kassans formulär ──────────────────────────────

test("namnet på en rad: efternamnet är sista ordet", () => {
  assert.deepEqual(delaNamn("Anna Maria Provsson"), { fornamn: "Anna Maria", efternamn: "Provsson" });
  assert.deepEqual(delaNamn("  Prov   Provsson "), { fornamn: "Prov", efternamn: "Provsson" });
  assert.deepEqual(delaNamn("Prov"), { fornamn: "Prov", efternamn: "" });
  assert.deepEqual(delaNamn(null), { fornamn: "", efternamn: "" });
});

test("Apple Pay: uppgifterna klarar kassans prov, med länet ur regionen och numret i E.164", () => {
  const p = provaKassa(kundFranPlanbok(APPLE_PAY, { kupong: "" }));
  assert.equal(p.ok, true);
  if (!p.ok) return;
  assert.deepEqual(p.varden, {
    epost: "kund@exempel.se",
    fornamn: "Anna Maria",
    efternamn: "Provsson",
    telefon: "+46701740605",
    gata: "Provgatan 1",
    rad2: "",
    co: "",
    postnr: "434 30",
    ort: "Kungsbacka",
    lan: "SE-N",
    kupong: "",
  });
});

test("Google Pay utan region: länet ur postnumret; namnet från kortet när leveransen bara har ett ord", () => {
  const g: PlanbokVarde = {
    billingDetails: { name: "Prov Provsson", email: "kund@exempel.se", phone: "070-174 06 06" },
    shippingAddress: { name: "Prov", address: { line1: "Provgatan 2", line2: "Lgh 1201", city: "Stockholm", state: "", postal_code: "111 22", country: "SE" } },
  };
  const p = provaKassa(kundFranPlanbok(g, { kupong: "VALKOMMEN5" }));
  assert.equal(p.ok, true);
  if (!p.ok) return;
  assert.equal(p.varden.fornamn, "Prov");
  assert.equal(p.varden.efternamn, "Provsson");
  assert.equal(p.varden.rad2, "Lgh 1201");
  assert.equal(p.varden.lan, "SE-AB");
  assert.equal(p.varden.telefon, "+46701740606");
  assert.equal(p.varden.kupong, "VALKOMMEN5");
});

test("länet: plånbokens region går före postnumret, som i adressfältet (adressFranStripe)", () => {
  const annat = { ...APPLE_PAY, shippingAddress: { ...APPLE_PAY.shippingAddress, address: { ...APPLE_PAY.shippingAddress!.address, state: "Västra Götalands län" } } };
  assert.equal(kundFranPlanbok(annat).lan, "SE-O");
  const okand = { ...APPLE_PAY, shippingAddress: { ...APPLE_PAY.shippingAddress, address: { ...APPLE_PAY.shippingAddress!.address, state: "Ingenstans" } } };
  assert.equal(kundFranPlanbok(okand).lan, "SE-N");
});

test("medlemmens korg: kassans e-post går före plånbokens, så att köpet räknas på kontot", () => {
  const k = kundFranPlanbok(APPLE_PAY, { epost: "medlem@exempel.se" });
  assert.equal(k.epost, "medlem@exempel.se");
  assert.equal(kundFranPlanbok(APPLE_PAY, { epost: null }).epost, "kund@exempel.se");
  assert.equal(kundFranPlanbok(APPLE_PAY, { epost: "  " }).epost, "kund@exempel.se");
});

test("plånbokens fel: bara ett ord som namn och inget nummer ger kundens text och leveransadressen som orsak", () => {
  const p = provaKassa(kundFranPlanbok({ ...APPLE_PAY, billingDetails: { email: "kund@exempel.se" }, shippingAddress: { ...APPLE_PAY.shippingAddress, name: "Prov" } }));
  assert.equal(p.ok, false);
  if (p.ok) return;
  const f = planbokFel(p.fel);
  // Telefonen kommer först, som i formuläret.
  assert.equal(f.orsak, "invalid_shipping_address");
  assert.equal(f.text, PLANBOK_TEXT.telefon);
  assert.equal(planbokFel({ efternamn: "x" }).text, PLANBOK_TEXT.efternamn);
  assert.equal(planbokFel({ kupong: "Rabattkoden ser inte rätt ut." }).orsak, "fail");
  assert.equal(planbokFel({}).orsak, "invalid_shipping_address");
});

test("serverns nej: postnumret utan leverans, rabattkoden, nätet och resten", () => {
  assert.deepEqual(forberedFel(409, { falt: "postnr", meddelanden: ["Vi kan inte leverera till den adressen. Kontrollera postnumret."] }), {
    orsak: "address_unserviceable",
    text: "Vi kan inte leverera till den adressen. Kontrollera postnumret.",
    falt: "postnr",
  });
  assert.equal(forberedFel(409, { falt: "kupong", meddelanden: ["Rabattkoden finns inte."] }).falt, "kupong");
  assert.equal(forberedFel(0, {}).orsak, "fail");
  assert.match(forberedFel(0, {}).text, /Ingen kontakt/);
  assert.equal(forberedFel(400, { fel: { postnr: "Fem siffror, som 152 44." } }).text, PLANBOK_TEXT.postnr);
  assert.equal(forberedFel(409, { meddelanden: ["En vara är slut."] }).text, "En vara är slut.");
  assert.match(forberedFel(502, {}).text, /Ingen betalning drogs/);
});

test("belopp skrivs som i kassan", () => {
  assert.equal(kronor(329700), "3 297 kr");
  assert.equal(kronor(9490), "94,90 kr");
  assert.equal(kronor(123456789), "1 234 567,89 kr");
});

// ── Bekräftelsen ───────────────────────────────────────────────────────────

interface Logg {
  steg: string[];
  misslyckat: { reason?: string; message?: string }[];
}

function handelse(p: PlanbokVarde, logg: Logg): PlanbokHandelse {
  return { ...p, paymentFailed: (x) => void logg.misslyckat.push(x ?? {}) };
}

function falsk(logg: Logg, o: Partial<{ submit: SnabbDeps["submit"]; forbered: { status: number; j: unknown } | "kast"; bekrafta: SnabbDeps["bekrafta"]; visat: number | null }> = {}): SnabbDeps {
  return {
    submit: o.submit ?? (async () => {
      logg.steg.push("submit");
      return {};
    }),
    prova: (h) => provaKassa(kundFranPlanbok(h, { kupong: "" })),
    forbered: async (kund) => {
      logg.steg.push(`forbered:${kund.postnr}:${kund.lan}`);
      if (o.forbered === "kast") throw new Error("nätet");
      return o.forbered ?? { status: 200, j: { ok: true, avsiktId: "pi_123", clientSecret: "hemligt", totalOre: 329700, fakturering: {} } };
    },
    spara: (id) => void logg.steg.push(`spara:${id}`),
    visat: () => (o.visat === undefined ? 329700 : o.visat),
    bekrafta: o.bekrafta ?? (async (cs) => {
      logg.steg.push(`bekrafta:${cs}`);
      return { status: "requires_capture" };
    }),
    felText: betalfelText,
    steg: (n) => void logg.steg.push(`steg:${n}`),
  };
}

test("bekräftelsen: plånbokens uppgifter → förbered → spara → bekräfta → slutför, utan fel i bladet", async () => {
  const logg: Logg = { steg: [], misslyckat: [] };
  const u = await snabbBekrafta(falsk(logg), handelse(APPLE_PAY, logg));
  assert.deepEqual(u, { gor: "slutfor", avsiktId: "pi_123" });
  // Betalningens id sparas FÖRE bekräftelsen: laddas sidan om mitt i hittar kassan den.
  assert.deepEqual(logg.steg, ["submit", "steg:0", "forbered:434 30:SE-N", "spara:pi_123", "steg:1", "bekrafta:hemligt"]);
  assert.deepEqual(logg.misslyckat, []);
});

test("bekräftelsen: Stripes prov av bladet felar → inget skickas till servern", async () => {
  const logg: Logg = { steg: [], misslyckat: [] };
  const u = await snabbBekrafta(falsk(logg, { submit: async () => ({ error: { type: "validation_error", message: "Ofullständigt." } }) }), handelse(APPLE_PAY, logg));
  assert.deepEqual(u, { gor: "fel", text: "Ofullständigt." });
  assert.equal(logg.misslyckat[0].reason, "fail");
  assert.ok(!logg.steg.some((x) => x.startsWith("forbered")));
});

test("bekräftelsen: en adress utanför Sverige stoppas i bladet", async () => {
  const logg: Logg = { steg: [], misslyckat: [] };
  const utland = { ...APPLE_PAY, shippingAddress: { ...APPLE_PAY.shippingAddress, address: { ...APPLE_PAY.shippingAddress!.address, country: "NO" } } };
  const u = await snabbBekrafta(falsk(logg), handelse(utland, logg));
  assert.equal(u.gor, "fel");
  assert.equal(logg.misslyckat[0].reason, "address_unserviceable");
  assert.ok(!logg.steg.some((x) => x.startsWith("forbered")));
});

test("bekräftelsen: saknat efternamn stoppas i bladet med kundens text, servern frågas inte", async () => {
  const logg: Logg = { steg: [], misslyckat: [] };
  const ettOrd = { billingDetails: { ...APPLE_PAY.billingDetails, name: "Prov" }, shippingAddress: { ...APPLE_PAY.shippingAddress, name: "Prov" } };
  const u = await snabbBekrafta(falsk(logg), handelse(ettOrd, logg));
  assert.deepEqual(u, { gor: "fel", text: PLANBOK_TEXT.efternamn });
  assert.deepEqual(logg.misslyckat, [{ reason: "invalid_shipping_address", message: PLANBOK_TEXT.efternamn }]);
  assert.deepEqual(logg.steg, ["submit"]);
});

test("bekräftelsen: serverns nej når bladet, och ingenting sparas eller bekräftas", async () => {
  for (const [svar, falt, orsak] of [
    [{ status: 409, j: { ok: false, falt: "postnr", meddelanden: ["Vi kan inte leverera till den adressen. Kontrollera postnumret."] } }, "postnr", "address_unserviceable"],
    [{ status: 409, j: { ok: false, falt: "kupong", meddelanden: ["Rabattkoden finns inte eller gäller inte för de här varorna."] } }, "kupong", "fail"],
    [{ status: 409, j: { ok: false, kod: "overtradelse", meddelanden: ["En vara är slut."] } }, undefined, "fail"],
    [{ status: 0, j: null }, undefined, "fail"],
    [{ status: 200, j: { ok: true, avsiktId: "inte-ett-id", clientSecret: "x", totalOre: 329700 } }, undefined, "fail"],
  ] as const) {
    const logg: Logg = { steg: [], misslyckat: [] };
    const u = await snabbBekrafta(falsk(logg, { forbered: svar }), handelse(APPLE_PAY, logg));
    assert.equal(u.gor, "fel", JSON.stringify(svar));
    if (u.gor === "fel") assert.equal(u.falt, falt);
    assert.equal(logg.misslyckat.length, 1);
    assert.equal(logg.misslyckat[0].reason, orsak);
    assert.ok(!logg.steg.some((x) => x.startsWith("spara") || x.startsWith("bekrafta")), logg.steg.join(","));
  }
  const logg: Logg = { steg: [], misslyckat: [] };
  const u = await snabbBekrafta(falsk(logg, { forbered: "kast" }), handelse(APPLE_PAY, logg));
  assert.equal(u.gor, "fel");
  assert.equal(logg.misslyckat.length, 1);
});

test("bekräftelsen: Wix räknade en annan total → ingen betalning på ett belopp kunden inte sett", async () => {
  const logg: Logg = { steg: [], misslyckat: [] };
  const u = await snabbBekrafta(falsk(logg, { visat: 319700 }), handelse(APPLE_PAY, logg));
  assert.equal(u.gor, "belopp");
  if (u.gor === "belopp") {
    assert.equal(u.totalOre, 329700);
    assert.match(u.text, /3 297 kr/);
  }
  assert.equal(logg.misslyckat.length, 1);
  assert.ok(!logg.steg.some((x) => x.startsWith("bekrafta")));
});

test("bekräftelsen: redan betald i ett tidigare försök → slutför den, ingen ny betalning", async () => {
  const logg: Logg = { steg: [], misslyckat: [] };
  const u = await snabbBekrafta(falsk(logg, { forbered: { status: 200, j: { ok: true, avsiktId: "pi_9", redanBetald: true } } }), handelse(APPLE_PAY, logg));
  assert.deepEqual(u, { gor: "slutfor", avsiktId: "pi_9" });
  assert.equal(logg.misslyckat.length, 1);
  assert.ok(logg.steg.includes("spara:pi_9"));
  assert.ok(!logg.steg.some((x) => x.startsWith("bekrafta")));
});

test("bekräftelsen: Stripes nej efter bekräftelsen ger kassans text (bladet stänger Stripe själv)", async () => {
  const neka: SnabbDeps["bekrafta"] = async () => ({ error: { type: "card_error", code: "card_declined", message: "Kortet nekades." } });
  const logg: Logg = { steg: [], misslyckat: [] };
  assert.deepEqual(await snabbBekrafta(falsk(logg, { bekrafta: neka }), handelse(APPLE_PAY, logg)), { gor: "fel", text: "Kortet nekades." });
  assert.deepEqual(logg.misslyckat, []);

  const ej: SnabbDeps["bekrafta"] = async () => ({ status: "requires_payment_method" });
  const logg2: Logg = { steg: [], misslyckat: [] };
  const u = await snabbBekrafta(falsk(logg2, { bekrafta: ej }), handelse(APPLE_PAY, logg2));
  assert.equal(u.gor, "fel");

  const kast: SnabbDeps["bekrafta"] = async () => {
    throw new Error("nätet");
  };
  const logg3: Logg = { steg: [], misslyckat: [] };
  const v = await snabbBekrafta(falsk(logg3, { bekrafta: kast }), handelse(APPLE_PAY, logg3));
  assert.deepEqual(v, { gor: "fel", text: betalfelText(null) });

  // "processing" och "succeeded" är godkända som i betalfältet.
  for (const status of ["processing", "succeeded"]) {
    const l: Logg = { steg: [], misslyckat: [] };
    const w = await snabbBekrafta(falsk(l, { bekrafta: async () => ({ status }) }), handelse(APPLE_PAY, l));
    assert.equal(w.gor, "slutfor");
  }
});

// ── Mobilnumret i Apple Pay och Google Pay (Leonard 2026-12-02) ─────────────
// Plånbokens nummer går genom samma tolkning som formuläret (kundFranPlanbok →
// provaKassa → tolkaTelefon). Ett nummer som inte går stoppas i bladet med
// formulärets besked, och servern frågas inte. Numren är ur PTS serie för
// fiktiva nummer (070-174 06 05 – 070-174 06 99) eller exemplen i kassan.

/** Bekräftelsen med ett visst nummer i plånboken: utfallet, loggen och numret servern fick. */
async function medTelefon(phone: string | null | undefined) {
  const logg: Logg = { steg: [], misslyckat: [] };
  const deps = falsk(logg);
  let tillServern: string | null = null;
  const forbered = deps.forbered;
  deps.forbered = async (kund) => {
    tillServern = kund.telefon;
    return forbered(kund);
  };
  const billingDetails = { ...APPLE_PAY.billingDetails, phone };
  if (phone === undefined) delete (billingDetails as { phone?: unknown }).phone;
  const u = await snabbBekrafta(deps, handelse({ ...APPLE_PAY, billingDetails }, logg));
  return { u, logg, tillServern: tillServern as string | null };
}

test("plånboken: mobilnumret i alla former som Apple Pay och Google Pay ger går igenom, som E.164 till servern", async () => {
  const fall: [string, string][] = [
    ["+46 70 174 06 05", "+46701740605"],
    ["+46701740605", "+46701740605"],
    ["070-174 06 05", "+46701740605"],
    ["0701740605", "+46701740605"],
    ["0046 70 174 06 05", "+46701740605"],
    // Kontakter på Mac lägger osynliga riktningstecken runt numret.
    ["\u202D+46 70 174 06 05\u202C", "+46701740605"],
    // Ett utländskt nummer går, leveransen är ändå i Sverige.
    ["+47 912 34 567", "+4791234567"],
  ];
  for (const [phone, e164] of fall) {
    const { u, logg, tillServern } = await medTelefon(phone);
    assert.deepEqual(u, { gor: "slutfor", avsiktId: "pi_123" }, phone);
    assert.deepEqual(logg.misslyckat, [], phone);
    assert.equal(tillServern, e164, phone);
  }
});

test("plånboken: ett nummer med fel antal siffror stoppas i bladet med formulärets besked, servern frågas inte", async () => {
  const { u, logg, tillServern } = await medTelefon("+46 70 174 06 0");
  const text = "Mobilnumret i plånboken går inte att använda. Det fattas en siffra. Ett mobilnummer har tio siffror, som 070 123 45 67. Rätta det i plånboken och försök igen.";
  assert.deepEqual(u, { gor: "fel", text });
  assert.deepEqual(logg.misslyckat, [{ reason: "invalid_shipping_address", message: text }]);
  assert.deepEqual(logg.steg, ["submit"]);
  assert.equal(tillServern, null);
  const lang = await medTelefon("070-174 06 055");
  assert.equal(lang.u.gor, "fel");
  assert.match(lang.logg.misslyckat[0].message ?? "", /^Mobilnumret i plånboken går inte att använda\. Det är en siffra för mycket\./);
});

test("plånboken: ett svenskt mobilnummer med fel landsnummer får besked om just det", async () => {
  const { u, logg } = await medTelefon("+47 70 174 06 05");
  const text = "Mobilnumret i plånboken går inte att använda. Numret ser ut som ett svenskt mobilnummer med fel landsnummer. Ett svenskt mobilnummer skrivs som 070 123 45 67 eller +46 70 123 45 67. Rätta det i plånboken och försök igen.";
  assert.deepEqual(u, { gor: "fel", text });
  assert.deepEqual(logg.steg, ["submit"]);
  // Beskedet upprepar inte kundens nummer.
  assert.doesNotMatch(text.replace(/\D/g, ""), /1740605/);
});

test("plånboken: inget nummer alls ger \"lägg till\", inte \"rätta\"", async () => {
  for (const phone of [undefined, null, "", "   "]) {
    const { u, logg, tillServern } = await medTelefon(phone);
    assert.deepEqual(u, { gor: "fel", text: PLANBOK_SAKNAR_TELEFON }, String(phone));
    assert.deepEqual(logg.misslyckat, [{ reason: "invalid_shipping_address", message: PLANBOK_SAKNAR_TELEFON }], String(phone));
    assert.equal(tillServern, null);
  }
  assert.match(PLANBOK_SAKNAR_TELEFON, /Lägg till ditt mobilnummer i plånboken/);
});

test("planbokFel: telefonens besked bara när telefonen är det första felet, och reservtexten när numret är okänt", () => {
  assert.equal(planbokFel({ telefon: "Det fattas en siffra." }, "070").text, "Mobilnumret i plånboken går inte att använda. Det fattas en siffra. Rätta det i plånboken och försök igen.");
  assert.equal(planbokFel({ telefon: "Skriv ditt mobilnummer." }, null).text, PLANBOK_SAKNAR_TELEFON);
  // E-posten kommer före telefonen, som i formuläret.
  assert.equal(planbokFel({ epost: "x", telefon: "y" }, "070").text, PLANBOK_TEXT.epost);
  // Serverns nej (forberedFel) vet inte vilket nummer plånboken gav: reservtexten.
  assert.equal(planbokFel({ telefon: "y" }).text, PLANBOK_TEXT.telefon);
  assert.equal(forberedFel(400, { fel: { telefon: "y" } }).text, PLANBOK_TEXT.telefon);
});
