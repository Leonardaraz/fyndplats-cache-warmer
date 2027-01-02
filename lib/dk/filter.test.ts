import { test } from "node:test";
import assert from "node:assert/strict";
import { antalPer, facetter, filtrer, INGEN, prisgraenser, sorter, valgte, laesBeloeb, medGraenser } from "./filter.ts";
import type { Kort } from "./katalog.ts";

const kort = (id: string, pris: number, over: Partial<Kort> = {}): Kort => ({ id, adress: id, namn: id, kategori: "borde", pris, fran: false, iLager: true, ...over });
const alla = [
  kort("a", 100, { farver: ["sort"], mat: ["stål"] }),
  kort("b", 300, { farver: ["hvid", "sort"], mat: ["træ"] }),
  kort("c", 200, { farver: ["hvid"], mat: ["træ", "stål"], iLager: false }),
  kort("d", 900),
];
const id = (l: Kort[]) => l.map((k) => k.id).join("");

test("filtren läggs ihop: någon av färgerna, något av materialen, priset och lagret", () => {
  assert.equal(id(filtrer(alla, INGEN)), "abcd");
  assert.equal(id(filtrer(alla, { ...INGEN, farver: ["sort"] })), "ab");
  assert.equal(id(filtrer(alla, { ...INGEN, farver: ["sort", "hvid"], mat: ["stål"] })), "ac");
  assert.equal(id(filtrer(alla, { ...INGEN, lav: 150, hoj: 300 })), "bc");
  assert.equal(id(filtrer(alla, { ...INGEN, lav: 150, hoj: 300, lager: true })), "b");
});

test("antalet per val räknas på de andra filtren, så att ett tal aldrig ljuger", () => {
  assert.deepEqual([...antalPer(alla, INGEN, "farver")], [["sort", 2], ["hvid", 2]]);
  assert.deepEqual([...antalPer(alla, { ...INGEN, mat: ["træ"], farver: ["sort"] }, "farver")], [["hvid", 2], ["sort", 1]]);
});

test("prisgränserna är jämna, och en lista utan spridning har inget reglage", () => {
  assert.deepEqual(prisgraenser(alla), { min: 100, max: 900, trin: 10 });
  assert.deepEqual(prisgraenser([kort("x", 149), kort("y", 4999), kort("z", 87)]), { min: 0, max: 5000, trin: 50 });
  assert.equal(prisgraenser([kort("x", 149), kort("y", 149)]), null);
  assert.equal(prisgraenser([]), null);
});

test("sorteringen håller de utsålda sist", () => {
  assert.equal(id(sorter(alla, "billigst")), "abdc");
  assert.equal(id(sorter(alla, "dyrest")), "dbac");
  assert.equal(id(sorter(alla, "anbefalet")), "abcd");
});

test("de valda filtren som ord, så att de kan tas bort ett i taget", () => {
  const v = { ...INGEN, farver: ["sort"], mat: ["træ"], lav: 100, lager: true };
  assert.deepEqual(valgte(v).map((x) => x.tekst), ["Fra 100 kr.", "Sort", "Træ", "På lager"]);
  assert.deepEqual(valgte(v)[1].uden, { ...v, farver: [] });
  assert.deepEqual(valgte(INGEN), []);
  assert.equal(valgte({ ...INGEN, lav: 100, hoj: 1200 })[0].tekst, "100–1.200 kr.");
  assert.equal(valgte({ ...INGEN, hoj: 1200 })[0].tekst, "Til 1.200 kr.");
});

test("facetterna: allt i listan finns kvar som val, med antalet efter de andra filtren", () => {
  const f = facetter(alla, INGEN);
  assert.deepEqual(f.farver, [["sort", 2], ["hvid", 2]]);
  assert.deepEqual(f.mat, [["stål", 2], ["træ", 2]]);
  assert.equal(f.udsolgte, true);
  assert.equal(f.soejler.reduce((a, b) => a + b, 0), 4);
  assert.equal(f.soejler.length, 18);
  const g = facetter(alla, { ...INGEN, mat: ["træ"] });
  assert.deepEqual(g.farver, [["hvid", 2], ["sort", 1]]);
  assert.deepEqual(facetter(alla, { ...INGEN, hoj: 150 }).farver, [["sort", 1], ["hvid", 0]]);
  assert.equal(facetter([], INGEN).pris, null);
});

test("prisen kan skrives, som man skriver den i Danmark", () => {
  for (const [tekst, tal] of [["2000", 2000], ["2.000", 2000], ["2 000 kr.", 2000], ["1.299,50", 1300], ["kr. 500,-", 500]] as const) assert.equal(laesBeloeb(tekst), tal, tekst);
  for (const tom of ["", "  "]) assert.equal(laesBeloeb(tom), null, "et tomt felt er ingen grænse");
  for (const skrald of ["abc", "kr.", "-"]) assert.equal(laesBeloeb(skrald), undefined, "skrald ændrer intet");
});

test("grænserne holder sig inden for listen og krydser aldrig hinanden", () => {
  const g = { min: 0, max: 5000, trin: 50 };
  const v = { ...INGEN, farver: ["sort"] };
  assert.deepEqual(medGraenser(v, g, 500, 2000), { ...v, lav: 500, hoj: 2000 });
  assert.deepEqual(medGraenser({ ...v, lav: 1, hoj: 2 }, g, 0, 5000), v, "yderpunkterne er ingen grænse");
  assert.deepEqual(medGraenser(v, g, 9000, 5000), { ...v, lav: 4950 }, "mindst højere end det dyreste");
  assert.deepEqual(medGraenser(v, g, 1000, 200), { ...v, lav: 1000, hoj: 1050 });
  assert.deepEqual(medGraenser(v, g, -5, 99999), v);
});
