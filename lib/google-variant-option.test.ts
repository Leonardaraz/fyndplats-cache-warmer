import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { flodesattribut, googleAttr, krockandeGrupper, variantOptioner, variantOptionXml } from "./google-variant-option.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

test("ett par per option, i optionernas ordning, med sidans namn", () => {
  const par = variantOptioner(
    [{ option: "Färg", choice: "Svart" }, { option: "Antal", choice: "6 st" }, { option: "färg", choice: "Vit" }, { option: "", choice: "x" }],
    (n) => (n === "Antal" ? "Förpackning" : n),
  );
  assert.deepEqual(par, [{ name: "Färg", value: "Svart" }, { name: "Förpackning", value: "6 st" }]);
});

test("högst 30 par och 250 tecken", () => {
  const många = Array.from({ length: 40 }, (_, i) => ({ option: `Axel ${i}`, choice: "x".repeat(300) }));
  const par = variantOptioner(många);
  assert.equal(par.length, 30);
  assert.equal(par[0].value.length, 250);
});

test("☠️ ingen variant_option på en produkt utan varianter", () => {
  assert.equal(variantOptionXml("Hink", [{ name: "Färg", value: "Svart" }], false, esc), "");
  assert.equal(variantOptionXml("Hink", [], true, esc), "");
});

test("XML med gruppens titel och ett block per par, escapat", () => {
  const xml = variantOptionXml("Hink & lock", [{ name: "Färg", value: "Svart" }, { name: "Förpackning", value: "<6 st>" }], true, esc);
  assert.match(xml, /<g:item_group_title>Hink &amp; lock<\/g:item_group_title>/);
  assert.equal((xml.match(/<g:variant_option>/g) || []).length, 2);
  assert.match(xml, /<g:name>Förpackning<\/g:name>\s*<g:value>&lt;6 st><\/g:value>/);
});

test("googleAttr: valets namn blir rätt attribut i flödet", () => {
  assert.equal(googleAttr("Färg"), "color");
  assert.equal(googleAttr("Colour"), "color");
  assert.equal(googleAttr(" storlek "), "size");
  assert.equal(googleAttr("Längd"), "size");
  assert.equal(googleAttr("Material"), "material");
  assert.equal(googleAttr("Mönster"), "pattern");
  assert.equal(googleAttr("Förpackning"), null);
  assert.equal(googleAttr(""), null);
});

test("☠️ googleAttr: ett val som bytt namn från Storlek till Mått är fortfarande storleken", () => {
  assert.equal(googleAttr("Mått"), "size");
  assert.equal(googleAttr("MÅTT "), "size");
  // Ett namn som bara innehåller ordet är en annan axel.
  assert.equal(googleAttr("Mått efter montering av skenan"), null);
});

const val = (...par: [string, string][]) => par.map(([option, choice]) => ({ option, choice }));

test("flodesattribut: varje känd axel får sitt attribut", () => {
  assert.deepEqual(flodesattribut(val(["Färg", "Svart"], ["Mått", "120 × 60 cm"])), { color: "Svart", size: "120 × 60 cm" });
  assert.deepEqual(flodesattribut(val(["Storlek", "M"], ["Material", "Ull"], ["Mönster", "Rutig"])), { size: "M", material: "Ull", pattern: "Rutig" });
  assert.deepEqual(flodesattribut([]), {});
});

test("flodesattribut: en axel utan attribut blir storleken när storlek saknas", () => {
  assert.deepEqual(flodesattribut(val(["Förpackning", "4 st"])), { size: "4 st" });
  assert.deepEqual(flodesattribut(val(["Färg", "Svart"], ["Effekt", "500 W"], ["Typ", "A"])), { color: "Svart", size: "500 W / A" });
});

test("flodesattribut: finns storleken står den ensam så länge varianterna ändå skiljer sig åt", () => {
  assert.deepEqual(flodesattribut(val(["Storlek", "24 × 48 tum"], ["Användande", "Hängande"])), { size: "24 × 48 tum" });
});

