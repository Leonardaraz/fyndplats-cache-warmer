// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { perKatalog } from "./per-katalog.ts";

test("samma katalog och samma kategorier räknas en gång", () => {
  let antal = 0;
  const summa = perKatalog((varor: number[], kategorier: string[]) => { antal++; return varor.length * kategorier.length; });
  const varor = [1, 2, 3], kategorier = ["a", "b"];
  assert.equal(summa(varor, kategorier), 6);
  assert.equal(summa(varor, kategorier), 6);
  assert.equal(antal, 1);
});

// En ny hämtning ger nya listor. Då räknas allt om, så att en vara som just tagit
// slut inte ligger kvar i svaret.
test("en ny katalog eller en ny kategorilista räknar om", () => {
  let antal = 0;
  const summa = perKatalog((varor: number[], kategorier: string[]) => { antal++; return varor.length * kategorier.length; });
  const varor = [1, 2, 3], kategorier = ["a", "b"];
  summa(varor, kategorier);
  assert.equal(summa([1], kategorier), 2);
  assert.equal(summa(varor, ["a"]), 3);
  assert.equal(antal, 3);
});

test("ett fel sparas inte", () => {
  let antal = 0;
  const f = perKatalog((varor: number[]) => { antal++; if (antal === 1) throw new Error("tillfälligt"); return varor.length; });
  const varor = [1], kategorier: string[] = [];
  assert.throws(() => f(varor, kategorier), /tillfälligt/);
  assert.equal(f(varor, kategorier), 1);
});

// ☠️ Listan över giltiga prissidor går igenom varje vara för varje kategori och
// prisgräns. Den räknades om för varje kategorisida: 1,7 av 2,2 sekunder
// (mätt 2026-12-30), och tiden växer med antalet kategorier i kvadrat.
test("prissidornas lista räknas per katalog, och varje kategoris varor en gång", () => {
  const k = readFileSync("lib/seo/programmatic.ts", "utf8");
  for (const [namn, anrop] of [["prissidor", "prissidor"], ["kopguidesidor", "kopguidesidor"], ["intressesidor", "intressesidor"], ["intressenPerAvdelning", "intressenPerAvdelning"]]) {
    assert.match(k, new RegExp(`const ${namn} = perKatalog\\(`));
    assert.match(k, new RegExp(`return ${anrop}\\(products, collections\\);`));
  }
  assert.match(k, /const iLagerPerKategori = perKatalog\(/);
  assert.match(k, /return iLagerPerKategori\(products, collections\)\.get\(cat\.id\) \?\? \[\];/);
});
