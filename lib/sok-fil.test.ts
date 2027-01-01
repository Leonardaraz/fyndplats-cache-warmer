// Sökfilen i kolumner (lib/sok-fil.ts, 2026-12-27). Run with: `npm test`.
//
// Webbläsaren ska få EXAKT samma rader ur den nya filen som ur den gamla
// (/api/search-index), och ordförrådet ska vara det som annars byggs ur namnen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lasSokfil, packaSokfil, sokfilText, taEmotSokfil, type SokRad } from "./sok-fil.ts";
import { byggOrdforrad, normalize, ordforradUrFil, sokforslag, sokforslagINamn } from "./search.ts";

const las = (...d: string[]) => readFileSync(join(import.meta.dirname, "..", ...d), "utf8");
const H = (n: number) => n.toString(16).padStart(32, "a");
const W = "https://static.wixstatic.com/media/";
const RADER: SokRad[] = [
  { n: "Soffa 3-sits i grå sammet", s: "soffa-3-sits", i: `${W}b379ce_${H(1)}~mv2.jpg/v1/fit/w_1600,h_1600,q_90/file.jpg`, p: "2 499 kr", k: [1, 3] },
  { n: "TV-bänk 160 cm med två skåp", s: "tv-bank-160", i: `${W}b379ce_${H(2)}~mv2.jpg/v1/fit/w_1600,h_1600,q_90/file.jpg`, p: "Från 1 179 kr", o: 1, k: [2] },
  { n: "Soffbord i ek", s: "soffbord-ek", i: `${W}b379ce_${H(3)}~mv2.png/v1/fit/w_2000,h_2000,q_90/file.png`, p: "899 kr", x: ["a1b2", "c3d4"] },
  { n: "Spaljé i trä 180 cm", s: "spalje-tra", i: "/bilder/egen.jpg", p: "399 kr", k: [-3] },
  { n: "Bäddsoffa med schäslong", s: "baddsoffa", i: "", p: "4 999 kr", o: 1, k: [1], x: ["ff00"] },
];
const KAT = [{ n: "Möbler", f: -1 }, { n: "Soffor", f: 0 }, { n: "TV-bänkar", f: 0 }, { n: "Nytt", f: -1 }];
const fil = () => packaSokfil(RADER, KAT, byggOrdforrad(RADER.map((r) => r.n)));

test("raderna är desamma fram och tillbaka, med alla fält", () => {
  const ut = lasSokfil(JSON.parse(JSON.stringify(fil())));
  assert.ok(ut);
  assert.deepEqual(ut.rader, RADER);
  assert.deepEqual(ut.kat, KAT);
  // Fält som saknas saknas: `o` finns bara på slutsålda (sökrutan läser h.o === 1).
  assert.equal("o" in ut.rader[0], false);
  assert.equal("x" in ut.rader[0], false);
  assert.equal("k" in ut.rader[2], false);
});

test("en vanlig bild är bara sin nyckel i filen, och formerna står en gång", () => {
  const f = fil();
  assert.equal(f.i[0], H(1));
  assert.equal(f.i[1], H(2));
  assert.equal(f.bild.length, 2);
  assert.equal(f.i[3], "/bilder/egen.jpg", "en adress som inte är Wix står som den är");
  assert.equal(f.i[4], "");
  assert.ok(JSON.stringify(f).split(W).length === 3, "Wix adress står en gång per form");
});

test("ordförrådet ur filen är det som byggs ur namnen", () => {
  const namn = [...RADER.map((r) => r.n), "Hörnsoffa i manchester", "Soffor och fåtöljer", "Matbord 110 cm", "Matbord i ek", "Soffbord i glas", "Hallbänk", "TV-bänk i vitt"];
  const byggt = byggOrdforrad(namn);
  const ut = lasSokfil(JSON.parse(JSON.stringify(packaSokfil(RADER, KAT, byggt))))!;
  const urFil = ordforradUrFil(ut.forrad!, namn);
  assert.deepEqual(urFil.ord, byggt.ord);
  assert.deepEqual(urFil.exempel, byggt.exempel);
  const norm = namn.map(normalize);
  for (const ord of ["soffa", "soffbord ek", "tv-bänk", "matbord", "fåtöljer", "hallb", "spaljé"]) {
    for (let k = 2; k <= ord.length; k++) {
      const q = ord.slice(0, k);
      assert.deepEqual(sokforslag(urFil, q, 3), sokforslag(byggt, q, 3), q);
      assert.deepEqual(sokforslagINamn(urFil, norm, q, 3), sokforslagINamn(byggt, norm, q, 3), q);
      assert.equal(urFil.former.has(q), byggt.former.has(q), q);
    }
  }
});

