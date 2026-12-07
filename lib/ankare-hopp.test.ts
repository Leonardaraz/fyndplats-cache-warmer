// Hoppet till recensionerna (lib/ankare-hopp.ts). Skriptet körs mot en
// låtsasmiljö: ett fönster som rullar, ett sidhuvud, ett mål och en klocka.
// Bakgrunden står i lib/ankare-hopp.ts och CLAUDE.md, "Produktsidan och
// sidfoten på mobilen".
// Run: node --test --experimental-strip-types lib/ankare-hopp.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ANKARE_HOPP_SKRIPT, HOPP_LUFT, HOPP_MAX_MS, HOPP_RATTA, HOPP_VAKT_MS } from "./ankare-hopp.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");

type Lyss = (e: Record<string, unknown>) => void;
type Rullning = { y: number; mjukt: boolean; beteende: string };

function miljo({ glider = false, malTopp = 2000, sidhojd = 6000, lugn = false } = {}) {
  let y = 0;
  let klocka = 0;
  const vantar: { t: number; f: () => void }[] = [];
  const lyss: Record<string, Lyss[]> = {};
  const rullningar: Rullning[] = [];
  const huvud = { bottom: 133, height: 133 };
  const html = { style: { scrollBehavior: "" }, scrollHeight: sidhojd };
  const mal = { docTopp: malTopp, getBoundingClientRect: () => ({ top: mal.docTopp - y }) };
  const document = {
    addEventListener: (t: string, f: Lyss, fangst: boolean) => {
      if (t === "click") assert.equal(fangst, true, "fångstfasen: före allt annat");
      (lyss[t] ??= []).push(f);
    },
    querySelector: (sel: string) =>
      sel === "header" ? { getBoundingClientRect: () => ({ ...huvud }) } : sel === ".huvudspar[data-spar]" ? (glider ? {} : null) : null,
    getElementById: (id: string) => (id === "recensioner" ? mal : null),
    documentElement: html,
  };
  const window = {
    get pageYOffset() { return y; },
    innerHeight: 844,
    addEventListener: (t: string, f: Lyss) => void (lyss[t] ??= []).push(f),
    matchMedia: () => ({ matches: lugn }),
    scrollTo: (a: number | { top: number; behavior: string }, b?: number) => {
      if (typeof a === "object") rullningar.push({ y: a.top, mjukt: a.behavior === "smooth", beteende: html.style.scrollBehavior });
      else { rullningar.push({ y: b!, mjukt: false, beteende: html.style.scrollBehavior }); y = b!; }
    },
  };
  vm.runInNewContext(ANKARE_HOPP_SKRIPT, {
    document, window, Math,
    Date: { now: () => klocka },
    setTimeout: (f: () => void, ms: number) => void vantar.push({ t: klocka + ms, f }),
  });
  const lank = { getAttribute: (k: string) => (k === "href" ? "#recensioner" : null), closest: (sel: string) => (sel === "a[data-hopp]" ? lank : null) };
  const tryck = (extra: Record<string, unknown> = {}) => {
    const e: Record<string, unknown> = { target: lank, defaultPrevented: false, button: 0, ...extra };
    e.preventDefault = () => { e.defaultPrevented = true; };
    lyss.click.forEach((f) => f(e));
    return e;
  };
  const tid = (ms: number) => {
    const slut = klocka + ms;
    for (;;) {
      vantar.sort((p, q) => p.t - q.t);
      const n = vantar[0];
      if (!n || n.t > slut) break;
      vantar.shift();
      klocka = n.t;
      n.f();
    }
    klocka = slut;
  };
  const finger = (fran: number, till: number) => {
    lyss.touchstart.forEach((f) => f({ touches: [{ clientY: fran }] }));
    lyss.touchmove.forEach((f) => f({ touches: [{ clientY: till }] }));
  };
  return { tryck, tid, finger, rullningar, mal, huvud, html, satt: (ny: number) => { y = ny; }, get y() { return y; } };
}

describe("trycket", () => {
  it("fäst sidhuvud (datorn, eller före hydreringen): glider till målet HOPP_LUFT px under sidhuvudet, utan fragment", () => {
    const m = miljo();
    const e = m.tryck();
    assert.equal(e.defaultPrevented, true, "webbläsaren gör ingen egen färd mot #recensioner");
    assert.deepEqual(m.rullningar, [{ y: 2000 - 133 - HOPP_LUFT, mjukt: true, beteende: "" }]);
  });

  it("telefonen, där sidhuvudet glider undan på väg ner: målet HOPP_LUFT px från skärmens överkant", () => {
    const m = miljo({ glider: true });
    m.tryck();
    assert.deepEqual(m.rullningar, [{ y: 2000 - HOPP_LUFT, mjukt: true, beteende: "" }]);
  });

  it("☠️ ett tryck till medan glidet pågår gör ingenting (och ingen egen färd från webbläsaren)", () => {
    const m = miljo({ glider: true });
    m.tryck();
    m.tid(150);
    const andra = m.tryck();
    assert.equal(andra.defaultPrevented, true);
    assert.equal(m.rullningar.length, 1);
  });

  it("rörelse avstängd i systemet: direkt dit, utan glid", () => {
    const m = miljo({ lugn: true });
    m.tryck();
    assert.deepEqual(m.rullningar, [{ y: 2000 - 133 - HOPP_LUFT, mjukt: false, beteende: "auto" }]);
    assert.equal(m.html.style.scrollBehavior, "", "glidet på html ställs tillbaka");
  });

  it("andra länkar, tryck med tangent och mål som saknas lämnas åt webbläsaren", () => {
    const m = miljo();
    assert.equal(m.tryck({ target: { closest: () => null } }).defaultPrevented, false);
    assert.equal(m.tryck({ metaKey: true }).defaultPrevented, false);
    assert.equal(m.tryck({ button: 1 }).defaultPrevented, false);
    const utan = { getAttribute: () => "#finns-inte", closest: () => utan };
    assert.equal(m.tryck({ target: utan }).defaultPrevented, false);
    assert.equal(m.rullningar.length, 0);
  });
});

