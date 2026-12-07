// iOS 26.0: fasta element hamnar för högt efter tangentbordet (lib/ios-forskjutning.ts).
// Skriptet körs mot en låtsasmiljö: en visualViewport som rapporterar Safaris
// förskjutning, och ett <html> som tar emot attributet och variabeln.
// Run: node --test --experimental-strip-types lib/ios-forskjutning.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { IOS_FORSKJUTNING_SKRIPT, nedForskjutning } from "./ios-forskjutning.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");

type Fn = () => void;
function miljo(start: { offsetTop?: number; scale?: number; aktiv?: { tagName: string; type?: string; isContentEditable?: boolean } | null } = {}) {
  const lyss: Record<string, Fn[]> = {};
  const lagg = (nyckel: string) => (t: string, f: Fn) => (lyss[`${nyckel}:${t}`] ??= []).push(f);
  const vv = { offsetTop: start.offsetTop ?? 0, scale: start.scale ?? 1, addEventListener: lagg("vv") };
  const stil = new Map<string, string>();
  const attr = new Set<string>();
  const documentElement = {
    style: { setProperty: (k: string, v: string) => stil.set(k, v), removeProperty: (k: string) => stil.delete(k) },
    setAttribute: (k: string) => attr.add(k),
    removeAttribute: (k: string) => attr.delete(k),
  };
  const document = { documentElement, activeElement: start.aktiv ?? null, addEventListener: lagg("doc") };
  const window = {
    visualViewport: vv,
    scrollX: 0,
    scrollY: 900,
    rullningar: 0,
    scrollTo() { this.rullningar++; },
    addEventListener: lagg("win"),
  };
  let tid = 0;
  const vantar = new Map<number, Fn>();
  const ctx = {
    window,
    document,
    Math,
    setTimeout: (f: Fn) => { vantar.set(++tid, f); return tid; },
    clearTimeout: (id: number) => vantar.delete(id),
  };
  vm.runInNewContext(IOS_FORSKJUTNING_SKRIPT, ctx);
  return {
    vv, stil, attr, document, window,
    skicka(nyckel: string) { for (const f of lyss[nyckel] ?? []) f(); },
    vanta() { for (let i = 0; i < 10 && vantar.size; i++) { const [id, f] = vantar.entries().next().value!; vantar.delete(id); f(); } },
  };
}

describe("förskjutningen läses bara när den är Safaris fel", () => {
  it("frisk webbläsare: ingenting sätts", () => {
    const m = miljo();
    m.skicka("vv:resize");
    m.vanta();
    assert.equal(m.attr.size, 0);
    assert.equal(m.stil.size, 0);
  });

  it("☠️ kvar efter tangentbordet: de fasta elementen flyttas ned lika mycket", () => {
    const m = miljo({ offsetTop: 370.4 });
    assert.ok(m.attr.has("data-vv-ned"));
    assert.equal(m.stil.get("--vv-ned"), "370px");
    m.vv.offsetTop = 0;
    m.skicka("vv:resize");
    m.vanta();
    assert.equal(m.attr.size, 0, "försvinner felet tas kompensationen bort");
  });

  it("medan en textruta har fokus är förskjutningen tangentbordets egen", () => {
    const m = miljo({ offsetTop: 300, aktiv: { tagName: "INPUT", type: "search" } });
    assert.equal(m.attr.size, 0);
    const t = miljo({ offsetTop: 300, aktiv: { tagName: "TEXTAREA" } });
    assert.equal(t.attr.size, 0);
    const k = miljo({ offsetTop: 300, aktiv: { tagName: "DIV", isContentEditable: true } });
    assert.equal(k.attr.size, 0);
  });

  it("en kryssruta eller knapp med fokus öppnar inget tangentbord", () => {
    assert.ok(miljo({ offsetTop: 300, aktiv: { tagName: "INPUT", type: "checkbox" } }).attr.has("data-vv-ned"));
    assert.ok(miljo({ offsetTop: 300, aktiv: { tagName: "BUTTON" } }).attr.has("data-vv-ned"));
  });

  it("inzoomad sida: förskjutningen hör till zoomen", () => {
    assert.equal(miljo({ offsetTop: 300, scale: 1.6 }).attr.size, 0);
  });

  it("fokus i en textruta tar bort kompensationen direkt", () => {
    const m = miljo({ offsetTop: 370 });
    assert.ok(m.attr.has("data-vv-ned"));
    m.document.activeElement = { tagName: "INPUT", type: "text" };
    m.skicka("doc:focusin");
    m.vanta();
    assert.equal(m.attr.size, 0);
  });

  it("när tangentbordet stängts och felet sitter kvar puttas sidan en gång", () => {
    const m = miljo({ offsetTop: 0, aktiv: { tagName: "INPUT", type: "search" } });
    m.vv.offsetTop = 370;
    m.document.activeElement = null;
    m.skicka("doc:focusout");
    m.vanta();
    assert.equal(m.window.rullningar, 1);
    assert.equal(m.stil.get("--vv-ned"), "370px");
    const frisk = miljo({ aktiv: { tagName: "INPUT", type: "search" } });
    frisk.document.activeElement = null;
    frisk.skicka("doc:focusout");
    frisk.vanta();
    assert.equal(frisk.window.rullningar, 0, "en frisk Safari rullas inte");
  });

  it("utan visualViewport (gamla webbläsare) gör skriptet ingenting", () => {
    assert.doesNotThrow(() => vm.runInNewContext(IOS_FORSKJUTNING_SKRIPT, { window: {}, document: {}, Math }));
  });

  it("samma regel som den rena funktionen", () => {
    assert.equal(nedForskjutning(0, 1, false), 0);
    assert.equal(nedForskjutning(0.4, 1, false), 0);
    assert.equal(nedForskjutning(370.4, 1, false), 370);
    assert.equal(nedForskjutning(370, 1, true), 0);
    assert.equal(nedForskjutning(370, 1.6, false), 0);
    assert.equal(nedForskjutning(-12, 1, false), 0);
  });
});

