import { test } from "node:test";
import assert from "node:assert/strict";
import { danskAdress, sokform } from "./adress.ts";

test("danska bokstäver blir läsbara i adressen", () => {
  assert.equal(danskAdress("Højbede og drivbænke"), "hoejbede-og-drivbaenke");
  assert.equal(danskAdress("Blåt sengebord på hjul"), "blaat-sengebord-paa-hjul");
  assert.equal(danskAdress("Konsolbord med to skuffer, 100 × 30 × 85 cm"), "konsolbord-med-to-skuffer-100-x-30-x-85-cm");
  assert.equal(danskAdress("  Café-sæt – 2 stole & bord  "), "cafe-saet-2-stole-og-bord");
  assert.equal(danskAdress("Skab 12,5 kg"), "skab-12-5-kg");
});

test("adressen är alltid ren och högst 90 tecken, kapad vid ett ord", () => {
  const a = danskAdress(`${"meget lang tekst ".repeat(12)}slut`);
  assert.ok(a.length <= 90 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(a), a);
  assert.ok(!a.endsWith("-") && "meget-lang-tekst-".repeat(12).startsWith(a));
});

test("sökformen viker danska bokstäver åt båda hållen", () => {
  for (const v of ["Højbed", "hoejbed", "HØJBED", "højbed"]) assert.equal(sokform(v), sokform("højbed"), v);
  assert.equal(sokform("Lænestol"), sokform("laenestol"));
  assert.equal(sokform("blåt"), sokform("blaat"));
  assert.equal(sokform("café"), "cafe");
});
