// Måttlinjer på produktens huvudbild (Leonard 2026-12-06): varans ram ur en
// liten kopia, spärrarna mot bilder där linjerna skulle ljuga, och ritningen.
// Bakgrunden står i lib/foto-matt-analys.ts och CLAUDE.md, "Produktsidan och
// sidfoten på mobilen".
// Run: node --test --experimental-strip-types lib/foto-matt-analys.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { analysera, dugerForLinjer, ETIKETT, etikettBredd, FLERA_I_NAMNET, mattRitning, PROPORTION, type Ram } from "./foto-matt-analys.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");

/** En vit bild w × h med mörka rektanglar [x, y, bredd, höjd]. */
function bild(w: number, h: number, rutor: [number, number, number, number][], bakgrund = 255): Uint8Array {
  const data = new Uint8Array(w * h * 3).fill(bakgrund);
  for (const [x0, y0, rw, rh] of rutor) {
    for (let y = y0; y < y0 + rh; y++) for (let x = x0; x < x0 + rw; x++) data.set([60, 50, 40], (y * w + x) * 3);
  }
  return data;
}

describe("varans ram ur bilden", () => {
  it("en vara på vit botten: en del, ramen med kanterna", () => {
    const a = analysera(bild(40, 30, [[10, 5, 20, 20]]), 40, 30, 3);
    assert.deepEqual(a, { vitBotten: true, delar: 1, andel: 1, ram: { l: 10, r: 29, t: 5, b: 24 } });
  });

  it("☠️ två varor bredvid varandra är två delar", () => {
    const a = analysera(bild(40, 30, [[2, 5, 15, 20], [22, 5, 15, 20]]), 40, 30, 3);
    assert.equal(a.delar, 2);
    assert.equal(a.andel, 0.5);
  });

  it("ett litet stänk räknas inte som en del, men sänker andelen", () => {
    const a = analysera(bild(40, 30, [[10, 5, 20, 20], [35, 2, 1, 1]]), 40, 30, 3);
    assert.equal(a.delar, 1);
    assert.ok(a.andel > 0.99 && a.andel < 1);
  });

  it("☠️ en miljöbild har inga vita hörn", () => {
    assert.equal(analysera(bild(40, 30, [[10, 5, 20, 20]], 200), 40, 30, 3).vitBotten, false);
  });

  it("ljusa skuggor nära vitt hör till botten", () => {
    const a = analysera(bild(40, 30, [[10, 5, 20, 20]], 240), 40, 30, 3);
    assert.equal(a.vitBotten, true);
    assert.deepEqual(a.ram, { l: 10, r: 29, t: 5, b: 24 });
  });

  it("☠️ genomskinlig botten i en PNG är botten, också när den är svart", async () => {
    const vara = await sharp({ create: { width: 20, height: 10, channels: 4, background: { r: 90, g: 60, b: 30, alpha: 1 } } }).png().toBuffer();
    const png = await sharp({ create: { width: 40, height: 30, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: vara, left: 5, top: 12 }])
      .png()
      .toBuffer();
    const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.channels, 4);
    const a = analysera(data, info.width, info.height, info.channels);
    assert.deepEqual(a, { vitBotten: true, delar: 1, andel: 1, ram: { l: 5, r: 24, t: 12, b: 21 } });
  });

  it("en JPEG utan alfa läses med tre kanaler", async () => {
    const vara = await sharp({ create: { width: 10, height: 20, channels: 3, background: "#333" } }).png().toBuffer();
    const jpg = await sharp({ create: { width: 30, height: 30, channels: 3, background: "#fff" } })
      .composite([{ input: vara, left: 10, top: 5 }])
      .jpeg({ quality: 95 })
      .toBuffer();
    const { data, info } = await sharp(jpg).raw().toBuffer({ resolveWithObject: true });
    const a = analysera(data, info.width, info.height, info.channels);
    assert.equal(a.vitBotten, true);
    assert.equal(a.delar, 1);
    assert.deepEqual(a.ram, { l: 10, r: 19, t: 5, b: 24 });
  });
});

