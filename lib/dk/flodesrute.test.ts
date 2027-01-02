// Flødernes rute. Et flød er 25-30 MB, og et svar over 4,5 MB når kun frem i en strøm.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const rute = readFileSync(new URL("../../app/(dk)/feed/[fil]/route.dk.ts", import.meta.url), "utf8");

test("☠️ flødet sendes i en strøm og har tid nok til at blive bygget", () => {
  assert.match(rute, /flodessvar\(xml, undefined/, "strømmen (lib/feed/prisjakt-svar.ts)");
  assert.match(rute, /arTomtFlode\(xml\)/, "et tomt flød sendes aldrig");
  assert.match(rute, /status: 503/, "læseren beholder det forrige");
  assert.doesNotMatch(rute, /new Response\(xml/);
  assert.match(rute, /export const maxDuration = 300/);
});

test("det byggede flød gemmes, så hver hentning ikke læser alle varer igen", () => {
  assert.match(rute, /anvandbarKopia\(kopi, request, logg\)/);
  assert.match(rute, /sparaEfterSvaret\(kopi, logg/);
});

test("☠️ en lukket butik har intet flød, heller ikke et gemt", () => {
  const get = rute.slice(rute.indexOf("export async function GET"));
  assert.ok(get.indexOf("aaben(") < get.indexOf("anvandbarKopia("), "læget prøves før kopien");
  const head = rute.slice(rute.indexOf("export async function HEAD"));
  assert.ok(head.includes("aaben("));
});

test("sidekortet er 3,8 MB med 12.000 varer, og sendes derfor også i en strøm", () => {
  const tekst = readFileSync(new URL("../../app/(dk)/api/tekst/[fil]/route.dk.ts", import.meta.url), "utf8");
  assert.match(tekst, /new Response\(strommatXml\(tekst\)/);
});

test("☠️ PriceRunner og GoWish har kun hemmelige adresser, og loggen får aldrig adressen", () => {
  // Som i den anden butik (Leonard 2026-11-26): på en åben adresse kan alle hente hele varelisten.
  assert.match(rute, /hemligtFlode\(fil\)/);
  assert.match(rute, /HEMLIGA_FLODEN\[hemligt\]\.namn/);
  assert.doesNotMatch(rute, /"(pricerunner|gowish)\.xml": "/, "intet åbent navn fører til flødet");
  assert.doesNotMatch(rute, /request\.url|`\/feed\/\$\{/);
});

test("☠️ uden svar fra Wix: robots.txt svarer alligevel, sidekortet og flødet siger prøv igen", () => {
  const tekst = readFileSync(new URL("../../app/(dk)/api/tekst/[fil]/route.dk.ts", import.meta.url), "utf8");
  // Fejler robots.txt, holder Google op med at læse hele butikken i op til tolv timer.
  assert.match(tekst, /hamtaInstallningar\(\)\.catch\(\(\) => null\)/);
  assert.match(tekst, /robotsTxt\(inst\?\.lage \?\? null\)/);
  for (const kilde of [tekst, rute]) assert.match(kilde, /status: 503, headers: \{[^}]*"Retry-After": "600"/);
  const get = rute.slice(rute.indexOf("export async function GET"));
  assert.ok(get.indexOf("try {") < get.indexOf("aaben("), "også læsningen af læget");
});

test("☠️ flødet læser alle billeder og filmen: et felt, der ikke er på listen, kommer aldrig med", () => {
  const data = readFileSync(new URL("./data.ts", import.meta.url), "utf8");
  const felter = /export async function hamtaHelaVaror[\s\S]*?\n}/.exec(data)?.[0] ?? "";
  assert.match(felter, /"kortbilder" \? "bilder"/);
  assert.match(felter, /"video"/);
});
