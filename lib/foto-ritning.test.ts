// Måttbilden som ritning (Leonard 2026-12-06: "mer som i ritnings"): varans
// kontur och inre linjer ur huvudbilden, och spärren mot röriga ritningar.
// Bakgrunden står i lib/foto-ritning.ts och CLAUDE.md, "Produktsidan och
// sidfoten på mobilen".
// Run: node --test --experimental-strip-types lib/foto-ritning.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bana, linjeritning, RORIG } from "./foto-ritning.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");

type Fg = [number, number, number];
/** En vit bild w × h där `mala` färgar bildpunkter. */
function bild(w: number, h: number, mala: (x: number, y: number) => Fg | null): Uint8Array {
  const data = new Uint8Array(w * h * 3).fill(255);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const f = mala(x, y);
      if (f) data.set(f, (y * w + x) * 3);
    }
  }
  return data;
}
const inne = (x: number, y: number, [x0, y0, x1, y1]: number[]) => x >= x0 && x < x1 && y >= y0 && y < y1;
const slingor = (d: string) => (d.match(/M/g) ?? []).length;
const tal = (d: string) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

describe("konturen: gränsen mellan vit botten och varan", () => {
  const svartRam = (x: number, y: number): Fg | null =>
    inne(x, y, [20, 15, 180, 135]) && !inne(x, y, [28, 23, 172, 127]) ? [30, 30, 30] : null;

  it("en svart ram på vit botten: ytterkanten och öppningen, inga inre linjer", () => {
    const r = linjeritning(bild(200, 150, svartRam), 200, 150, 3);
    assert.ok(r);
    assert.equal(slingor(r.kontur), 2);
    assert.equal((r.kontur.match(/Z/g) ?? []).length, 2);
    assert.equal(r.inre, "");
    assert.deepEqual([r.w, r.h], [200, 150]);
  });

  it("konturen följer kanten: alla punkter ligger inom en bildpunkt från ramens kanter", () => {
    const r = linjeritning(bild(200, 150, svartRam), 200, 150, 3)!;
    const p = tal(r.kontur);
    for (let i = 0; i < p.length; i += 2) {
      const [x, y] = [p[i], p[i + 1]];
      const naraX = [20, 28, 172, 180].some((k) => Math.abs(x - k + 0.5) <= 1.2);
      const naraY = [15, 23, 127, 135].some((k) => Math.abs(y - k + 0.5) <= 1.2);
      assert.ok(naraX || naraY, `punkten ${x},${y}`);
    }
  });

  it("☠️ krämvit lack inne i varan är vara, inte botten — byrån fick fläckar 2026-12-06", () => {
    const kram = (x: number, y: number): Fg | null =>
      svartRam(x, y) ?? (inne(x, y, [28, 23, 172, 127]) ? [248, 244, 238] : null);
    const r = linjeritning(bild(200, 150, kram), 200, 150, 3);
    assert.ok(r);
    assert.equal(slingor(r.kontur), 1, "bara ytterkanten");
  });

  it("en kritvit öppning i en ram är botten (garderobens fack)", () => {
    const vit = (x: number, y: number): Fg | null =>
      svartRam(x, y) ?? (inne(x, y, [28, 23, 172, 127]) ? [253, 253, 253] : null);
    assert.equal(slingor(linjeritning(bild(200, 150, vit), 200, 150, 3)!.kontur), 2);
  });

  it("☠️ ett tunt snett ben är en del av varan, inte lösa prickar", () => {
    // En skiva och ett ben som går snett ner, en bildpunkt brett.
    const r = linjeritning(
      bild(200, 150, (x, y) => (inne(x, y, [40, 20, 160, 40]) || (y >= 40 && y < 130 && x === 60 + (y - 40)) ? [40, 40, 40] : null)),
      200,
      150,
      3,
    )!;
    const ys = tal(r.kontur).filter((_, i) => i % 2 === 1);
    assert.ok(Math.max(...ys) > 120, `benet når ner till ${Math.max(...ys)}`);
  });

  it("genomskinligt i en RGBA-bild är botten", () => {
    const data = new Uint8Array(120 * 90 * 4);
    for (let y = 20; y < 70; y++) for (let x = 30; x < 90; x++) data.set([90, 60, 30, 255], (y * 120 + x) * 4);
    const r = linjeritning(data, 120, 90, 4);
    assert.ok(r);
    assert.equal(slingor(r.kontur), 1);
  });

  it("en tom bild ger ingen ritning", () => {
    assert.equal(linjeritning(bild(100, 80, () => null), 100, 80, 3), null);
  });
});

