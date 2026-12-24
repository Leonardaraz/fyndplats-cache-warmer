// Nya hårdkodade svenska värden fälls här.
//
// Butikens kod bygger flera länder (lib/land.ts). Koden var svensk från början, och
// `SEK`, `sv-SE`, `+46` och `fyndplats.se` står på många ställen. De som fanns när
// provet skrevs står i svenska-marken.json och får stå kvar. En ny rad fäller provet,
// för annars får ett annat lands butik svenska priser, svenska datum eller en
// canonical som pekar på den svenska sidan.
//
// Fälld? Ta värdet ur LAND (lib/land.ts): LAND.valuta, LAND.locale, LAND.adress …
// Hör filen bara till den svenska butiken får den stå i listan:
//   UPPDATERA=1 node --test --experimental-strip-types lib/svenska-marken.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LISTA = "lib/svenska-marken.json";
const MARKEN: Record<string, RegExp> = {
  land: /(["'`])SE\1/g,
  valuta: /\bSEK\b/g,
  locale: /\bsv[-_]SE\b/g,
  telefon: /\+46/g,
  adress: /fyndplats\.se\b/g,
};

const filer = (katalog: string): string[] =>
  readdirSync(katalog, { withFileTypes: true }).flatMap((d) => {
    const vag = join(katalog, d.name);
    if (d.isDirectory()) return filer(vag);
    return /\.(tsx?|mjs)$/.test(d.name) && !d.name.includes(".test.") ? [vag] : [];
  });

/** Bara koden: en kommentar får nämna den svenska butiken. */
const utanKommentarer = (s: string) => s.split("\n").filter((r) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(r)).join("\n");

function rakna(): Record<string, Record<string, number>> {
  const ut: Record<string, Record<string, number>> = {};
  for (const fil of [...["app", "components", "emails", "lib"].flatMap(filer), "next.config.ts", "proxy.ts"].sort()) {
    if (fil === "lib/land.ts") continue; // där ska de stå
    const kod = utanKommentarer(readFileSync(fil, "utf8"));
    const antal = Object.entries(MARKEN).flatMap(([namn, re]) => {
      const n = [...kod.matchAll(re)].length;
      return n ? [[namn, n] as const] : [];
    });
    if (antal.length) ut[fil] = Object.fromEntries(antal);
  }
  return ut;
}

test("☠️ inga nya hårdkodade svenska värden", () => {
  const nu = rakna();
  if (process.env.UPPDATERA) writeFileSync(LISTA, `${JSON.stringify(nu, null, 1)}\n`);
  assert.ok(existsSync(LISTA), "listan saknas");
  const forr: typeof nu = JSON.parse(readFileSync(LISTA, "utf8"));
  const nya = Object.entries(nu).flatMap(([fil, antal]) =>
    Object.entries(antal).filter(([namn, n]) => n > (forr[fil]?.[namn] ?? 0)).map(([namn, n]) => `${fil}: ${namn} ${forr[fil]?.[namn] ?? 0} → ${n}`),
  );
  assert.deepEqual(nya, [], "ta värdet ur LAND i lib/land.ts, se överst i det här provet");
});

test("räkningen ser koden men inte kommentarerna", () => {
  const n = (s: string, m: string) => [...utanKommentarer(s).matchAll(MARKEN[m])].length;
  assert.equal(n('const v = "SEK"; // kr', "valuta"), 1);
  assert.equal(n("  // priset i SEK\n * SEK\n", "valuta"), 0);
  assert.equal(n('locale: "sv_SE", x: "sv-SE"', "locale"), 2);
  assert.equal(n('land === "SE" || land === \'SE\'', "land"), 2);
  assert.equal(n("https://www.fyndplats.se/x och fyndplats.seo", "adress"), 1);
});
