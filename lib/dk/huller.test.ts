// Ingen huller i sidefoden og på forsiden (2026-12-31). På telefonen stod "Kontakt" klistret under
// afdelingerne med fire tomme linjer ved siden af, og MobilePay var bredere end sit mærke.
// Forsiden viste tre guider i en række til fire.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const laes = (...p: string[]) => readFileSync(join(import.meta.dirname, "..", "..", ...p), "utf8");
const ramme = laes("components", "dk", "ramme.tsx");
const css = laes("app", "dk.css");

describe("sidefoden", () => {
  it("telefonen: spalterne har de samme pladser som i den svenske butik, og Kontakt står under Hjælp", () => {
    for (const k of ["fcol fcol-handla", "fcol fcol-hjalp", "fcol fcol-kontakt"]) assert.match(ramme, new RegExp(`className="${k}"`));
    // Kontakt og betalingsmærkerne har hver sin plads i rækkerne (app/globals.css, grid-template-areas).
    const kontakt = ramme.slice(ramme.indexOf('className="fcol fcol-kontakt"'), ramme.indexOf('className="fbar"'));
    assert.match(kontakt, /<div className="fkontakt">[\s\S]*mailto:[\s\S]*tel:[\s\S]*<\/div>\s*<div className="fpay">/);
  });

  it("tavlen: mærket øverst i fuld bredde og de tre spalter ved siden af hinanden", () => {
    assert.match(css, /@media\(min-width:761px\) and \(max-width:900px\)\{\s*\.fgrid\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}\s*\.fgrid>\.fbrandblock\{grid-column:1\/-1\}/);
  });

  it("de seks betalingsmærker står på én række eller tre og tre, aldrig fem og én", () => {
    // Rækken er 352 px med MobilePay (73 + 4 × 46 + 60 + 5 × 7). I Sverige er den 325.
    assert.match(css, /@container \(max-width:356px\)\{\s*\.fpay \.paymarks\{display:grid;grid-template-columns:repeat\(3,60px\);justify-content:start\}\s*\.fpay \.paymarks \.pay\{width:100%\}\s*\.fpay \.paymarks \.dk-pay-mobilepay\.dk-pay-mobilepay\{width:100%;padding:0;font-size:10\.5px\}/);
    // Varesiden på de smalleste telefoner: 324 px på en skærm på 360.
    assert.match(css, /@media\(max-width:387px\)\{\s*\.pdp-actions \.paymarks\{gap:4px\}\s*\.paymarks \.dk-pay-mobilepay\.dk-pay-mobilepay\{padding:0 4px;font-size:10\.5px\}/);
  });

  it("den nederste linje står i to rækker på tavlen, for adressen er længere end i Sverige", () => {
    assert.match(css, /@media\(min-width:761px\) and \(max-width:1000px\)\{\s*\.fbar-info\{display:block\}\s*\.fbar-prick\{display:none\}\s*\.fbar-lankar\{display:flex;flex-wrap:wrap;justify-content:center;column-gap:20px\}/);
  });
});

describe("forsidens guider", () => {
  it("fire guider: fire i en række på computeren, to og to på tavle og telefon", () => {
    const side = laes("app", "(dk)", "page.dk.tsx");
    assert.match(side, /const guider = indlaeg\.slice\(0, 4\);/);
    assert.match(side, /\{guider\.length === 4 && \(/);
    assert.match(side, /<div className="prodgrid dk-guider">/);
    // .prodgrid har fire spalter, to under 900 px og én på telefonen. Guiderne har altid to eller fire.
    assert.match(css, /@media\(max-width:640px\)\{\s*\.prodgrid\.dk-guider\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\);gap:14px 12px\}\s*\.dk-guider \.dk-blog-kort\{display:none\}/);
  });
});
