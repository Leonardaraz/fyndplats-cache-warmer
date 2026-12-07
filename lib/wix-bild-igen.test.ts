// En Wix-bild som inte laddar hämtas en gång till (lib/wix-bild-igen.ts).
// Skriptet körs mot en låtsasmiljö: ett fönster som tar emot lyssnarna och
// bildelement med attribut, stil och closest().
// Run: node --test --experimental-strip-types lib/wix-bild-igen.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { IGEN_INOM, IGEN_MS, igenUrl, utanIgen, WIX_BILD_IGEN_SKRIPT } from "./wix-bild-igen.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");
const KORT = "https://static.wixstatic.com/media/b379ce_abc~mv2.jpg/v1/fill/w_530,h_530,al_c,q_72,usm_0.66_1.00_0.01/file.webp";
const KORT2 = "https://static.wixstatic.com/media/b379ce_abc~mv2.jpg/v1/fill/w_640,h_640,al_c,q_72,usm_0.66_1.00_0.01/file.webp";

type Lyss = (e: { target: unknown }) => void;
function miljo() {
  const lyss: Record<string, Lyss[]> = {};
  const vantar: (() => void)[] = [];
  const window = {
    addEventListener: (t: string, f: Lyss, fangst: boolean) => {
      assert.equal(fangst, true, "fångstfasen: bildfel bubblar inte");
      (lyss[t] ??= []).push(f);
    },
  };
  vm.runInNewContext(WIX_BILD_IGEN_SKRIPT, { window, setTimeout: (f: () => void, ms: number) => { assert.equal(ms, IGEN_MS); vantar.push(f); } });
  const bild = (src: string, srcset: string | null, inom = true) => {
    const attr = new Map<string, string>([["src", src]]);
    if (srcset) attr.set("srcset", srcset);
    return {
      tagName: "IMG",
      style: { visibility: "" },
      get currentSrc() { return attr.get("src") ?? ""; },
      get src() { return attr.get("src") ?? ""; },
      getAttribute: (k: string) => attr.get(k) ?? null,
      setAttribute: (k: string, v: string) => void attr.set(k, v),
      hasAttribute: (k: string) => attr.has(k),
      removeAttribute: (k: string) => void attr.delete(k),
      closest: (sel: string) => (inom && sel === IGEN_INOM ? {} : null),
      attr,
    };
  };
  const fel = (im: unknown) => lyss.error.forEach((f) => f({ target: im }));
  const laddad = (im: unknown) => lyss.load.forEach((f) => f({ target: im }));
  const tick = () => vantar.splice(0).forEach((f) => f());
  return { bild, fel, laddad, tick };
}

describe("adressen för det nya försöket", () => {
  it("fp=1 läggs på Wix-adresser, en gång, och tas bort igen", () => {
    assert.equal(igenUrl(KORT), `${KORT}?fp=1`);
    assert.equal(igenUrl(`${KORT}?fp=1`), `${KORT}?fp=1`);
    assert.equal(igenUrl(`${KORT}?a=2`), `${KORT}?a=2&fp=1`);
    assert.equal(igenUrl("https://www.fyndplats.se/x.png"), "https://www.fyndplats.se/x.png");
    assert.equal(utanIgen(`${KORT}?fp=1`), KORT);
    assert.equal(utanIgen(`${KORT}?a=2&fp=1`), `${KORT}?a=2`);
  });
});

