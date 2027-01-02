// Den danska butiken ska vara på danska. Provet läser varje text i koden som en kund
// kan se: texten mellan taggarna och alla strängar i sidorna, komponenterna, mejlen och
// de moduler som bygger text. Kommentarer, loggar och larmen till Leonard är svenska.
//
// Varornas och kategoriernas texter ligger i Wix och provas när de skrivs in.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

const filer = (katalog: string): string[] =>
  readdirSync(katalog, { withFileTypes: true }).flatMap((d) => {
    const vag = join(katalog, d.name);
    return d.isDirectory() ? filer(vag) : /\.tsx?$/.test(d.name) && !d.name.includes(".test.") ? [vag] : [];
  });

/** Moduler vars strängar aldrig når en kund: nycklar, loggar och larm på svenska. */
const INTE_KUND = [/^lib\/dk\/kasse\/(job|deps|flow|wix-ordre|spejl)\.ts$/, /^lib\/dk\/(data|friske|hreflang|hreflang-karta|samlingar|rader|lage|bygge|las|fortrydelse-deps|spoerg-deps|anmeldelse-deps|nyhedsbrev-deps)\.ts$/, /\/api\//];
/** Namn som får stå på svenska: en myndighet och gatuadresser. */
const EGENNAMN = [/Allmänna\s+reklamationsnämnden/g];
/** Vanliga svenska ord som inte är danska. */
const SVENSKA = /(^|[^\p{L}])(och|inte|är|att|från|för|till|av|eller hur|din varukorg|varukorg|kassan|frakt|leverans|köp|priset|varan|varor i|kundtjänst|villkoren|återbetalning|betala|beställning|mejl|lösenord|tack för|välkommen)(?![\p{L}])/iu;

function texter(fil: string): string[] {
  const kalla = ts.createSourceFile(fil, readFileSync(fil, "utf8"), ts.ScriptTarget.Latest, true, fil.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const ut: string[] = [];
  const ga = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n)) return;
    if (ts.isCallExpression(n) && /^console\./.test(n.expression.getText(kalla))) return;
    if (ts.isNewExpression(n) && n.expression.getText(kalla) === "Error") return;
    if (ts.isJsxAttribute(n) && /^(className|id|href|src|key|rel|name|type|htmlFor|role|d|viewBox|style)$/.test(n.name.getText(kalla))) return;
    if (ts.isJsxText(n)) ut.push(n.text);
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      // Ett ensamt ord med små bokstäver är en nyckel ("mejl"), och [dk-…] är en loggrad.
      if (!/^[a-zåäö_-]+$/.test(n.text) && !n.text.startsWith("[dk-")) ut.push(n.text);
    }
    ts.forEachChild(n, ga);
  };
  ga(kalla);
  return ut.map((t) => EGENNAMN.reduce((x, r) => x.replace(r, ""), t).replace(/\s+/g, " ").trim()).filter(Boolean);
}

const alla = ["app/(dk)", "components/dk", "emails/dk", "lib/dk"].flatMap(filer).concat("app/layout.dk.tsx", "app/not-found.dk.tsx", "app/error.dk.tsx", "app/global-error.dk.tsx").filter((f) => !INTE_KUND.some((r) => r.test(f)));

test("provet läser sidorna, komponenterna och mejlen", () => {
  assert.ok(alla.length > 40, String(alla.length));
  assert.ok(texter("components/dk/varevisning.tsx").includes("Læg i kurv"));
  assert.ok(texter("emails/dk/mejl.tsx").some((t) => /ordre/i.test(t)));
});

test("☠️ ingen svensk bokstav och inget svenskt ord i det en dansk kund läser", () => {
  const fel = alla.flatMap((f) => texter(f).filter((t) => /[äöÄÖ]/.test(t) || SVENSKA.test(t)).map((t) => `${f}: ${t.slice(0, 90)}`));
  assert.deepEqual(fel, []);
});

test("☠️ ord i den fælles stil (content) er oversat i dk.css", () => {
  const ord = (fil: string) => [...readFileSync(fil, "utf8").matchAll(/([^{}\n]+)\{content:"([^"]*\p{L}[^"]*)"/gu)].map((m) => [m[1].trim(), m[2].trim()] as const);
  const dansk = new Map(ord("app/dk.css"));
  assert.ok(ord("app/globals.css").length > 0);
  for (const [regel, svensk] of ord("app/globals.css")) assert.ok(dansk.has(regel) && dansk.get(regel) !== svensk, `${regel}: ${svensk}`);
});
