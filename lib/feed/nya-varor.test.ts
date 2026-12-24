// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// En vara som publicerats efter att katalogen lästes fanns bland flödets
// varianter men inte i katalogen, så raden gick till Google utan beskrivning
// och kategori. 56 av 12 795 varor i flödet den 2026-12-23.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MAX_NYA_VAROR, medNyaVaror } from "./nya-varor.ts";

type Vara = { id: string; namn: string };
const vara = (id: string): Vara => ({ id, namn: `vara ${id}` });
const katalog = (...idn: string[]) => new Map(idn.map((id) => [id, vara(id)]));

describe("varorna som katalogen saknar hämtas på sina id", () => {
  it("frågar bara efter de saknade, en gång var, och lägger till dem", async () => {
    const fragat: string[][] = [];
    const k = katalog("a", "b");
    const alla = await medNyaVaror(k, ["a", "c", "c", "b", "d"], async (idn) => { fragat.push(idn); return idn.map(vara); });
    assert.deepEqual(fragat, [["c", "d"]]);
    assert.deepEqual([...alla.keys()], ["a", "b", "c", "d"]);
    // Katalogen som instansen håller i minnet rörs inte.
    assert.deepEqual([...k.keys()], ["a", "b"]);
  });

  it("frågar inte alls när katalogen har allt", async () => {
    const k = katalog("a", "b");
    const alla = await medNyaVaror(k, ["b", "a"], async () => assert.fail("inget anrop behövs"));
    assert.deepEqual([...alla.keys()], ["a", "b"]);
  });

  it("delar upp frågan i hundra åt gången, Wix gräns", async () => {
    const storlekar: number[] = [];
    const nya = Array.from({ length: 230 }, (_, i) => `n${i}`);
    const alla = await medNyaVaror(katalog("a"), nya, async (idn) => { storlekar.push(idn.length); return idn.map(vara); });
    assert.deepEqual(storlekar, [100, 100, 30]);
    assert.equal(alla.size, 231);
  });

  it("ett fel hos Wix fäller aldrig flödet: raden går som förut", async () => {
    let anrop = 0;
    const nya = Array.from({ length: 150 }, (_, i) => `n${i}`);
    const alla = await medNyaVaror(katalog("a"), nya, async (idn) => {
      anrop++;
      if (anrop === 1) throw new Error("429");
      return idn.map(vara);
    });
    assert.equal(anrop, 2);
    assert.equal(alla.size, 51);
  });

  it("☠️ saknas för många är katalogen trasig: då frågar vi inte Wix om tusentals varor", async () => {
    const nya = Array.from({ length: MAX_NYA_VAROR + 1 }, (_, i) => `n${i}`);
    const alla = await medNyaVaror(katalog("a"), nya, async () => assert.fail("inget anrop"));
    assert.equal(alla.size, 1);
  });
});

describe("Google-flödet använder dem", () => {
  const f = readFileSync("app/feed/google.xml/route.ts", "utf8");
  it("både kategorin och raden läser ur den kompletta listan", () => {
    assert.match(f, /const byId = await medNyaVaror\(\s*new Map\(products\.map\(\(p\) => \[p\.id, p\]\)\),/);
    assert.match(f, /\(idn\) => getProdukterForId\(idn\)/);
    assert.match(f, /feedItem\(v, byId\.get\(pid\),/);
    assert.match(f, /taxonomyFor\(byId\.get\(pid\), byColId\)/);
  });
  it("en dold vara frågas inte efter: den blir ingen rad", () => {
    assert.match(f, /\.filter\(\(v[^)]*\) => v\?\.productData\?\.visible !== false && v\?\.visible !== false\)/);
  });
});