test("☠️ flodesattribut: annars följer de andra valen med i storleken, i sidans ordning", () => {
  // Stolpfästet: 4 st och 8 st i samma mått var samma variant för Google.
  assert.deepEqual(flodesattribut(val(["Förpackning", "4 st"], ["Mått", "4x4"]), true), { size: "4 st / 4x4" });
  assert.deepEqual(flodesattribut(val(["Längd", "2,4 m"], ["Typ", "I-typ"]), true), { size: "2,4 m / I-typ" });
  // Färgen har sitt eget attribut och hör inte hemma i storleken.
  assert.deepEqual(flodesattribut(val(["Storlek", "3048 mm"], ["Förpackning", "6-pack"], ["Färg", "Vit"]), true), { size: "3048 mm / 6-pack", color: "Vit" });
  // Två axlar som båda är storlek: den andra hade annars fallit bort.
  assert.deepEqual(flodesattribut(val(["Storlek", "M"], ["Längd", "2 m"]), true), { size: "M / 2 m" });
  assert.deepEqual(flodesattribut(val(["Storlek", "M"]), true), { size: "M" });
  assert.deepEqual(flodesattribut(val(["Färg", "Svart"]), true), { color: "Svart" });
});

test("krockandeGrupper: grupperna där två varianter hade fått samma attribut", () => {
  const rader = [
    { grupp: "stolpe", val: val(["Förpackning", "4 st"], ["Mått", "4x4"]) },
    { grupp: "stolpe", val: val(["Förpackning", "8 st"], ["Mått", "4x4"]) },
    { grupp: "stolpe", val: val(["Förpackning", "2 st"], ["Mått", "6x6"]) },
    { grupp: "tavla", val: val(["Storlek", "24 × 48 tum"], ["Användande", "Hängande"]) },
    { grupp: "tavla", val: val(["Storlek", "36 × 24 tum"], ["Användande", "Hängande"]) },
    { grupp: "matta", val: val(["Färg", "Vit"], ["Mått", "4x4"]) },
    { grupp: "matta", val: val(["Färg", "Svart"], ["Mått", "4x4"]) },
    // En vara utan val, och samma attribut i två olika grupper: ingen krock.
    { grupp: "stol", val: [] },
    { grupp: "bord", val: val(["Mått", "6x6"]) },
  ];
  assert.deepEqual([...krockandeGrupper(rader)], ["stolpe"]);
  // Efteråt är varje variant i gruppen sin egen.
  const storlekar = rader.filter((r) => r.grupp === "stolpe").map((r) => flodesattribut(r.val, true).size);
  assert.deepEqual(storlekar, ["4 st / 4x4", "8 st / 4x4", "2 st / 6x6"]);
});

test("krockandeGrupper: rader utan grupp räknas inte", () => {
  assert.equal(krockandeGrupper([{ grupp: "", val: [] }, { grupp: "", val: [] }]).size, 0);
});

test("flödet tar attributen ur den delade regeln, inte ur en egen kopia", () => {
  const feed = readFileSync("app/feed/google.xml/route.ts", "utf8");
  assert.match(feed, /import \{[^}]*\bflodesattribut\b[^}]*\bgoogleAttr\b[^}]*\bkrockandeGrupper\b[^}]*\} from "@\/lib\/google-variant-option";/);
  assert.doesNotMatch(feed, /function googleAttr/);
  // Krockarna räknas på hela flödet och följer med till varje rad.
  assert.match(feed, /const krockar = krockandeGrupper\(variants\.map\(\(v\) => \(\{ grupp: v\?\.productData\?\.productId \|\| "", val: valen\(v\) \}\)\)\);/);
  assert.match(feed, /krockar\.has\(pid\)/);
  assert.match(feed, /const attrs = flodesattribut\(choices, krock\);/);
});
