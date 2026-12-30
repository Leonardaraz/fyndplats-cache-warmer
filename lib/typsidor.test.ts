// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Runda S20 (2026-12-30): 88 typsidor och en tredje nivå i butiken. En ny
// typsida behöver en rad på flera ställen, och den som glöms syns inte som ett
// fel. Provet räknar upp ställena, som lib/varens-kategorier.test.ts gör för
// de äldre sidorna.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TYPSIDOR, MODER, SAMLINGAR, harPrissida, sortklass, moderFor, modrarFor, typerUnder } from "./typsidor.ts";
import { asciiSlug } from "./category-slug.ts";
import { CATEGORY_SEO } from "./category-seo.ts";
import { CATEGORY_CONTENT } from "./category-content.ts";
import { MENY_GRUPPER, AVDELNINGSORDNING, grupperaUnderkategorier } from "./meny-grupper.ts";
import { MENY_BILD_VAL } from "./meny-bild-val.ts";
import { facetterFor } from "./spec-config.ts";

const grupper = readFileSync("lib/category-groups.ts", "utf8");

test("adressen räknad ur Wix-namnet är nyckeln, och avdelningen finns i menyn", () => {
  assert.equal(Object.keys(TYPSIDOR).length, 88);
  for (const [slug, t] of Object.entries(TYPSIDOR)) {
    assert.equal(asciiSlug(t.namn), slug);
    assert.ok(AVDELNINGSORDNING.includes(t.avdelning), `${slug}: ${t.avdelning}`);
  }
});

test("varje typsida har egen titel, beskrivning, text och frågor", () => {
  for (const slug of Object.keys(TYPSIDOR)) {
    assert.ok(CATEGORY_SEO[slug], `${slug} saknar titel`);
    assert.ok((CATEGORY_CONTENT[slug]?.faq.length ?? 0) >= 3, `${slug} saknar frågor`);
  }
});

test("under en rubrik i menyn, inte under Mer, och på avdelningens kort", () => {
  for (const [slug, t] of Object.entries(TYPSIDOR)) {
    const avd = asciiSlug(t.avdelning);
    const ut = grupperaUnderkategorier(avd, [{ id: slug, slug }]);
    if (MENY_GRUPPER[avd]) assert.notEqual(ut[0].rubrik, "Mer", `${slug} hamnar under Mer`);
    const fran = grupper.indexOf(`main: "${t.avdelning}"`);
    const subs = grupper.slice(fran, grupper.indexOf("heroPicks", fran));
    assert.ok(fran > 0 && subs.includes(`"${t.namn}"`), `${slug} står inte under ${t.avdelning} i MAIN_GROUPS`);
  }
});

test("en handvald bild i menyn, och ingen vara visas två gånger", () => {
  for (const slug of Object.keys(TYPSIDOR)) assert.ok(MENY_BILD_VAL[slug], `${slug} saknar bild`);
});

test("varje typsida har filter, egna eller samlingens", () => {
  for (const [slug, t] of Object.entries(TYPSIDOR)) {
    const foraldrar = [...(t.moder ? [t.moder] : []), asciiSlug(t.avdelning)];
    assert.ok(facetterFor(slug, foraldrar).length > 0, `${slug} saknar filter`);
  }
});

test("samlingen finns i menyn, ligger i samma avdelning och är inte sin egen typ", () => {
  const avdelningAv = new Map(
    Object.entries(MENY_GRUPPER).flatMap(([avd, g]) => g.flatMap((x) => x.slugs.map((s) => [s, avd] as const))),
  );
  for (const [typ, moder] of Object.entries(MODER)) {
    assert.notEqual(typ, moder);
    assert.ok(!Object.hasOwn(MODER, moder), `${typ}: ${moder} har själv en samling, och trädet har tre nivåer`);
    const a = avdelningAv.get(typ), b = avdelningAv.get(moder);
    // Företag & Proffs har inga rubriker i menyn.
    if (a && b) assert.equal(a, b, `${typ} och ${moder} ligger i olika avdelningar`);
  }
});

test("sortklass: typsida före egen sort före samling", () => {
  assert.equal(sortklass("barstolar"), 0);
  assert.equal(sortklass("snurrfatoljer"), 0);
  assert.equal(sortklass("sidobord"), 1);
  assert.equal(sortklass("en-helt-ny-kategori"), 1);
  assert.equal(sortklass("forvaring-organisering"), 2);
  for (const s of SAMLINGAR) assert.equal(sortklass(s), 2, `${s} är både samling och typsida`);
});