describe("spärrarna: linjer bara där de stämmer", () => {
  const en = (ram: Ram) => ({ vitBotten: true, delar: 1, andel: 1, ram });

  it("ramen och måtten har samma form", () => {
    assert.equal(dugerForLinjer(en({ l: 10, r: 109, t: 20, b: 69 }), 120, 120, 100, 50), true);
    assert.equal(dugerForLinjer(en({ l: 30, r: 79, t: 10, b: 109 }), 120, 120, 40, 80), true);
  });

  it("☠️ proven 2026-12-06: uppfälld skiva och vitt lyftbord faller, fåtöljen tas av namnet", () => {
    // Ramens form delat med måttens: 1,5 / 2,47 och 1,4 / 2,29 är båda 0,61.
    assert.ok(1.5 / 2.47 < PROPORTION.min && 1.4 / 2.29 < PROPORTION.min);
    assert.equal(dugerForLinjer(en({ l: 0, r: 89, t: 0, b: 59 }), 120, 120, 247, 100), false);
    // Fåtöljen med fotpall: 0,96 / 0,73 = 1,31 klarar formen, därför namnspärren.
    assert.ok(0.96 / 0.73 < PROPORTION.max);
    assert.equal(FLERA_I_NAMNET.test("Reclinerfåtölj med snurrfot och fotpall i konstläder"), true);
  });

  it("☠️ flera delar, ingen vit botten, en liten vara eller saknade mått ger inga linjer", () => {
    const ram = { l: 10, r: 109, t: 20, b: 69 };
    assert.equal(dugerForLinjer({ ...en(ram), delar: 2 }, 120, 120, 100, 50), false);
    assert.equal(dugerForLinjer({ ...en(ram), andel: 0.85 }, 120, 120, 100, 50), false);
    assert.equal(dugerForLinjer({ ...en(ram), vitBotten: false }, 120, 120, 100, 50), false);
    assert.equal(dugerForLinjer({ ...en(ram), ram: null }, 120, 120, 100, 50), false);
    assert.equal(dugerForLinjer(en({ l: 50, r: 69, t: 50, b: 59 }), 120, 120, 100, 50), false);
    assert.equal(dugerForLinjer(en(ram), 120, 120, 0, 50), false);
    assert.equal(dugerForLinjer(en(ram), 120, 120, 100, Number.NaN), false);
  });

  it("namn som säger att bilden visar flera saker", () => {
    for (const namn of [
      "Hopfällbara barstolar 2-pack svarta stålben",
      "Kontorsstolshjul 5-pack polyuretan",
      "Barstol 2 st grå",
      "Spännband 4st",
      "Verktygsset 130 delar",
      "Hylsnyckelsats tre åttondels och halvtum",
      "Matgrupp med fyra stolar",
      "Fåtölj i grått konstläder med fotpall och vippfunktion",
    ]) assert.equal(FLERA_I_NAMNET.test(namn), true, namn);
    for (const namn of [
      "Lyftbart soffbord ovalt valnöt tre dolda fack",
      "Verktygsskåp 180 cm tre låszoner",
      "Smalt badrumsskåp bambu 70 cm",
      "Parasoll 3 m med vev",
      "Öppen garderob på hjul med klädstång och spegel",
      "Stålstativ 40 cm",
      "Skoskåp 100 cm med fyra klaffar och två öppna fack – 16 par",
    ]) assert.equal(FLERA_I_NAMNET.test(namn), false, namn);
  });
});

