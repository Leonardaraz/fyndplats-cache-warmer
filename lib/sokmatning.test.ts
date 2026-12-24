// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Sökningarna till Google Analytics (granskningen 2026-12-23). Butiken byter
// sida utan omladdning, så Googles egen sökmätning såg 15 sökningar på fyra
// veckor av 5 800 besök. Nu skickas de av butiken själv.
import "./prov-tsx.mjs";
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { nyaFilterval, sokordForMatning, trackFilter, trackSearch } = await import("./analytics.ts");

describe("ordet som skickas", () => {
  it("är det kunden skrev, med små bokstäver och enkla mellanslag", () => {
    assert.equal(sokordForMatning("  Växthus   2 x 3 m "), "växthus 2 x 3 m");
  });
  it("kapas vid hundra tecken, Googles gräns", () => {
    assert.equal(sokordForMatning("a".repeat(300))?.length, 100);
  });
  it("☠️ skickas aldrig när det ser ut som en person: e-post, telefon eller personnummer", () => {
    for (const t of ["kund@example.com", "0701234567", "070-123 45 67", "+46 70 123 45 67", "19121212-1212", "order 1234567"]) {
      assert.equal(sokordForMatning(t), null, t);
    }
  });
  it("mått, effekt och ordernummer med fem siffror går fram", () => {
    for (const t of ["markis 300x250 cm", "elverk 8000w", "soffa under 3000", "10413"]) assert.equal(sokordForMatning(t), t);
  });
  it("tomt är ingen sökning", () => {
    assert.equal(sokordForMatning("   "), null);
  });
});

describe("händelserna", () => {
  let skickat: [string, Record<string, unknown>][];
  beforeEach(() => {
    skickat = [];
    (globalThis as Record<string, unknown>).window = {
      location: { href: "https://www.fyndplats.se/sok?q=prov" },
      gtag: (_: string, namn: string, p: Record<string, unknown>) => skickat.push([namn, p]),
    };
  });

  it("en sökning är en händelse med Googles eget namn och fält", () => {
    trackSearch("Växthus", 12);
    assert.deepEqual(skickat.map(([n, p]) => [n, p.search_term]), [["search", "växthus"]]);
  });
  it("samma sökning räknas en gång: listan, bakåt och valet av en vara är samma sökning", () => {
    trackSearch("kattlåda", 8);
    trackSearch("Kattlåda ", 8);
    trackSearch("kattlåda");
    assert.equal(skickat.length, 1);
    trackSearch("hundbur", 3);
    assert.equal(skickat.length, 2);
  });
  it("en sökning utan träff får en egen händelse: det kunderna vill ha men inte hittar", () => {
    trackSearch("rymdraket", 0);
    assert.deepEqual(skickat.map(([n, p]) => [n, p.search_term]), [["search", "rymdraket"], ["search_no_results", "rymdraket"]]);
  });
  it("en spärrad sökning skickar ingenting", () => {
    trackSearch("kund@example.com", 0);
    assert.equal(skickat.length, 0);
  });
});

describe("var de skickas", () => {
  it("söksidan skickar när träffarna är framme, på båda vägarna", () => {
    const vy = readFileSync("components/sok-vy.tsx", "utf8");
    assert.match(vy, /const traffar = klar \? klar\.traffar\.length : null;\s*useEffect\(\(\) => \{\s*if \(term && traffar !== null\) trackSearch\(term, traffar\);\s*\}, \[term, traffar\]\);/);
  });
  it("sökrutan skickar när kunden väljer en vara eller en kategori ur träffarna, inte ur de populära", () => {
    const ruta = readFileSync("components/searchbox.tsx", "utf8");
    assert.match(ruta, /const valt = \(\) => \{ if \(!isPopular\) trackSearch\(q\); \};/);
    assert.match(ruta, /const goProduct = [^\n]*valt\(\);/);
    assert.match(ruta, /const goKategori = [^\n]*valt\(\);/);
  });
});

describe("filtren i listorna", () => {
  it("det kunden lade till är det som finns i den nya adressen men inte i den gamla", () => {
    assert.deepEqual(nyaFilterval("", "farg=svart"), ["farg:svart"]);
    assert.deepEqual(nyaFilterval("?farg=svart", "farg=svart%2Cvit"), ["farg:vit"]);
    assert.deepEqual(nyaFilterval("?q=soffa&farg=svart", "q=soffa&farg=svart&pris=0-2000&sortera=billigast"), ["pris:0-2000", "sortera:billigast"]);
  });
  it("ett filter som tas bort räknas inte, och resten av adressen är inget filter", () => {
    assert.deepEqual(nyaFilterval("?farg=svart&rea=1", "farg=svart"), []);
    assert.deepEqual(nyaFilterval("?q=soffa&utm_source=x", "q=soffa&utm_source=x"), []);
  });
  it("skickas med Googles egna fält, så att de syns utan inställningar", () => {
    const skickat: [string, Record<string, unknown>][] = [];
    (globalThis as Record<string, unknown>).window = {
      location: { href: "https://www.fyndplats.se/kategori/mobler" },
      gtag: (_: string, namn: string, p: Record<string, unknown>) => skickat.push([namn, p]),
    };
    trackFilter("", "farg=svart&lager=1");
    assert.deepEqual(skickat.map(([n, p]) => [n, p.content_type, p.content_id]), [
      ["select_content", "filter", "farg:svart"],
      ["select_content", "filter", "lager:1"],
    ]);
  });
  it("listan skickar när adressen byts av ett val, före bytet", () => {
    const lista = readFileSync("components/shopbrowser.tsx", "utf8");
    assert.match(lista, /if \(url !== current\) \{\s*trackFilter\(window\.location\.search, qs\);\s*window\.history\.replaceState\(null, "", url\);/);
  });
});
