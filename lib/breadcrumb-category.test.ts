// Repot kör node --test (se package.json) — syskonmodulen importeras MED .ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { huvudfras, valjBrodsmula, type BrodsmuleKategori } from "./breadcrumb-category.ts";
import { modrarFor, sortklass } from "./typsidor.ts";
import { asciiSlug } from "./category-slug.ts";
import { categoryIndexable, countPerCategoryPage } from "./category-threshold.ts";

const kat = (id: string, parentId: string | null = null): BrodsmuleKategori => ({ id, name: id, slug: id, parentId });

const hem = kat("hem-inredning");
const mobler = kat("mobler");
const fatoljer = kat("fatoljer", "mobler");
const snurr = kat("snurrfatoljer", "mobler");
const forvaring = kat("forvaring-organisering", "hem-inredning");
const byraer = kat("byraer", "mobler");
const tunn = kat("tunn-kategori", "mobler");
const alla = [hem, mobler, fatoljer, snurr, forvaring, byraer, tunn];

const antal = new Map([
  ["hem-inredning", 1739], ["mobler", 878], ["fatoljer", 264], ["snurrfatoljer", 18],
  ["forvaring-organisering", 390], ["byraer", 27], ["tunn-kategori", 3],
]);
const valj = (egna: BrodsmuleKategori[], n = antal) => valjBrodsmula(egna, alla, n, categoryIndexable);

test("den smalaste underkategorin vinner, och avdelningen är dess förälder", () => {
  // Snurrfåtöljer (18) och inte Fåtöljer (264): det är den smala sidan som
  // saknar länkar från sina egna produkter.
  const b = valj([mobler, fatoljer, snurr]);
  assert.equal(b.underkategori?.slug, "snurrfatoljer");
  assert.equal(b.avdelning?.slug, "mobler");
});

test("avdelningen följer underkategorin, inte ordningen i produktens kategorier", () => {
  // En byrå ligger i både Hem & Inredning (med Förvaring) och Möbler (med
  // Byråer). Kedjan ska hänga ihop: Möbler / Byråer, inte Hem & Inredning / Byråer.
  const b = valj([hem, forvaring, mobler, byraer]);
  assert.equal(b.underkategori?.slug, "byraer");
  assert.equal(b.avdelning?.slug, "mobler");
});

test("en tunn underkategori (1–4 produkter) hoppas över, eftersom sidan är noindex", () => {
  const b = valj([mobler, fatoljer, tunn]);
  assert.equal(b.underkategori?.slug, "fatoljer");
  assert.equal(valj([mobler, tunn]).underkategori, undefined);
  assert.equal(valj([mobler, tunn]).avdelning?.slug, "mobler");
});

test("lika många produkter avgörs på sluggen, så att valet är stabilt", () => {
  const n = new Map(antal);
  n.set("fatoljer", 18);
  assert.equal(valj([mobler, snurr, fatoljer], n).underkategori?.slug, "fatoljer");
  assert.equal(valj([mobler, fatoljer, snurr], n).underkategori?.slug, "fatoljer");
});

test("utan indexerbar underkategori gäller den gamla regeln", () => {
  assert.deepEqual(valj([hem, mobler]), { avdelning: hem });
  assert.deepEqual(valj([fatoljer], new Map()), { avdelning: fatoljer });
  assert.deepEqual(valj([]), { avdelning: undefined });
});

test("en underkategori vars förälder inte är en avdelning hoppas över", () => {
  const djup = kat("djup", "fatoljer");
  const foraldralos = kat("foraldralos", "finns-inte");
  const n = new Map(antal);
  n.set("djup", 12);
  n.set("foraldralos", 12);
  const b = valjBrodsmula([mobler, djup, foraldralos], [...alla, djup, foraldralos], n, categoryIndexable);
  assert.deepEqual(b, { avdelning: mobler });
});