describe("ritningen: linjerna runt varan, allt inne i figuren", () => {
  const inne = (r: ReturnType<typeof mattRitning>) => {
    const { ruta, bild, vagrat, lodrat } = r;
    const iX = (x: number) => x >= ruta.x - 0.05 && x <= ruta.x + ruta.w + 0.05;
    const iY = (y: number) => y >= ruta.y - 0.05 && y <= ruta.y + ruta.h + 0.05;
    assert.ok(iX(bild.x) && iX(bild.x + bild.w) && iY(bild.y) && iY(bild.y + bild.h), "bilden");
    assert.ok(iX(vagrat.x1) && iX(vagrat.x2) && iY(vagrat.y + 9), "den vågräta linjen och dess etikett");
    assert.ok(iX(lodrat.x - 9) && iY(lodrat.y1) && iY(lodrat.y2), "den lodräta linjen och dess etikett");
  };

  // Bilden ryms i en ruta på 250 × 250 (RUTA i lib/foto-matt-analys.ts).
  it("luft runt varan: linjerna ryms i bilden och figuren är bilden", () => {
    const r = mattRitning(1, { l: 0.12, r: 0.88, t: 0.12, b: 0.88 }, "100 cm", "40,5 cm");
    assert.deepEqual(r.ruta, { x: 0, y: 0, w: 250, h: 250 });
    assert.deepEqual(r.vagrat, { x1: 30, x2: 220, y: 234 });
    assert.deepEqual(r.lodrat, { x: 16, y1: 30, y2: 220 });
    inne(r);
  });

  it("varan ända ut i kanten: figuren växer åt vänster och nedåt", () => {
    const r = mattRitning(1, { l: 0, r: 1, t: 0, b: 1 }, "100 cm", "40,5 cm");
    assert.ok(r.ruta.x < -14 && r.ruta.y === 0 && r.ruta.y + r.ruta.h > 264);
    inne(r);
  });

  it("linjerna går aldrig in i varan", () => {
    const ram = { l: 0.2, r: 0.7, t: 0.15, b: 0.8 };
    const r = mattRitning(0.5, ram, "80 cm", "180 cm");
    assert.deepEqual(r.bild, { x: 0, y: 0, w: 125, h: 250 });
    assert.ok(r.vagrat.y > ram.b * 250 && r.lodrat.x < ram.l * 125);
    inne(r);
  });

  it("etiketternas kapslar ryms i figuren, för korta och långa mått", () => {
    for (const [format, ram] of [
      [1, { l: 0.12, r: 0.88, t: 0.12, b: 0.88 }],
      [1, { l: 0, r: 1, t: 0, b: 1 }],
      [0.5, { l: 0.2, r: 0.7, t: 0.15, b: 0.8 }],
      [1.6, { l: 0.47, r: 0.53, t: 0.05, b: 0.95 }],
    ] as [number, Ram][]) {
      for (const [v, l] of [["9 cm", "5 cm"], ["100 cm", "40,5 cm"], ["40,5–54,5 cm", "100–107,5 cm"]]) {
        const r = mattRitning(format, ram, v, l);
        const { ruta } = r;
        const iX = (x: number) => x >= ruta.x - 0.05 && x <= ruta.x + ruta.w + 0.05;
        const iY = (y: number) => y >= ruta.y - 0.05 && y <= ruta.y + ruta.h + 0.05;
        const mx = (r.vagrat.x1 + r.vagrat.x2) / 2;
        const my = (r.lodrat.y1 + r.lodrat.y2) / 2;
        const h = ETIKETT.hojd / 2;
        assert.ok(iX(mx - etikettBredd(v) / 2) && iX(mx + etikettBredd(v) / 2) && iY(r.vagrat.y - h) && iY(r.vagrat.y + h), `vågrät ${v}`);
        assert.ok(iX(r.lodrat.x - h) && iX(r.lodrat.x + h) && iY(my - etikettBredd(l) / 2) && iY(my + etikettBredd(l) / 2), `lodrät ${l}`);
      }
    }
  });

  it("en lång etikett på en smal vara ryms också", () => {
    const r = mattRitning(1.6, { l: 0.47, r: 0.53, t: 0.05, b: 0.95 }, "40,5–54,5 cm", "60 cm");
    inne(r);
    assert.ok(r.ruta.x + r.ruta.w >= (r.vagrat.x1 + r.vagrat.x2) / 2 + (7.4 * 12) / 2);
  });
});

