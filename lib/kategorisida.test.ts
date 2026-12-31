// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Kategorisidans tre nivåer och säsongssidan utan köpbara varor (runda S20,
// 2026-12-30). Sidan är en serverkomponent mot Wix, så provet läser källan,
// som lib/stamningsfoto.test.ts och lib/breadcrumb-category.test.ts gör.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MENY_BILD_VAL } from "./meny-bild-val.ts";
import { TYPSIDOR } from "./typsidor.ts";

const sida = readFileSync("app/kategori/[slug]/page.tsx", "utf8");
const listor = readFileSync("lib/list-pages.ts", "utf8");
const produkter = readFileSync("lib/products.ts", "utf8");

test("samlingen står i brödsmulan och i märkningen, mellan avdelningen och typen", () => {
  assert.match(sida, /const moder = moderFor\(active, collections\);/);
  assert.match(sida, /const stig = \[parent, moder, active\]\.filter\(/);
  // Samma lista ritar brödsmulan och BreadcrumbList, så att de inte kan säga olika.
  assert.match(sida, /\.\.\.stig\.map\(\(c, i\) => \(\{ "@type": "ListItem", position: i \+ 3,/);
  assert.match(sida, /stig\.slice\(0, -1\)\.map\(\(c\) => \(/);
});

test("en samling visar sina typer som knappar, en avdelning alla sina underkategorier", () => {
  assert.match(sida, /const barn = active\.parentId \? typerUnder\(active, collections\) : collections\.filter\(\(c\) => c\.parentId === active\.id\);/);
  // Typerna sist på avdelningen: samlingarna är de som syns före "Visa alla".
  assert.match(sida, /Number\(moderFor\(a, collections\) !== undefined\) - Number\(moderFor\(b, collections\) !== undefined\)/);
});

test("en typsida utan egna filter får samlingens, inte avdelningens", () => {
  const f = listor.slice(listor.indexOf("export function specDefsFor"), listor.indexOf("export async function specNycklarFor"));
  assert.match(f, /const moder = moderFor\(active, collections\);\n\s+const foraldrar: string\[\] = moder \? \[moder\.slug\] : \[\];/);
});

test("säsongssidan utan köpbara varor visar de slutsålda i stället för ett tomt rutnät", () => {
  assert.match(produkter, /medSasong\(used, products, raa, SASONGSKATEGORIER\)/);
  assert.match(sida, /list\.length === 0 \? \(\s+<Sasongsslut/);
  assert.match(sida, /slutsaldaIKategorin\(active, collections, allProducts\)/);
});

// Bildens poäng säger hur ren bilden är, inte om den visar sidans vara: Handverktyg
// fick ett smalt vattenpass. Menyn har en granskad bild för varje kategori, så den
// går före. Är varan slut eller dold faller sidan tillbaka på poängen som förut.
test("sidan och knapparna visar menyns granskade bild", () => {
  assert.match(sida, /const vald = KATEGORI_HERO_PRODUKT\[slug\] \?\? MENY_BILD_VAL\[slug\];/);
  for (const slug of Object.keys(TYPSIDOR)) assert.ok(MENY_BILD_VAL[slug], `${slug} saknar bild i lib/meny-bild-val.ts`);
});

test("texten på säsongssidan har luft före korten", () => {
  assert.match(readFileSync("app/globals.css", "utf8"), /\.sasongsslut\{[^}]*margin:/);
});