describe("skriptet", () => {
  it("första felet: nytt försök efter en stund, med fp=1 i src och i varje adress i srcset", () => {
    const m = miljo();
    const im = m.bild(KORT, `${KORT} 530w, ${KORT2} 640w`);
    m.fel(im);
    assert.equal(im.getAttribute("src"), KORT, "inte direkt");
    m.tick();
    assert.equal(im.getAttribute("src"), `${KORT}?fp=1`);
    assert.equal(im.getAttribute("srcset"), `${KORT}?fp=1 530w, ${KORT2}?fp=1 640w`);
    assert.equal(im.style.visibility, "");
  });

  it("☠️ andra felet på samma bild: dold, ingen trasig ikon; en ny adress som laddar syns igen", () => {
    const m = miljo();
    const im = m.bild(KORT, null);
    m.fel(im); m.tick();
    m.fel(im);
    assert.equal(im.style.visibility, "hidden");
    assert.equal(im.hasAttribute("data-fp-dold"), true);
    m.tick();
    assert.equal(im.getAttribute("src"), `${KORT}?fp=1`, "inget tredje försök");
    im.setAttribute("src", KORT2);
    m.laddad(im);
    assert.equal(im.style.visibility, "");
    assert.equal(im.hasAttribute("data-fp-dold"), false);
  });

  it("☠️ samma adress felar igen innan det nya försöket gjorts (next/image sätter src på nytt efter hydreringen): inget döljs, försöket görs", () => {
    const m = miljo();
    const im = m.bild(KORT, null);
    m.fel(im);
    m.fel(im);
    assert.equal(im.style.visibility, "");
    assert.equal(im.hasAttribute("data-fp-dold"), false);
    m.tick();
    assert.equal(im.getAttribute("src"), `${KORT}?fp=1`);
    m.fel(im);
    assert.equal(im.style.visibility, "hidden", "först när försöket med fp=1 felar");
  });

  it("en ny adress i samma element räknas som ett första fel", () => {
    const m = miljo();
    const im = m.bild(KORT, null);
    m.fel(im); m.tick();
    im.setAttribute("src", KORT2);
    m.fel(im);
    assert.equal(im.style.visibility, "");
    m.tick();
    assert.equal(im.getAttribute("src"), `${KORT2}?fp=1`);
  });

  it("andra bilder lämnas: inte Wix, eller utanför kort, bildrad och stor visning", () => {
    const m = miljo();
    const annan = m.bild("https://www.fyndplats.se/logo.png", null);
    const utanfor = m.bild(KORT, null, false);
    m.fel(annan); m.fel(utanfor); m.tick();
    assert.equal(annan.getAttribute("src"), "https://www.fyndplats.se/logo.png");
    assert.equal(utanfor.getAttribute("src"), KORT);
    m.fel({ tagName: "SCRIPT" });
  });

  it("kort, bildrad, galleriets stora visning och måttfiguren; omdömenas visning har egen felhantering", () => {
    assert.equal(IGEN_INOM, ".pimg, .gtile, .lightbox:not(.rev-lightbox), .pdp-matt-foto");
  });

  it("☠️ måttfiguren döljer sig först när det nya försöket också fallerat (data-fp-dold), inte vid första nejet", () => {
    const sektion = las("components", "matt-sektion.tsx");
    // Utan skriptet (inget data-fp alls) döljs figuren som förut.
    assert.match(sektion, /const gavUpp = \(im: HTMLImageElement\) => im\.hasAttribute\("data-fp-dold"\) \|\| !im\.hasAttribute\("data-fp"\);/);
    assert.match(sektion, /onError=\{\(e\) => \{\s*if \(gavUpp\(e\.currentTarget\)\) setFotoFel\(true\);\s*\}\}/);
    assert.match(sektion, /im\.complete && im\.naturalWidth === 0 && im\.currentSrc && gavUpp\(im\)\) setFotoFel\(true\)/);
    assert.doesNotMatch(sektion, /onError=\{\(\) => setFotoFel\(true\)\}/);
  });
});

describe("sidan", () => {
  it("skriptet ligger i layouten, före innehållet, efter iOS-skriptet", () => {
    const layout = las("app", "layout.tsx");
    assert.match(layout, /import \{ WIX_BILD_IGEN_SKRIPT \} from "\.\.\/lib\/wix-bild-igen";/);
    const ios = layout.indexOf("__html: IOS_FORSKJUTNING_SKRIPT");
    const igen = layout.indexOf("__html: WIX_BILD_IGEN_SKRIPT");
    const innehall = layout.indexOf('<main id="innehall"');
    assert.ok(ios > 0 && igen > ios && igen < innehall);
  });

  it("skriptet är gammal JavaScript: inga pilfunktioner, inget let eller const", () => {
    assert.doesNotMatch(WIX_BILD_IGEN_SKRIPT, /=>|\blet\b|\bconst\b/);
    assert.doesNotThrow(() => new vm.Script(WIX_BILD_IGEN_SKRIPT));
  });
});
