// Flødernes rute. Et flød er 25-30 MB, og et svar over 4,5 MB når kun frem i en strøm.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const rute = readFileSync(new URL("../../app/(dk)/feed/[fil]/route.dk.ts", import.meta.url), "utf8");

test("☠️ flødet sendes i en strøm og har tid nok til at blive bygget", () => {
  assert.match(rute, /flodessvar\(xml, request/, "strømmen og 503 i stedet for et tomt flød (lib/feed/prisjakt-svar.ts)");
  assert.doesNotMatch(rute, /new Response\(xml/);
  assert.match(rute, /export const maxDuration = 300/);
});

test("det byggede flød gemmes, så hver hentning ikke læser alle varer igen", () => {
  assert.match(rute, /anvandbarKopia\(fil, request/);
  assert.match(rute, /sparaEfterSvaret\(fil/);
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
