// Gamla elprodukter: förordningen (2022:1276) 70 och 74 §§ säger att den som
// säljer ny konsumentelutrustning tar emot en gammal av samma slag gratis och
// berättar om det i butiken.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ELAVFALL_FRAGA, ELAVFALL_MEJL, ELAVFALL_RUBRIK, ELAVFALL_SVAR, ELAVFALL_TEXT } from "./elavfall.ts";

const las = (vag: string) => readFileSync(new URL(`../${vag}`, import.meta.url), "utf8");

describe("Gamla elprodukter", () => {
  it("säger att kunden får lämna en gammal av samma slag gratis till oss", () => {
    assert.match(ELAVFALL_MEJL, /lämna den gratis till oss, om den är av samma slag som den nya/);
  });

  it("nämner kommunens återvinningscentral först, och ber aldrig kunden att posta varan", () => {
    assert.match(ELAVFALL_TEXT, /^Har du köpt en ny elprodukt av oss och vill bli av med den gamla\?/);
    assert.ok(ELAVFALL_TEXT.endsWith("Lämna den gratis på kommunens återvinningscentral."));
    assert.doesNotMatch(ELAVFALL_SVAR, /skicka|post/i);
  });

  it("ber kunden mejla först, utan att skriva ut någon adress", () => {
    assert.match(ELAVFALL_MEJL, /Mejla info@fyndplats\.com först, så kommer vi överens om när och var\./);
    assert.doesNotMatch(ELAVFALL_SVAR, /\b\d{3} ?\d{2}\b|gatan|vägen/);
  });

  it("svaret i vanliga frågor börjar med svaret, inte med en ny fråga", () => {
    assert.equal(ELAVFALL_FRAGA, "Jag har köpt en ny elprodukt. Var lämnar jag den gamla?");
    assert.ok(ELAVFALL_SVAR.startsWith("Lämna den gratis på kommunens återvinningscentral."));
    assert.ok(ELAVFALL_SVAR.endsWith(ELAVFALL_MEJL));
    assert.doesNotMatch(ELAVFALL_SVAR, /\?/);
    assert.ok(ELAVFALL_RUBRIK.length > 0);
  });

  it("retursidan visar texten på en egen plats som går att länka till", () => {
    const sida = las("app/returer/page.tsx");
    assert.match(sida, /id="elavfall"/);
    for (const namn of ["ELAVFALL_RUBRIK", "ELAVFALL_TEXT", "ELAVFALL_MEJL"]) assert.match(sida, new RegExp(`\\{${namn}`));
  });

  it("vanliga frågor har frågan", () => {
    assert.match(las("app/vanliga-fragor/page.tsx"), /\{ q: ELAVFALL_FRAGA, a: ELAVFALL_SVAR \}/);
  });
});
