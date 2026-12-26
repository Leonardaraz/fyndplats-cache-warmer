import { test } from "node:test";
import assert from "node:assert/strict";
import { LANDER } from "../land.ts";
import { STANDARD, tillatelser, tolkaInstallningar, saljarenKlar } from "./lage.ts";

test("☠️ utan inställning, eller med ett skrivfel, är butiken stängd för Google", () => {
  for (const rad of [null, {}, { lage: "" }, { lage: "öppet" }, { lage: 1 }]) {
    assert.equal(tolkaInstallningar(rad as never, true).lage, "stangd");
  }
  assert.equal(tolkaInstallningar({ lage: " Oppen " }, true).lage, "oppen");
  assert.equal(tolkaInstallningar({ lage: "visning" }, true).lage, "visning");
});

test("☠️ tills säljarens namn är registrerat är butiken stängd, vad raden än säger", () => {
  const b = LANDER.DK.bolag!;
  assert.equal(saljarenKlar({ ...b, namnRegistrerat: false }), false);
  assert.equal(saljarenKlar({ ...b, namnRegistrerat: true }), true);
  assert.equal(saljarenKlar({ ...b, namnRegistrerat: true, adress: null }), false);
  assert.equal(tolkaInstallningar({ lage: "oppen" }).lage, saljarenKlar() ? "oppen" : "stangd");
  assert.equal(tolkaInstallningar({ lage: "visning" }, false).lage, "stangd");
});

test("☠️ utan säljarens postadress är butiken stängd, vad raden än säger", () => {
  for (const lage of ["visning", "oppen"]) assert.equal(tolkaInstallningar({ lage }, false).lage, "stangd");
  assert.equal(tolkaInstallningar({ lage: "oppen" }).lage, saljarenKlar() ? "oppen" : "stangd");
});

test("vad varje läge tillåter", () => {
  assert.deepEqual(tillatelser("stangd"), { google: false, kop: true });
  assert.deepEqual(tillatelser("visning"), { google: true, kop: false });
  assert.deepEqual(tillatelser("oppen"), { google: true, kop: true });
});

test("leveranstid, returdagar och datumtext kan ändras utan ett bygge", () => {
  assert.deepEqual(tolkaInstallningar({ lage: "oppen", leveranstid: " 4–7 hverdage ", returdage: 14, oppnar: "1. juni", aabnet: "2027-03-15" }, true), {
    lage: "oppen", leveranstid: "4–7 hverdage", returdage: 14, oppnar: "1. juni", aabnet: "2027-03-15", startsida: [],
  });
  // Lagen ger minst 14 dagar, och ett orimligt tal är ett skrivfel.
  for (const v of [3, 0, -1, 1000, "x", null]) assert.equal(tolkaInstallningar({ returdage: v }).returdage, STANDARD.returdage);
});

test("startsidans varor går att byta utan ett bygge, och skräp i listan gör ingenting", () => {
  assert.deepEqual(tolkaInstallningar({ startsida: ["blaa-stol", " Havesaet-4 "] }).startsida, ["blaa-stol", "havesaet-4"]);
  assert.deepEqual(tolkaInstallningar({ startsida: "blaa-stol, havesaet-4\nhundesofa" }).startsida, ["blaa-stol", "havesaet-4", "hundesofa"]);
  for (const v of [undefined, null, 3, {}, ["", null, "<script>"]]) assert.deepEqual(tolkaInstallningar({ startsida: v }).startsida, []);
});
