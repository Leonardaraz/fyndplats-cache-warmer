import { test } from "node:test";
import assert from "node:assert/strict";
import { sprak, sprakPar } from "./hreflang-karta.ts";

const vara = { _id: "a", svenskAdress: "konsolbord", adress: "konsolbord-100-cm", aktiv: true };
const pris = { _id: "a", pris: 499 };
const VAG = "/produkt/konsolbord";
const PAR = { "sv-SE": "https://www.fyndplats.se/produkt/konsolbord", "da-DK": "https://www.fyndplats.dk/produkt/konsolbord-100-cm" };

test("☠️ stängd och visning ger inga länkar alls", () => {
  assert.equal(sprakPar("stangd", VAG, vara, pris), undefined);
  assert.equal(sprakPar("visning", VAG, vara, pris), undefined);
  assert.equal(sprakPar("visning", "/"), undefined);
});

test("öppen: varan pekar på sin danska sida, och startsidan på den danska startsidan", () => {
  assert.deepEqual(sprakPar("oppen", VAG, vara, pris), PAR);
  assert.deepEqual(sprakPar("oppen", "/"), { "sv-SE": "https://www.fyndplats.se/", "da-DK": "https://www.fyndplats.dk/" });
});

test("ingen länk när den danska sidan saknas eller inte pekar tillbaka", () => {
  assert.equal(sprakPar("oppen", VAG), undefined);
  assert.equal(sprakPar("oppen", VAG, { ...vara, aktiv: false }, pris), undefined);
  assert.equal(sprakPar("oppen", VAG, vara, { _id: "a" }), undefined);
  // Den danska sidan länkar till adressen den känner till. Har den svenska bytts pekar de inte på varandra.
  assert.equal(sprakPar("oppen", VAG, { ...vara, svenskAdress: "gammalt-namn" }, pris), undefined);
});

test("båda butikerna skriver samma par, på samma sätt", () => {
  assert.deepEqual(sprak(VAG, "/produkt/konsolbord-100-cm"), PAR);
});
