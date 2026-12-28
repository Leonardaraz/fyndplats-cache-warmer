import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { googleAttr, variantOptioner, variantOptionXml } from "./google-variant-option.ts";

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

test("flödet tar attributen ur den delade regeln, inte ur en egen kopia", () => {
  const feed = readFileSync("app/feed/google.xml/route.ts", "utf8");
  assert.match(feed, /import \{[^}]*\bgoogleAttr\b[^}]*\} from "@\/lib\/google-variant-option";/);
  assert.doesNotMatch(feed, /function googleAttr/);
});