describe("de inre linjerna och spärren mot röriga ritningar", () => {
  const lada = (x: number, y: number): Fg | null => (inne(x, y, [20, 20, 180, 130]) ? [150, 150, 150] : null);

  it("en springa i en grå låda blir en vågrät inre linje", () => {
    const r = linjeritning(bild(200, 150, (x, y) => (inne(x, y, [30, 74, 170, 76]) ? [40, 40, 40] : lada(x, y))), 200, 150, 3);
    assert.ok(r);
    assert.ok(r.inre.length > 0);
    const p = tal(r.inre);
    const xs = p.filter((_, i) => i % 2 === 0);
    const ys = p.filter((_, i) => i % 2 === 1);
    assert.ok(Math.max(...xs) - Math.min(...xs) > 100, "linjen går över lådan");
    assert.ok(ys.every((y) => y > 68 && y < 82), `linjen ligger vid springan: ${ys.join(",")}`);
  });

  it("☠️ rörig bild (blommor, kläder, skor): många korta kedjor ger null, och figuren visar fotot", () => {
    const prickar = (x: number, y: number): Fg | null => {
      if (!inne(x, y, [20, 20, 380, 280])) return null;
      return (x - 30) % 24 < 4 && (y - 30) % 24 < 4 ? [30, 30, 30] : [150, 150, 150];
    };
    assert.equal(linjeritning(bild(400, 300, prickar), 400, 300, 3), null);
    assert.ok(RORIG.korta <= 20 && RORIG.kedjor <= 100);
  });

  it("några få prickar (handtag) är inte rörigt", () => {
    const handtag = (x: number, y: number): Fg | null =>
      [[60, 70], [140, 70]].some(([hx, hy]) => inne(x, y, [hx, hy, hx + 4, hy + 4])) ? [30, 30, 30] : lada(x, y);
    const r = linjeritning(bild(200, 150, handtag), 200, 150, 3);
    assert.ok(r && r.inre.length > 0);
  });
});

describe("banan", () => {
  it("M och punktpar med högst en decimal, Z för slutna slingor", () => {
    assert.equal(bana([[[0, 0], [10.04, 0], [10, 9.96], [0, 0]]], true), "M0 0 10 0 10 10Z");
    assert.equal(bana([[[0.5, 1.25], [3, 4]], [[7, 8], [9, 10]]], false), "M0.5 1.3 3 4M7 8 9 10");
  });
});