describe("skriptet och reglerna sitter på plats", () => {
  it("layouten laddar skriptet", () => {
    assert.match(las("app", "layout.tsx"), /<script dangerouslySetInnerHTML=\{\{ __html: IOS_FORSKJUTNING_SKRIPT \}\} \/>/);
  });

  it("köpraden, varukorgen och de andra fasta elementen flyttas med translate, bara när felet finns", () => {
    const css = las("app", "globals.css");
    const regel = /html\[data-vv-ned\] :is\(([^)]*)\)\{translate:0 var\(--vv-ned,0px\)\}/.exec(css);
    assert.ok(regel, "regeln finns");
    for (const klass of [".sticky-buy-mobile", ".drawer", ".drawer-ov", ".mobilemenu", ".cookiebar", ".backtotop"]) {
      assert.ok(regel![1].split(",").includes(klass), klass);
    }
  });
});

// Samma klipp: varukorgen öppnades, stängdes och öppnades igen av sig själv.
// Lådan öppnas vid trycket och öppnades förut en gång till när Wix svarat,
// också om kunden hunnit stänga den (components/cart.tsx, add()).
describe("en låda som kunden stängt öppnas inte igen när Wix svarar", () => {
  it("add() öppnar bara om ingen stängning skett sedan trycket, eller om lådan inte öppnades vid trycket", () => {
    const kod = las("components", "cart.tsx");
    assert.match(kod, /const stangdaFore = stangningar\.current;\s*try \{/);
    assert.match(kod, /visaVagn\(res\); persistTokens\(client\);\s*if \(!forhand \|\| stangningar\.current === stangdaFore\) setOpen\(true\);/);
    assert.match(kod, /const oppna = useCallback\(\(b: boolean\) => \{\s*if \(!b\) stangningar\.current\+\+;/);
  });

  it("ett fel visas ändå: felet öppnar lådan", () => {
    const kod = las("components", "cart.tsx");
    assert.match(kod, /setFel\("Varan kunde inte läggas i varukorgen\. Försök igen\."\);\s*setOpen\(true\);/);
  });
});

// Punkt 1 (Leonard 2026-12-06): efter "Nästa" ska bilden stå under sidhuvudet,
// inte bakom det. Mitt i sidbytet står sidhuvudet delvis undanglidet, men det
// ställs helt framme direkt efter; därför räknas med dess höjd.
describe("landningen vid bilderna räknar med sidhuvudets höjd", () => {
  it("components/use-landa-vid-bilder.ts", () => {
    const kod = las("components", "use-landa-vid-bilder.ts");
    assert.match(kod, /const huvud = document\.querySelector\("header"\)\?\.getBoundingClientRect\(\)\.height \?\? 0;/);
    assert.match(kod, /rullaDirekt\(scrollY \+ g\.getBoundingClientRect\(\)\.top - huvud - LUFT\);/);
    assert.doesNotMatch(kod, /getBoundingClientRect\(\)\.bottom/);
  });
});
