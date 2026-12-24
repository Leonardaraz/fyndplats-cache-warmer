import { test } from "node:test";
import assert from "node:assert/strict";
import { danskaSidor, sprak } from "./hreflang-karta.ts";

const varor = [
  { _id: "a", svenskAdress: "konsolbord", adress: "konsolbord-100-cm", aktiv: true },
  { _id: "b", svenskAdress: "stol", adress: "stol", aktiv: true },
  { _id: "c", svenskAdress: "lampa", adress: "lampe", aktiv: false },
];
const priser = [{ _id: "a", pris: 499 }, { _id: "b" }, { _id: "c", pris: 99 }];

test("☠️ stängd och visning ger inga länkar alls", () => {
  assert.equal(danskaSidor("stangd", varor, priser), null);
  assert.equal(danskaSidor("visning", varor, priser), null);
});

test("öppen: bara varor som har en dansk sida", () => {
  assert.deepEqual(danskaSidor("oppen", varor, priser), { "/": "/", "/produkt/konsolbord": "/produkt/konsolbord-100-cm" });
});

test("båda butikerna skriver samma par, på samma sätt", () => {
  assert.deepEqual(sprak("/produkt/konsolbord", "/produkt/konsolbord-100-cm"), {
    "sv-SE": "https://www.fyndplats.se/produkt/konsolbord",
    "da-DK": "https://www.fyndplats.dk/produkt/konsolbord-100-cm",
  });
});