describe("rättningen när sidan stannat", () => {
  it("☠️ sidan stannade långt under recensionerna: direkt till rätt läge, och sidhuvudet som glider fram räknas med", () => {
    const m = miljo({ glider: true });
    m.tryck();
    m.satt(3500); // långt förbi målet
    m.huvud.bottom = -2; // undanglidet
    m.tid(500);
    // På väg upp glider sidhuvudet fram helt: målet hamnar under det.
    assert.deepEqual(m.rullningar[1], { y: 2000 - 133 - HOPP_LUFT, mjukt: false, beteende: "auto" });
    assert.equal(m.html.style.scrollBehavior, "");
    m.huvud.bottom = 133;
    m.tid(HOPP_VAKT_MS + 500);
    assert.equal(m.rullningar.length, 2, "framme: inga fler rättningar");
  });

  it("något ovanför ändrar höjd efter framkomsten (Safari håller inte innehållet still): rättas inom vakten", () => {
    const m = miljo();
    m.tryck();
    m.satt(2000 - 133 - HOPP_LUFT);
    m.tid(500);
    assert.equal(m.rullningar.length, 1, "rätt från början");
    m.mal.docTopp = 2200;
    m.tid(400);
    assert.deepEqual(m.rullningar[1], { y: 2200 - 133 - HOPP_LUFT, mjukt: false, beteende: "auto" });
  });

  it("högst HOPP_RATTA rättningar, och ingen bevakning efter HOPP_MAX_MS", () => {
    const m = miljo();
    m.tryck();
    for (let i = 0; i < 6; i++) { m.mal.docTopp += 300; m.tid(500); }
    assert.equal(m.rullningar.length, 1 + HOPP_RATTA);
    m.tid(HOPP_MAX_MS);
    const antal = m.rullningar.length;
    m.mal.docTopp += 300;
    m.tid(2000);
    assert.equal(m.rullningar.length, antal);
  });

  it("kunden rullar själv under färden: ingen rättning", () => {
    const m = miljo({ glider: true });
    m.tryck();
    m.finger(400, 300);
    m.satt(3500);
    m.tid(2000);
    assert.equal(m.rullningar.length, 1);
  });

  it("☠️ fingret darrar vid ett dubbeltryck: rättningen står kvar", () => {
    const m = miljo({ glider: true });
    m.tryck();
    m.finger(400, 405);
    m.tryck();
    m.satt(3500);
    m.huvud.bottom = -2;
    m.tid(600);
    assert.equal(m.rullningar.length, 2);
    assert.equal(m.rullningar[1].mjukt, false);
  });

  it("sidan är för kort för att målet ska nå upp: stannar vid botten och rättar inte om och om igen", () => {
    const m = miljo({ sidhojd: 2500 });
    m.tryck();
    assert.equal(m.rullningar[0].y, 2500 - 844);
    m.satt(2500 - 844);
    m.tid(3000);
    assert.equal(m.rullningar.length, 1);
  });
});

describe("sidan", () => {
  it("skriptet ligger i layouten efter Wix-skriptet och före innehållet; länken bär data-hopp", () => {
    const layout = las("app", "layout.tsx");
    assert.match(layout, /import \{ ANKARE_HOPP_SKRIPT \} from "\.\.\/lib\/ankare-hopp";/);
    const wix = layout.indexOf("__html: WIX_BILD_IGEN_SKRIPT");
    const hopp = layout.indexOf("__html: ANKARE_HOPP_SKRIPT");
    const innehall = layout.indexOf('<main id="innehall"');
    assert.ok(wix > 0 && hopp > wix && hopp < innehall);
    assert.match(las("components", "productview.tsx"), /<a className="pdp-rating" href="#recensioner" data-hopp="">/);
  });

  it("skriptet är gammal JavaScript: inga pilfunktioner, inget let eller const", () => {
    assert.doesNotMatch(ANKARE_HOPP_SKRIPT, /=>|\blet\b|\bconst\b/);
    assert.doesNotThrow(() => new vm.Script(ANKARE_HOPP_SKRIPT));
  });
});
