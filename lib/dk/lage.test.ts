import { test } from "node:test";
import assert from "node:assert/strict";
import { STANDARD, tillatelser, tolkaInstallningar } from "./lage.ts";

test("☠️ utan inställning, eller med ett skrivfel, är butiken stängd för Google", () => {
  for (const rad of [null, {}, { lage: "" }, { lage: "öppet" }, { lage: 1 }]) {
    assert.equal(tolkaInstallningar(rad as never).lage, "stangd");
  }
  assert.equal(tolkaInstallningar({ lage: " Oppen " }).lage, "oppen");
  assert.equal(tolkaInstallningar({ lage: "visning" }).lage, "visning");
});

test("vad varje läge tillåter", () => {
  assert.deepEqual(tillatelser("stangd"), { google: false, kop: true });
  assert.deepEqual(tillatelser("visning"), { google: true, kop: false });
  assert.deepEqual(tillatelser("oppen"), { google: true, kop: true });
});

test("leveranstid, returdagar och datumtext kan ändras utan ett bygge", () => {
  assert.deepEqual(tolkaInstallningar({ lage: "oppen", leveranstid: " 4–7 hverdage ", returdage: 14, oppnar: "1. juni" }), {
    lage: "oppen", leveranstid: "4–7 hverdage", returdage: 14, oppnar: "1. juni",
  });
  // Lagen ger minst 14 dagar, och ett orimligt tal är ett skrivfel.
  for (const v of [3, 0, -1, 1000, "x", null]) assert.equal(tolkaInstallningar({ returdage: v }).returdage, STANDARD.returdage);
});