// ── Bilderna sist i samma svar ──────────────────────────────────────────────
/** Svaret i bitar på `storlek` byte, som ett nät ger det. */
function strom(text: string, storlek: number): { body: ReadableStream<Uint8Array>; text: () => Promise<string> } {
  const bytes = new TextEncoder().encode(text);
  return {
    body: new ReadableStream({
      start(c) {
        for (let i = 0; i < bytes.length; i += storlek) c.enqueue(bytes.slice(i, i + storlek));
        c.close();
      },
    }),
    text: async () => text,
  };
}

test("sökningen kan börja innan bilderna har kommit, och bilderna fylls på i samma rader", async () => {
  const text = sokfilText(fil(), 1);
  assert.equal(text.split("\n").length, 2, "två rader: sökningen, sedan bilderna");
  for (const storlek of [1, 7, 64, 100_000]) {
    const ordning: string[] = [];
    let bilderna: Promise<boolean> | null = null;
    const forst = await taEmotSokfil(strom(text, storlek), (klart) => { bilderna = klart; });
    assert.ok(forst);
    ordning.push("sökbar");
    // Den första raden är de mest populära: de har sin bild direkt, för den tomma rutan.
    assert.equal(forst.rader[0].i, RADER[0].i);
    assert.equal(forst.rader.length, RADER.length);
    assert.deepEqual(forst.rader.map((r) => ({ ...r, i: "" })), RADER.map((r) => ({ ...r, i: "" })));
    assert.equal(await bilderna!, true);
    ordning.push("bilder");
    assert.deepEqual(forst.rader, RADER, `bitar om ${storlek} byte`);
    assert.deepEqual(ordning, ["sökbar", "bilder"]);
  }
});

test("tappas nätet mitt i bilderna är sökningen kvar, utan bilder", async () => {
  const text = sokfilText(fil(), 1);
  const halv = text.slice(0, text.indexOf("\n") + 40);
  let bilderna: Promise<boolean> | null = null;
  const forst = await taEmotSokfil(strom(halv, 16), (klart) => { bilderna = klart; });
  assert.ok(forst);
  assert.equal(await bilderna!, false);
  assert.equal(forst.rader[1].n, RADER[1].n);
  assert.equal(forst.rader[1].i, "");
  // Ett svar utan ström (en äldre webbläsare) läses i ett stycke.
  const utan = await taEmotSokfil({ body: null, text: async () => text }, (klart) => { bilderna = klart; });
  assert.equal(await bilderna!, true);
  assert.deepEqual(utan!.rader, RADER);
  // Fel form är ingen fil, inte ett fel längre fram.
  assert.equal(await taEmotSokfil(strom("<html>", 3), () => {}), null);
  assert.equal(await taEmotSokfil(strom("", 3), () => {}), null);
});

test("en fil som inte har rätt form är ingen fil", () => {
  const f = JSON.parse(JSON.stringify(fil()));
  for (const fel of [null, [], {}, { ...f, v: 2 }, { ...f, s: f.s.slice(1) }, { ...f, n: "soffa" }, { ...f, kat: [["Möbler", "fel"]] }, { ...f, bild: "x" }]) {
    assert.equal(lasSokfil(fel), null);
  }
  // Ett ordförråd som inte går att läsa hindrar inte sökningen: det byggs ur namnen som förut.
  const utan = lasSokfil({ ...f, f: { t: ["soffa"], a: [] } });
  assert.ok(utan);
  assert.equal(utan.forrad, null);
});

test("sökrutan läser den nya filen, och den gamla om den nya inte går att läsa", () => {
  const index = las("lib", "sok-index.ts");
  assert.match(index, /fetch\("\/api\/sokfil"/);
  assert.match(index, /"\/api\/search-index"/);
  // Båda rutterna bygger raderna med samma funktion, i sökningens ordning.
  for (const rutt of ["sokfil", "search-index"]) {
    const kalla = las("app", "api", rutt, "route.ts");
    assert.match(kalla, /const products = await sokkatalog\(await getProductsFarska\(\)\);/, rutt);
    assert.match(kalla, /await indexrader\(products\)/, rutt);
    const m = /const CACHE = "public, max-age=(\d+), s-maxage=(\d+), stale-while-revalidate=\d+";/.exec(kalla);
    assert.ok(m, rutt);
    assert.equal(m[1], m[2], rutt);
  }
});
