// Run: node --test --experimental-strip-types lib/sok-tangenter.test.ts
//
// Piltangenterna i datorns rutnät (Leonard 2026-12-01). Fyra kort i bredd och
// åtta kort: två hela rader.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { arPil, nastaIRutnat } from "./sok-tangenter.ts";

describe("pilarna i datorns rutnät går dit de pekar", () => {
  it("ner från fältet ger första kortet, upp i fältet stannar där", () => {
    assert.equal(nastaIRutnat(-1, "ArrowDown", 8, 4), 0);
    assert.equal(nastaIRutnat(-1, "ArrowUp", 8, 4), -1);
  });

  it("vänster och höger med markören i fältet flyttar markören i texten, inte valet", () => {
    assert.equal(nastaIRutnat(-1, "ArrowLeft", 8, 4), null);
    assert.equal(nastaIRutnat(-1, "ArrowRight", 8, 4), null);
  });

  it("upp och ner byter rad i samma kolumn", () => {
    assert.equal(nastaIRutnat(1, "ArrowDown", 8, 4), 5);
    assert.equal(nastaIRutnat(5, "ArrowUp", 8, 4), 1);
    // Nedersta raden: ner stannar.
    assert.equal(nastaIRutnat(6, "ArrowDown", 8, 4), 6);
  });

  it("upp från översta raden går tillbaka till fältet", () => {
    for (const i of [0, 1, 2, 3]) assert.equal(nastaIRutnat(i, "ArrowUp", 8, 4), -1);
  });

  it("höger och vänster byter kort, också över radbrytningen, och stannar vid kanterna", () => {
    assert.equal(nastaIRutnat(0, "ArrowRight", 8, 4), 1);
    assert.equal(nastaIRutnat(3, "ArrowRight", 8, 4), 4);
    assert.equal(nastaIRutnat(7, "ArrowRight", 8, 4), 7);
    assert.equal(nastaIRutnat(4, "ArrowLeft", 8, 4), 3);
    assert.equal(nastaIRutnat(0, "ArrowLeft", 8, 4), 0);
  });

  it("en sista rad som inte är full: ner går till kortet längst till höger i den", () => {
    // Sex kort: rad 0 är 0–3, rad 1 är 4–5.
    assert.equal(nastaIRutnat(3, "ArrowDown", 6, 4), 5);
    assert.equal(nastaIRutnat(1, "ArrowDown", 6, 4), 5);
    assert.equal(nastaIRutnat(0, "ArrowDown", 6, 4), 4);
  });

  it("ett val utanför en lista som blivit kortare börjar från sista kortet", () => {
    assert.equal(nastaIRutnat(7, "ArrowLeft", 3, 4), 1);
    assert.equal(nastaIRutnat(7, "ArrowUp", 3, 4), -1);
  });

  it("utan kort flyttar ingen pil något", () => {
    for (const pil of ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight"] as const) assert.equal(nastaIRutnat(-1, pil, 0, 4), null);
  });

  it("bara de fyra pilarna räknas", () => {
    assert.ok(arPil("ArrowDown") && arPil("ArrowLeft"));
    assert.ok(!arPil("Enter") && !arPil("Tab") && !arPil("Home"));
  });
});
