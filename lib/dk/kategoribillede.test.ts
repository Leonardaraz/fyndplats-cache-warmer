// Hver liste med kategorier har kategoriernes billeder (2026-12-31), som i den svenske
// butik (lib/kategori-bild.test.ts). Prøven læser koden: hvert link til en kategori har
// et billede, eller står i UNDTAGELSER med sin grund.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const ROD = join(import.meta.dirname, "..", "..");
const laes = (...p: string[]) => readFileSync(join(ROD, ...p), "utf8");
const filer = (kat: string): string[] =>
  readdirSync(join(ROD, kat), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? filer(join(kat, d.name)) : d.name.endsWith(".tsx") ? [join(kat, d.name)] : []));

const BILLEDE = /<(?:Kategoribillede|Menubillede|Image)\b/;
const UNDTAGELSER: [string, RegExp, string][] = [
  ["app/(dk)/blog/[slug]/page.dk.tsx", /Se alle varer/, "en knap, ingen liste"],
  ["app/(dk)/kategori/[slug]/[pris]/page.dk.tsx", /Se alle \{midtI/, "en knap, ingen liste"],
  ["app/(dk)/kategorier/page.dk.tsx", /^\s*\{a\.name\}\s*$/, "rækkens overskrift"],
  ["app/(dk)/page.dk.tsx", /^\s*Se alle <span/, "linket ved overskriften"],
  ["components/dk/menu.tsx", /^\s*\{a\.navn\}\s*$/, "menulinjen i sidehovedet; panelet har billederne"],
  ["components/dk/naboer.tsx", /n\.plads|pbrowse-pil/, "tælleren og udgangen i bladringen"],
  ["components/dk/prislinks.tsx", /Under \{kr\(g\)\}/, "samme kategori efter pris"],
  ["components/dk/ramme.tsx", /^\s*\{a\.navn\}\s*$/, "sidefoden"],
];

/** Hvert link (<a>, <Link>) til en kategori: starttag og indhold. */
function kategorilinks(kode: string): { tag: string; inde: string }[] {
  const ud: { tag: string; inde: string }[] = [];
  const start = /<(a|Link)\b/g;
  for (let m = start.exec(kode); m; m = start.exec(kode)) {
    let i = m.index + m[0].length;
    let dyb = 0;
    let citat = "";
    for (; i < kode.length; i++) {
      const t = kode[i];
      if (citat) { if (t === citat) citat = ""; continue; }
      if (dyb === 0 && t === '"') { citat = '"'; continue; }
      if (t === "{") dyb++;
      else if (t === "}") dyb--;
      else if (t === ">" && dyb === 0) break;
    }
    const tag = kode.slice(m.index, i + 1);
    // k.href og link(k.href): søgefeltets og søgesidens kategorier.
    if (!/\/kategori\/\$\{|\bk\.href\b/.test(tag) || tag.endsWith("/>")) continue;
    ud.push({ tag, inde: kode.slice(i + 1, kode.indexOf(`</${m[1]}>`, i)) });
  }
  return ud;
}

describe("kategoriernes billeder", () => {
  it("hvert link til en kategori har et billede, eller står blandt undtagelserne", () => {
    const uden: string[] = [];
    let med = 0;
    for (const fil of [...filer("app/(dk)"), ...filer("components/dk")]) {
      for (const { inde } of kategorilinks(laes(fil))) {
        if (BILLEDE.test(inde)) med++;
        else if (!UNDTAGELSER.some(([f, r]) => f === fil && r.test(inde))) uden.push(`${fil}: ${inde.replace(/\s+/g, " ").trim().slice(0, 80)}`);
      }
    }
    assert.deepEqual(uden, []);
    assert.ok(med >= 14, `kun ${med} links med billede`);
  });

  it("knapperne øverst på kategorisiden har de samme billeder som menuen", () => {
    assert.match(laes("app", "(dk)", "kategori", "[slug]", "page.dk.tsx"), /billede: kategoribilleder\(butik\)\[k\._id\]/);
    assert.match(laes("app", "(dk)", "api", "menu", "route.dk.ts"), /Response\.json\(kategoribilleder\(await hamtaKatalog\(\)\)/);
  });

  it("siden, der ikke findes, viser afdelingerne", () => {
    const side = laes("app", "not-found.dk.tsx");
    assert.match(side, /<Kategoribillede id=\{a\.adresse\} \/>/);
    assert.match(side, /menyAv\(await hamtaKatalog\(\)\)/);
  });

  it("billederne hentes én gang, senest 1,2 s efter at siden er klar, og en liste henter dem ikke selv", () => {
    const kode = laes("components", "dk", "kategoribillede.tsx");
    assert.match(kode, /requestIdleCallback\(\(\) => void hentKategoribilleder\(\), \{ timeout: 1200 \}\)/);
    assert.equal(kode.match(/fetch\(/g)?.length, 1);
    assert.equal(laes("components", "dk", "menu.tsx").match(/useEffect\(\(\) => forvarmKategoribilleder\(\), \[\]\)/g)?.length, 2);
    // Findes der intet billede, vises tegnet eller slet ingen ramme.
    assert.match(kode, /if \(!billede && \(billeder \|\| reserve\)\) return <>\{reserve\}<\/>;/);
  });

  it("den sidste rude fylder rækken på Om os, som i Sverige (lib/rutnat-hal.test.ts)", () => {
    const side = laes("app", "(dk)", "om-os", "page.dk.tsx");
    assert.match(side, /<Link className="om-kat om-kat-alla" href="\/kategorier" prefetch=\{false\}>/);
    assert.doesNotMatch(side, /afdelinger\.slice\(0, 10\)/);
  });
});
