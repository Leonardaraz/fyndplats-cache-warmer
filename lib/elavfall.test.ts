// Gamla elprodukter: förordningen (2022:1276) 70 och 74 §§ säger att den som
// säljer ny konsumentelutrustning tar emot en gammal av samma slag gratis och
// berättar om det i butiken.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ELAVFALL_FRAGA, ELAVFALL_MEJL, ELAVFALL_RUBRIK, ELAVFALL_SVAR, ELAVFALL_TEXT } from "./elavfall.ts";

const las = (vag: string) => readFileSync(new URL(`../${vag}`, import.meta.url), "utf8");

describe("Gamla elprodukter", () => {
  it("säger att kunden får lämna en gammal av samma slag gratis vid köp av en ny", () => {
    assert.match(ELAVFALL_TEXT, /köper en ny elprodukt av oss får du lämna en gammal av samma slag gratis/);
  });

  it("skickar kunden till återvinningscentralen, aldrig till posten", () => {
    assert.match(ELAVFALL_TEXT, /inte med posten/);
    assert.match(ELAVFALL_TEXT, /kommunens återvinningscentral/);
  });

  it("säger hur kunden lämnar den till oss, utan att skriva ut någon adress", () => {
    assert.match(ELAVFALL_MEJL, /lämna den till oss/);
    assert.match(ELAVFALL_MEJL, /info@fyndplats\.com/);
    assert.doesNotMatch(ELAVFALL_SVAR, /\b\d{3} ?\d{2}\b|gatan|vägen/);
  });

  it("svaret i vanliga frågor är samma text som på retursidan", () => {
    assert.equal(ELAVFALL_SVAR, `${ELAVFALL_TEXT} ${ELAVFALL_MEJL}`);
    assert.ok(ELAVFALL_FRAGA.endsWith("?"));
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