// ── Tre nivåer: avdelning › samling › typ (runda S20, 2026-12-30) ───────────
const REGLER = { sortklass, modrarFor };
const avd = (namn: string): BrodsmuleKategori => ({ id: asciiSlug(namn), name: namn, slug: asciiSlug(namn), parentId: null });
const under = (namn: string, a: BrodsmuleKategori): BrodsmuleKategori => ({ id: asciiSlug(namn), name: namn, slug: asciiSlug(namn), parentId: a.id });
const M = avd("Möbler"), H = avd("Hem & Inredning"), F = avd("Skönhet & Hälsa");
const trad = {
  bord: under("Matbord & stolar", M), barstolar: under("Barstolar", M), pallar: under("Pallar", M),
  skrivbord: under("Skrivbord", M), hoj: under("Höj- & sänkbara skrivbord", M),
  massagestolar: under("Massagestolar", M), fatoljer: under("Fåtöljer", M), massage: under("Massage & Återhämtning", F),
  sidobord: under("Sidobord", M), avlastning: under("Avlastningsbord & konsolbord", M),
  hall: under("Klädhängare & hallmöbler", M), skoskap: under("Skoskåp & skobänkar", M),
  dekoration: under("Dekoration & Prydnad", H), vaxter: under("Konstväxter", H),
  kontorsstolar: under("Kontorsstolar", M), arbete: under("Arbetsstolar & sadelstolar", M),
};
const trädet = [M, H, F, ...Object.values(trad)];
const n20 = new Map(Object.values(trad).map((c) => [c.id, 60]));
n20.set("matbord-stolar", 220).set("massage-aterhamtning", 40).set("fatoljer", 280).set("dekoration-prydnad", 90)
  .set("konstvaxter", 180).set("avlastningsbord-konsolbord", 30).set("kladhangare-hallmobler", 76).set("skoskap-skobankar", 88);
const smula = (namn: string, ...egna: BrodsmuleKategori[]) => {
  const b = valjBrodsmula(egna, trädet, n20, categoryIndexable, { ...REGLER, namn });
  return [b.avdelning?.slug, b.moder?.slug, b.underkategori?.slug].filter(Boolean).join("/");
};

test("samlingen och typen visas båda, så att ingen gammal sida tappar sina länkar", () => {
  assert.equal(smula("Barstolar 2-pack i sammet", trad.bord, trad.barstolar), "mobler/matbord-stolar/barstolar");
  assert.equal(smula("Elektriskt skrivbord 140 cm", trad.skrivbord, trad.hoj), "mobler/skrivbord/hoj-sankbara-skrivbord");
});

test("en sort med flera samlingar visas under den varan ligger i", () => {
  assert.equal(smula("Rullpall i konstläder", trad.pallar, trad.arbete), "mobler/pallar/arbetsstolar-sadelstolar");
  assert.equal(smula("Ritstol med fotring", trad.kontorsstolar, trad.arbete), "mobler/kontorsstolar/arbetsstolar-sadelstolar");
  assert.equal(smula("Sadelstol på hjul", trad.pallar, trad.kontorsstolar, trad.arbete), "mobler/kontorsstolar/arbetsstolar-sadelstolar");
  assert.equal(smula("Arbetsstol för verkstaden", trad.arbete), "mobler/arbetsstolar-sadelstolar");
});

test("samlingen visas bara när varan själv ligger där och sidan får indexeras", () => {
  // En massagestol för kontoret ligger inte i Fåtöljer.
  assert.equal(smula("Massagekontorsstol", trad.massagestolar), "mobler/massagestolar");
  const tunt = new Map(n20).set("matbord-stolar", 3);
  const b = valjBrodsmula([trad.bord, trad.barstolar], trädet, tunt, categoryIndexable, { ...REGLER, namn: "Barstol" });
  assert.equal(b.moder, undefined);
  assert.equal(b.underkategori?.slug, "barstolar");
});

