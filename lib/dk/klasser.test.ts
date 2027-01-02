// Den danske butik bruger den svenske stilmall. Fjernes en klasse der, mister den danske side
// sit udseende uden at noget fejler: krydset i kurven og i filtrene blev til browserens egen
// grå knap (2027-01-02). Hver klasse her skal derfor findes i en stilmall eller stå på listen.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROD = join(import.meta.dirname, "..", "..");
const filer = (mappe: string): string[] =>
  readdirSync(join(ROD, mappe), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? filer(`${mappe}/${d.name}`) : [`${mappe}/${d.name}`]));
const las = (f: string) => readFileSync(join(ROD, f), "utf8");

const DANSKE = [...filer("components/dk"), ...filer("app/(dk)"), ...filer("app").filter((f) => /^app\/[^/]+\.dk\.tsx$/.test(f)), "components/kort-namn.tsx"].filter((f) => f.endsWith(".tsx"));
const css = filer("app").filter((f) => f.endsWith(".css") && !f.endsWith(".module.css")).map(las).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
const KENDT = new Set([...css.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]));

/** Navne, der kun er til at finde elementet med, og som ikke har noget udseende. */
const UDEN_STIL = new Set([
  "b2-sub-namn", "dk-blog", "dk-favoritknap", "dk-fundkort", "dk-gemmig", "wrap", "dk-konto", "dk-kontoknap", "dk-nyhedsektion", "dk-omtale-tak", "dk-omtaler", "dk-temaer",
  "farg-grupp", "farg-namn", "mm-steg-2", "om-hero-text", "om-loften", "pdp-matt", "pdp-om", "shoplista", "spec-val",
]);

test("☠️ hver klasse i den danske butik har et udseende", () => {
  const mangler = DANSKE.flatMap((f) => {
    const faste = [...las(f).matchAll(/class(?:Name)?="([^"{}]+)"/g)].flatMap((m) => m[1].split(/\s+/));
    // Det faste i en skabelon: `gtile${vist ? " active" : ""}` giver "gtile".
    const skabeloner = [...las(f).matchAll(/className=\{`([^`]*)`\}/g)].flatMap((m) => m[1].replace(/\$\{[^}]*\}/g, " ").split(/\s+/)).filter((k) => /^[a-z][\w-]*[\w]$/.test(k));
    return [...new Set([...faste, ...skabeloner])].filter((k) => k && !KENDT.has(k) && !UDEN_STIL.has(k)).map((k) => `${f}: ${k}`);
  });
  assert.deepEqual(mangler, [], "stilen findes ikke længere. Se, hvad den svenske butik bruger i stedet");
});

test("listen over klasser uden stil er ikke længere end nødvendigt", () => {
  const brugt = DANSKE.map(las).join("\n");
  assert.deepEqual([...UDEN_STIL].filter((k) => KENDT.has(k) && k !== "dk-blog" && k !== "dk-temaer" || !brugt.includes(k)), []);
});