describe("produktsidan: bara huvudbilden, samtidigt som bluren", () => {
  it("sidan läser huvudbilden parallellt med bluren och skickar resultatet vidare", () => {
    const sida = las("app", "produkt", "[slug]", "page.tsx");
    assert.match(sida, /await Promise\.all\(\[\s*getBlurDataURL\(images\[0\] \|\| ""\),\s*matt && matt\.rader\.length > 0 \? mattFoto\(p\.name, images\[0\], matt\.skiss\) : null,\s*\]\)/);
    assert.match(sida, /mattFoto=\{mattBild\}/);
    assert.match(las("components", "productview.tsx"), /<MattSektion matt=\{matt\} foto=\{mattFoto\} \/>/);
  });

  it("☠️ hämtningen har en timeout och ett fel ger bara tabellen", () => {
    const kod = las("lib", "foto-matt.ts");
    assert.match(kod, /setTimeout\(\(\) => ctrl\.abort\(\), TIMEOUT_MS\)/);
    assert.match(kod, /catch \{\s*return null;/);
    assert.match(kod, /if \(sparade\.size >= MAX_SPARADE\) sparade\.clear\(\);/);
  });

  it("figuren upprepar tabellen och döljs för skärmläsare; lådskissen är borta", () => {
    const sektion = las("components", "matt-sektion.tsx");
    assert.match(sektion, /<figure className="pdp-matt-foto" aria-hidden="true">/);
    assert.match(sektion, /\{s && foto && <MattBild/);
    assert.doesNotMatch(sektion, /ms-topp|ms-fram|ms-sida/);
    assert.doesNotMatch(las("app", "globals.css"), /pdp-matt-skiss/);
  });
});

describe("måttfiguren: originalfotot i färg (Leonard 2026-12-07)", () => {
  it("☠️ ingen ritning: fotot i färg, utan filter, streck eller skugga, och ingen andra hämtning på servern", () => {
    const sektion = las("components", "matt-sektion.tsx");
    assert.doesNotMatch(sektion, /foto\.ritning|pmf-ritad|pmf-kontur|pmf-inre|radialGradient|foto-ritning/);
    assert.doesNotMatch(las("lib", "foto-matt.ts"), /lasRitning|RITKOPIA|linjeritning|foto-ritning/);
    assert.equal(existsSync(join(import.meta.dirname, "foto-ritning.ts")), false);
    const css = las("app", "globals.css");
    assert.match(css, /\.pmf-bild img\{object-fit:contain\}/);
    // Vit bakgrund bakom varje produktbild (lib/vit-platta.test.ts): inget filter, blandningsläge eller tonad botten.
    assert.doesNotMatch(css, /\.pmf-[a-z]+[^{}]*\{[^}]*(filter|mix-blend-mode|radial-gradient)/);
  });

  it("☠️ ett snabbt nej från Wix prövas en gång till, en timeout inte", () => {
    const kod = las("lib", "foto-matt.ts");
    assert.match(kod, /for \(let forsok = 1; forsok <= 2; forsok\+\+\)/);
    assert.match(kod, /if \(res\.ok\) return Buffer\.from\(await res\.arrayBuffer\(\)\);/);
    assert.match(kod, /catch \{\s*return null;\s*\} finally \{\s*clearTimeout\(t\);\s*\}\s*if \(forsok === 1\) await new Promise/);
  });

  it("☠️ ett foto som inte laddar, inte heller efter det nya försöket, döljer figuren så att bara tabellen står kvar", () => {
    const sektion = las("components", "matt-sektion.tsx");
    // Det nya försöket görs av lib/wix-bild-igen.ts; figuren väntar på det (lib/wix-bild-igen.test.ts).
    assert.match(sektion, /onError=\{\(e\) => \{\s*if \(gavUpp\(e\.currentTarget\)\) setFotoFel\(true\);\s*\}\}/);
    assert.match(sektion, /if \(fotoFel\) return null;/);
    assert.ok(sektion.indexOf("useEffect(() => {") < sektion.indexOf("if (fotoFel) return null;"), "hookarna före det tidiga svaret");
    // Ett fel före hydreringen spelas inte upp av React: fotot läses av en gång efter start.
    assert.match(sektion, /im\.complete && im\.naturalWidth === 0 && im\.currentSrc && gavUpp\(im\)\) setFotoFel\(true\)/);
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

  it("måttlinjerna: hjälplinjer, linjer, fyra pilar och två etiketter", () => {
    const sektion = las("components", "matt-sektion.tsx");
    for (const klass of ["pmf-hjalp", "pmf-linje", "pmf-pil"]) assert.match(sektion, new RegExp(`<path\\s+className="${klass}"`));
    assert.equal((sektion.match(/className="pmf-lapp"/g) ?? []).length, 2);
    assert.equal((sektion.match(/\bpil\(/g) ?? []).length, 4, "fyra pilar");
  });
});
