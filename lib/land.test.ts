// Landet bygget gäller (lib/land.ts).
// Run: node --test --experimental-strip-types lib/land.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LAND, LANDER, landUrMiljo } from "./land.ts";
import { STRIPE_KALLA } from "./kassa/flode.ts";

test("Sverige gäller när inget är satt", () => {
  for (const v of [undefined, "", "  "]) assert.equal(landUrMiljo(v), "SE");
  assert.equal(LAND.kod, "SE");
});

test("landet sätts med koden, oavsett skiftläge", () => {
  assert.equal(landUrMiljo("DK"), "DK");
  assert.equal(landUrMiljo(" dk "), "DK");
  assert.equal(landUrMiljo("SE"), "SE");
});

test("☠️ ett okänt land stoppar bygget i stället för att bli Sverige", () => {
  for (const v of ["NO", "Danmark", "true"]) assert.throws(() => landUrMiljo(v), /NEXT_PUBLIC_LAND/);
});

test("Sveriges värden är de butiken redan använder", () => {
  const { SE } = LANDER;
  assert.match(readFileSync("lib/seo.ts", "utf8"), new RegExp(`const SITE = "${SE.adress}"`));
  assert.equal(SE.stripeKalla, STRIPE_KALLA);
  const m = readFileSync("lib/kassa/stripe-klient.ts", "utf8").match(/paymentMethodOrder: (\[[^\]]+\])/);
  assert.deepEqual(SE.betalsatt, JSON.parse(m![1]));
});

test("varje land har sin egen valuta, adress, språkkod och Stripe-källa", () => {
  const lander = Object.values(LANDER);
  for (const falt of ["kod", "valuta", "locale", "sprak", "doman", "adress", "stripeKalla", "telefonprefix"] as const) {
    assert.equal(new Set(lander.map((l) => l[falt])).size, lander.length, falt);
  }
  for (const [kod, l] of Object.entries(LANDER)) {
    assert.equal(l.kod, kod);
    assert.equal(l.adress, `https://${l.doman}`);
    assert.ok(l.locale.startsWith(`${l.sprak}-`) && l.locale.endsWith(`-${kod}`));
    assert.ok(l.moms > 0 && l.moms < 1);
    // Datum och tid ska gå att räkna i landets tidszon.
    assert.doesNotThrow(() => new Date(0).toLocaleString(l.locale, { timeZone: l.tidszon }));
  }
});

test("postnumret prövas efter landets regel", () => {
  const { SE, DK } = LANDER;
  for (const v of ["111 22", "11122"]) assert.ok(SE.postnummer.test(v), v);
  for (const v of ["1112", "2100", "111-22", ""]) assert.ok(!SE.postnummer.test(v), v);
  for (const v of ["2100", "0800"]) assert.ok(DK.postnummer.test(v), v);
  for (const v of ["210", "21000", "111 22", ""]) assert.ok(!DK.postnummer.test(v), v);
});

test("bolaget står på ett ställe, och momsnumret hör ihop med organisationsnumret", () => {
  const b = LANDER.DK.bolag;
  assert.ok(b);
  assert.match(b.orgnr, /^\d{6}-\d{4}$/);
  // En juridisk persons nummer: siffra tre och fyra är minst 20. Ett personnummer får aldrig stå här.
  assert.ok(Number(b.orgnr.slice(2, 4)) >= 20);
  assert.equal(b.momsnr, `SE${b.orgnr.replace("-", "")}01`);
});
