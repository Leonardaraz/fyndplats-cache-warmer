import { test } from "node:test";
import assert from "node:assert/strict";
import { kanTegnes, skitse } from "./maalbillede.ts";

const s = (...mal: [string, string][]) => { const x = skitse(mal); return x && [x.forsta.text, x.forsta.cm, x.hojd.text, x.hojd.cm]; };

test("bredden og højden i centimeter, også fra millimeter og meter", () => {
  assert.deepEqual(s(["Mål", "100 × 30 × 85 cm"]), ["100 cm", 100, "85 cm", 85]);
  assert.deepEqual(s(["Produktmål", "560 × 330 × 1215 mm"]), ["56 cm", 56, "121,5 cm", 121.5]);
  assert.deepEqual(s(["Samlede mål", "2,4 x 1,2 x 1,95 m"]), ["240 cm", 240, "195 cm", 195]);
  assert.deepEqual(s(["Mål", "740 × 465 × 1080 mm (29,13 × 18,31 × 42,52 tommer)"]), ["74 cm", 74, "108 cm", 108]);
});

test("en højde, der kan stilles, står som et spænd", () => {
  assert.deepEqual(s(["Mål", "65 × 68 × 107–116 cm (B × D × H)"]), ["65 cm", 65, "107–116 cm", 111.5]);
  assert.deepEqual(s(["Mål", "73,5 × 62 × 97 til 185,5 cm"]), ["73,5 cm", 73.5, "97–185,5 cm", 141.25]);
});

test("forklaringen bestemmer, hvilket tal der er højden", () => {
  assert.deepEqual(s(["Mål (H × B × D)", "180 × 80 × 40 cm"]), ["80 cm", 80, "180 cm", 180]);
  assert.deepEqual(s(["Mål", "80 × 180 × 40 cm (bredde × højde × dybde)"]), ["80 cm", 80, "180 cm", 180]);
  assert.deepEqual(s(["Mål", "L245 x B200 x H198 cm"]), ["245 cm", 245, "198 cm", 198]);
  assert.deepEqual(s(["Mål", "H198 x B200 x D45 cm"]), ["200 cm", 200, "198 cm", 198]);
});

test("er det ikke sikkert, tegnes der ingenting", () => {
  for (const [k, v] of [["Mål", "396 × 300 cm (bredde × udfald)"], ["Mål", "Ø40 cm × 56 cm højt"], ["Pakkens mål", "100 × 30 × 85 cm"], ["Skuffe indvendigt", "40 × 30 × 10 cm"], ["Mål", "80 × 40 × 75 cm eller 100 × 40 × 75 cm"], ["Mål (B × D × H)", "225 × 210 × 290 mm (100 og 130 mm) og 290 × 210 × 290 mm (150 mm)"], ["Mål foldet sammen", "20 × 60 × 90 cm"], ["Mål", "6 stk. à 40 × 40 × 2 cm"], ["Mål", "ca. halvanden meter"], ["Materiale", "stål"]] as [string, string][]) assert.equal(s([k, v]), null, `${k}: ${v}`);
  assert.equal(s(), null);
});

test("den første række om selve varen vinder", () => {
  assert.deepEqual(s(["Pakkens mål", "90 × 50 × 20 cm"], ["Sæde", "50 × 50 cm"], ["Udvendige mål", "80 × 40 × 75 cm"], ["Mål", "81 × 41 × 76 cm"])?.slice(0, 1), ["80 cm"]);
});

test("et sæt, flere stykker og en vare i flere størrelser får ingen linjer", () => {
  assert.equal(kanTegnes("Skrivebord i egelook, 100 cm", []), true);
  assert.equal(kanTegnes("Skrivebord i egelook, 100 cm", ["Farve"]), true);
  for (const n of ["Spisebordssæt i træ, 5 dele", "Barstole, 2 stk., sorte", "Lænestol med fodskammel", "Havebord med fire stole"]) assert.equal(kanTegnes(n, []), false, n);
  assert.equal(kanTegnes("Skrivebord", ["Mål"]), false);
  assert.equal(kanTegnes("Skrivebord", ["Farve", "Længde"]), false);
});