test("sorten vinner över en samling som är mindre", () => {
  // Förut: 37 massagefåtöljer visades under Massage & Återhämtning, och
  // konstväxterna hade bytt till Dekoration så fort den blev mindre.
  assert.equal(smula("Massagefåtölj med fotpall – tio punkter", trad.massage, trad.massagestolar, trad.fatoljer), "mobler/fatoljer/massagestolar");
  assert.equal(smula("Konstgjort olivträd 179 cm", trad.dekoration, trad.vaxter), "hem-inredning/konstvaxter");
});

test("mellan två sorter vinner den som varans namn säger", () => {
  assert.equal(smula("Smalt sidobord med tygficka – 49 × 19 cm", trad.avlastning, trad.sidobord), "mobler/sidobord");
  assert.equal(smula("Smalt skoskåp med tre fällbara fack", trad.hall, trad.skoskap), "mobler/skoskap-skobankar");
  assert.equal(smula("Hallmöbel med sittbänk och skohylla", trad.hall, trad.skoskap), "mobler/kladhangare-hallmobler");
  // Säger namnet inget gäller den smalaste, som förut.
  assert.equal(smula("Smalt bord i glas", trad.avlastning, trad.sidobord), "mobler/avlastningsbord-konsolbord");
});

test("utan reglerna räknas brödsmulan som förut", () => {
  const b = valjBrodsmula([trad.massage, trad.massagestolar], trädet, n20, categoryIndexable);
  assert.equal(b.underkategori?.slug, "massage-aterhamtning");
  assert.equal(b.moder, undefined);
});

test("huvudfrasen slutar vid prepositionen, tankstrecket och kommat", () => {
  assert.equal(huvudfras("Smalt sidobord med eluttag och USB – 45 cm"), "smalt sidobord");
  assert.equal(huvudfras("Pop up-paviljong – 3 × 3 m"), "pop up-paviljong");
  assert.equal(huvudfras("Hörnsoffa, grå"), "hörnsoffa");
  assert.equal(huvudfras("  Barstol  "), "barstol");
});

test("countPerCategoryPage räknar varje produkt en gång per kategori", () => {
  const n = countPerCategoryPage([{ collectionIds: ["a", "b"] }, { collectionIds: ["a"] }, {}], []);
  assert.equal(n.get("a"), 2);
  assert.equal(n.get("b"), 1);
  assert.equal(n.size, 2);
});

test("produktsidan, kategorisidan och sitemapen räknar på samma sätt", () => {
  // Brödsmulan får bara länka till en sida som indexeras, och det avgör
  // sitemapens räkning. Två egna räkneloopar hade kunnat glida isär.
  // Kategorisidans robots-tagg räknade själv, bara på produkter direkt i
  // kategorin, och gav Verktyg & Fordon (i dag Verktyg & Maskiner) noindex
  // (uppmätt 2026-10-11).
  const sida = readFileSync("app/produkt/[slug]/page.tsx", "utf8");
  // Alla tre räknar med seoAntalPerKategori, som också håller
  // säsongskategorierna i index (lib/category-threshold.ts).
  assert.match(sida, /const antalPerSida = seoAntalPerKategori\(forListings\(all\), all, cols\);/);
  assert.match(sida, /valjBrodsmula\(egna, navCols, antalPerSida, categoryIndexable, \{ namn, sortklass, modrarFor \}\)/);
  const karta = readFileSync("lib/site-urls.ts", "utf8");
  assert.match(karta, /const allaProdukter = await getProducts\(\);/);
  assert.match(karta, /seoAntalPerKategori\(forListings\(allaProdukter\), allaProdukter, collections\)/);
  assert.doesNotMatch(karta, /catCounts\.set\(/, "sitemapen ska inte räkna i en egen loop");
  const kategori = readFileSync("app/kategori/[slug]/page.tsx", "utf8");
  assert.match(kategori, /seoAntalPerKategori\(forListings\(products\), products, cols\)\.get\(c\.id\)/);
});