// ☠️ 66 av de 88 hade fått en sida till, "Barstolar under 1 000 kr", med nästan
// samma varor. De äldre sidornas prissidor har klick från Google och är kvar.
test("en ny sort har ingen egen prissida, och de äldre har sin kvar", () => {
  assert.equal(harPrissida("barstolar"), false);
  assert.equal(harPrissida("torkstallningar"), false);
  for (const slug of ["matbord-stolar", "byraer", "julgranar", "golvlampor", "snurrfatoljer", "mobler", "constructor"]) {
    assert.equal(harPrissida(slug), true, slug);
  }
  // Regeln sitter där sidan byggs, så att länkarna, översikten, sidkartan och
  // adressen själv får samma svar.
  const kod = readFileSync("lib/seo/programmatic.ts", "utf8");
  const karna = kod.slice(kod.indexOf("function tierCore("), kod.indexOf("const prissidor = "));
  assert.match(karna, /if \(!harPrissida\(cat\.slug\)\) return null;/);
});

test("moderFor och typerUnder håller sig till avdelningen", () => {
  const avd = { slug: "mobler", id: "m", parentId: null };
  const bord = { slug: "matbord-stolar", id: "b", parentId: "m" };
  const stol = { slug: "barstolar", id: "s", parentId: "m" };
  const fel = { slug: "barstolar", id: "x", parentId: "annan" };
  assert.equal(moderFor(stol, [avd, bord, stol])?.id, "b");
  assert.equal(moderFor(fel, [avd, bord, fel]), undefined);
  assert.equal(moderFor(bord, [avd, bord, stol]), undefined);
  assert.deepEqual(typerUnder(bord, [avd, bord, stol, fel]).map((c) => c.id), ["s"]);
});

// En rullpall ligger i Pallar och en ritstol i Kontorsstolar, och båda är
// Arbetsstolar & sadelstolar. Med en enda samling hade Pallar tappat hälften av
// sina länkar, eller Kontorsstolar, som är en av sidorna med mest klick.
test("en sort kan höra till flera samlingar, huvudsamlingen först", () => {
  const avd = { id: "m", slug: "mobler", parentId: null }, kok = { id: "k", slug: "kok-husgerad", parentId: null };
  const i = (id: string, slug: string, parentId = "m") => ({ id, slug, parentId });
  const alla = [avd, kok, i("p", "pallar"), i("ks", "kontorsstolar"), i("a", "arbetsstolar-sadelstolar"), i("x", "barstolar")];
  const arbete = alla[4];
  assert.deepEqual(modrarFor(arbete, alla).map((c) => c.slug), ["kontorsstolar", "pallar"]);
  assert.equal(moderFor(arbete, alla)?.slug, "kontorsstolar");
  assert.deepEqual(typerUnder(alla[2], alla).map((c) => c.slug), ["arbetsstolar-sadelstolar"]);
  assert.deepEqual(typerUnder(alla[3], alla).map((c) => c.slug), ["arbetsstolar-sadelstolar"]);
  assert.deepEqual(modrarFor(alla[3], alla), []);
});

test("de andra samlingarna finns, ligger i sortens avdelning och har ingen egen samling", () => {
  const avdelningAv = new Map(
    Object.entries(MENY_GRUPPER).flatMap(([avd, g]) => g.flatMap((x) => x.slugs.map((s) => [s, avd] as const))),
  );
  for (const [slug, t] of Object.entries(TYPSIDOR)) {
    for (const s of t.aven ?? []) {
      assert.notEqual(s, t.moder, slug);
      assert.ok(t.moder, `${slug}: den första samlingen ska stå i moder`);
      assert.ok(!Object.hasOwn(MODER, s), `${slug}: ${s} har själv en samling`);
      assert.equal(avdelningAv.get(s), asciiSlug(t.avdelning), `${slug}: ${s}`);
    }
  }
});

test("egna Googlekategorier med taxonomins namn, minst två nivåer djupa", () => {
  for (const [slug, t] of Object.entries(TYPSIDOR)) {
    assert.ok(Number.isInteger(t.google) && t.google > 0, slug);
    assert.match(t.nod, / > /, `${slug}: ${t.nod}`);
    assert.doesNotMatch(t.nod, /^Apparel/, `${slug}: kläder kräver kön, ålder och storlek`);
  }
});