describe("produktsidan: ritningen när den blir ren, annars fotot", () => {
  it("☠️ ett snabbt nej från Wix prövas en gång till, en timeout inte", async () => {
    const kod = las("lib", "foto-matt.ts");
    assert.match(kod, /for \(let forsok = 1; forsok <= 2; forsok\+\+\)/);
    assert.match(kod, /if \(res\.ok\) return Buffer\.from\(await res\.arrayBuffer\(\)\);/);
    assert.match(kod, /catch \{\s*return null;\s*\} finally \{\s*clearTimeout\(t\);\s*\}\s*if \(forsok === 1\) await new Promise/);
  });

  it("servern ritar bara bilder som klarat spärrarna, i 400 px, och sparar svaret", () => {
    const kod = las("lib", "foto-matt.ts");
    assert.match(kod, /const RITKOPIA = 400;/);
    assert.match(kod, /dugerForLinjer\([\s\S]*?\) return null;\s*const \{ w, h \} = last;\s*const ritning = await lasRitning\(nyckel\);/);
    assert.match(kod, /flatten\(\{ background: "#ffffff" \}\)/);
    assert.match(kod, /if \(ritningar\.size >= MAX_RITNINGAR\) ritningar\.clear\(\);/);
    assert.match(kod, /\.\.\.\(ritning \? \{ ritning \} : \{\}\)/);
  });

  it("3D-studion: fotot i lerton under strecken, skuggan bara med ritningen, jämntjocka streck", () => {
    const sektion = las("components", "matt-sektion.tsx");
    // Fotot ritas alltid; med en ritning får figuren pmf-ritad och fotot lertonen ur CSS.
    assert.match(sektion, /<div\s+ref=\{bildRef\}\s+className="pmf-bild"/);
    assert.doesNotMatch(sektion, /\{!r && \(\s*<div\s+className="pmf-bild"/);
    assert.match(sektion, /\{r && \(\s*<>\s*<defs>\s*<radialGradient id="pmf-skugga">/);
    assert.match(sektion, /translate\(\$\{bild\.x\} \$\{bild\.y\}\) scale\(\$\{skala\(bild\.w, r\.w\)\} \$\{skala\(bild\.h, r\.h\)\}\)/);
    assert.match(sektion, /className="pmf-kontur" d=\{r\.kontur\} vectorEffect="non-scaling-stroke"/);
    const css = las("app", "globals.css");
    assert.match(css, /\.pmf-ritad \.pmf-bild img\{filter:grayscale\(1\) contrast\(\.3\) brightness\(1\.57\)\}/);
    // ☠️ Inget blandningsläge och ingen tonad botten: vit bakgrund bakom varje produktbild (lib/vit-platta.test.ts).
    assert.doesNotMatch(css, /\.pmf-[a-z]+[^{}]*\{[^}]*(mix-blend-mode|radial-gradient)/);
    assert.match(css, /\.pmf-kontur,\.pmf-inre\{fill:none;vector-effect:non-scaling-stroke;/);
    assert.match(css, /\.pmf-kontur\{stroke:var\(--ink\);/);
  });

  it("☠️ ett foto som inte laddar döljs: ritningen står kvar, utan ritning försvinner figuren (Wix svarade 400 en gång 2026-12-06)", () => {
    const sektion = las("components", "matt-sektion.tsx");
    assert.match(sektion, /onError=\{\(\) => setFotoFel\(true\)\}/);
    assert.match(sektion, /if \(fotoFel && !r\) return null;/);
    assert.match(sektion, /\{!fotoFel && \(\s*<div\s+ref=\{bildRef\}/);
    // Ett fel före hydreringen spelas inte upp av React: fotot läses av en gång efter start.
    assert.match(sektion, /im\.complete && im\.naturalWidth === 0 && im\.currentSrc\) setFotoFel\(true\)/);
  });

  it("datorn: figuren 30 % större, och fotots sizes följer med så att det inte förstoras upp", () => {
    const sektion = las("components", "matt-sektion.tsx");
    const css = las("app", "globals.css");
    const skala = Number(/const FIGUR_DATOR = ([\d.]+);/.exec(sektion)?.[1]);
    assert.equal(skala, 1.3);
    assert.match(css, new RegExp(`@media \\(min-width:761px\\)\\{\\.pmf-ruta\\{max-width:calc\\(var\\(--pmf-w\\) \\* ${skala}\\)\\}\\}`));
    assert.match(css, /\.pmf-ruta\{position:relative;width:100%;margin:0 auto;max-width:var\(--pmf-w\)\}/);
    assert.match(sektion, /sizes=\{`\(min-width: 761px\) \$\{Math\.ceil\(bild\.w \* FIGUR_DATOR\)\}px, \$\{Math\.ceil\(bild\.w\)\}px`\}/);
  });

  it("lertonen: svart blir mellangrått, och fotots botten blir vit (contrast .3, brightness 1.57)", () => {
    const ton = (v: number) => Math.min(1, ((v - 0.5) * 0.3 + 0.5) * 1.57);
    assert.ok(Math.abs(ton(0) - 0.55) < 0.01);
    assert.ok(ton(0.5) > 0.75 && ton(0.5) < 0.8);
    for (const v of [0.957, 0.97, 1]) assert.equal(ton(v), 1, `${v} blir vitt`);
    assert.ok(ton(0.95) < 1, "0,95 är fortfarande en ton");
  });

  it("måttlinjerna: hjälplinjer, linjer, fyra pilar och två etiketter, både med ritning och med foto", () => {
    const sektion = las("components", "matt-sektion.tsx");
    for (const klass of ["pmf-hjalp", "pmf-linje", "pmf-pil"]) assert.match(sektion, new RegExp(`<path\\s+className="${klass}"`));
    assert.equal((sektion.match(/className="pmf-lapp"/g) ?? []).length, 2);
    assert.equal((sektion.match(/\bpil\(/g) ?? []).length, 4, "fyra pilar");
  });
});
