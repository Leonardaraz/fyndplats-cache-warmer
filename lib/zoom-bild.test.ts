// Produktbilderna skarpa på datorn och i förstoringen (Leonard 2026-12-10).
// Mätningarna bakom står i CLAUDE.md, "Produktsidans huvudbild och
// förstoringens zoom".
// Run: node --test --experimental-strip-types lib/zoom-bild.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  HJALTE_KVALITET,
  ZOOM_KVALITET,
  ZOOM_MAX_PX,
  ZOOM_MINST,
  ZOOM_TAK,
  helBildUrl,
  kanZooma,
  zoomBildUrl,
  zoomSkala,
} from "./zoom-bild.ts";
import { cropFillUrl } from "./wix-crop.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");
const NYCKEL = `b379ce_${"a".repeat(32)}~mv2.jpg`;
const WIX = `https://static.wixstatic.com/media/${NYCKEL}`;
const BAND = { x: 44, y: 0, w: 1512, h: 1512 };
const nara = (a: number, b: number) => Math.abs(a - b) < 0.005;

describe("adresserna", () => {
  it("huvudbilden: hela bilden (fit), q_80, aldrig fill", () => {
    assert.equal(HJALTE_KVALITET, 80);
    assert.equal(helBildUrl(NYCKEL, 1084), `${WIX}/v1/fit/w_1084,h_1084,q_80/file.webp`);
    assert.equal(helBildUrl(NYCKEL, 542, 85), `${WIX}/v1/fit/w_542,h_542,q_85/file.webp`);
    assert.doesNotMatch(helBildUrl(NYCKEL, 1200), /fill|al_c/);
  });

  it("☠️ korten med vitt band klipps som förut, och skalas aldrig upp över rektangeln", () => {
    assert.equal(helBildUrl(NYCKEL, 1084, 80, BAND), `${WIX}/v1/crop/x_44,y_0,w_1512,h_1512/fill/w_1084,h_1084,al_c,q_80/file.webp`);
    assert.equal(helBildUrl(NYCKEL, 3840, 80, BAND), `${WIX}/v1/crop/x_44,y_0,w_1512,h_1512/fill/w_1512,h_1512,al_c,q_80/file.webp`);
    // Samma adress som cropFillUrl (lib/wix-crop.ts) bygger, tecken för tecken.
    assert.equal(helBildUrl(NYCKEL, 750, 80, BAND), cropFillUrl(NYCKEL, BAND, 750, 750, 80));
    assert.equal(zoomBildUrl(NYCKEL, BAND), cropFillUrl(NYCKEL, BAND, 1512, 1512, ZOOM_KVALITET));
  });

  it("förstoringen: originalets egen storlek, hela bilden, q_90, utan skärpning", () => {
    assert.equal(ZOOM_KVALITET, 90);
    assert.equal(ZOOM_MAX_PX, 3000);
    assert.equal(zoomBildUrl(NYCKEL), `${WIX}/v1/fit/w_3000,h_3000,q_90/file.webp`);
    assert.equal(zoomBildUrl(NYCKEL, BAND), `${WIX}/v1/crop/x_44,y_0,w_1512,h_1512/fill/w_1512,h_1512,al_c,q_90/file.webp`);
    assert.doesNotMatch(zoomBildUrl(NYCKEL), /usm_/);
  });
});

describe("hur mycket zoomen får förstora", () => {
  // Scenen på en dator med 900 px hög skärm: 880 × 738 css px (1x och 2x),
  // 880 × 708 (Windows 125 %), 880 × 656 (150 %), 880 × 880 (Chrome 75 %).
  it("Aosoms 2 000 px: taket 2,5 på en vanlig skärm, mindre när skärmen har fler pixlar", () => {
    assert.equal(zoomSkala(2000, 2000, 880, 738, 1), ZOOM_TAK);
    assert.ok(nara(zoomSkala(2000, 2000, 880, 708, 1.25), 2.26));
    assert.ok(nara(zoomSkala(2000, 2000, 880, 656, 1.5), 2.033));
    assert.ok(nara(zoomSkala(2000, 2000, 880, 738, 2), 1.355));
    assert.equal(zoomSkala(2000, 2000, 880, 880, 0.75), ZOOM_TAK);
  });

  it("som mest en bildpixel per skärmpixel", () => {
    for (const [b, h, sb, sh, dpr] of [
      [2000, 2000, 880, 738, 1.25],
      [2000, 2000, 880, 738, 2],
      [1200, 1500, 880, 738, 1],
      [1200, 1500, 880, 656, 1.5],
      [3000, 2000, 390, 640, 3],
    ]) {
      const s = zoomSkala(b, h, sb, sh, dpr);
      const visadB = Math.min(sb, sh * (b / h));
      if (s > 1) assert.ok((visadB * s * dpr) / b <= 1.0001, `${b}×${h} i ${sb}×${sh} @${dpr}: ${s}`);
    }
  });

  it("☠️ en hög bild räknas i sin egen form (contain), inte som en kvadrat", () => {
    // Arkivskåpet: 1200 × 1500 visas 590 × 738 i scenen, inte 738 × 738.
    assert.ok(nara(zoomSkala(1200, 1500, 880, 738, 1), 2.033));
    assert.ok(nara(zoomSkala(1200, 1500, 880, 708, 1.25), 1.695));
    // 2x: bilden visas redan med en bildpixel per skärmpixel, zoomen stängs av.
    const retina = zoomSkala(1200, 1500, 880, 738, 2);
    assert.ok(nara(retina, 1.016));
    assert.equal(kanZooma(retina), false);
  });

  it("mobilen: förstoringens ruta och telefonens täthet", () => {
    // iPhone 13: rutan 359 × 692 css px (92vw × 82vh), täthet 3. Aosoms 2 000 px räcker till 1,86.
    assert.ok(nara(zoomSkala(2000, 2000, 359, 692, 3), 1.857));
    assert.equal(kanZooma(zoomSkala(1200, 1500, 359, 692, 3)), false);
  });

  it("aldrig under 1 och 1 när måtten saknas", () => {
    assert.equal(zoomSkala(400, 400, 880, 738, 2), 1);
    assert.equal(zoomSkala(0, 2000, 880, 738, 1), 1);
    assert.equal(zoomSkala(2000, 2000, 0, 738, 1), 1);
    assert.equal(zoomSkala(2000, 2000, 880, 738, 0), ZOOM_TAK, "okänd täthet räknas som 1");
    assert.equal(zoomSkala(2000, 2000, 880, 738, 1, 4), 2000 / 738);
  });

  it("zoomen syns först från 1,15 gånger", () => {
    assert.equal(ZOOM_MINST, 1.15);
    assert.equal(kanZooma(1.15), true);
    assert.equal(kanZooma(1.149), false);
  });
});

describe("galleriet och förstoringen använder adresserna", () => {
  const galleri = las("components", "gallery.tsx");
  const laddare = las("lib", "hjalte-loader.ts");
  const css = las("app", "globals.css");

  it("☠️ huvudbilden och förstoringens bas har samma laddare och sizes (en cache-träff)", () => {
    assert.equal(galleri.split("loader={isWix ? wixHjalteLoader : undefined}").length - 1, 1);
    assert.match(galleri, /loader=\{main\.includes\("static\.wixstatic\.com"\) \? wixHjalteLoader : undefined\}[\s\S]{0,200}sizes=\{HERO_SIZES\}[\s\S]{0,80}className="lb-base"/);
    assert.match(laddare, /return medSkarpning\(helBildUrl\(nyckel, width, quality \|\| HJALTE_KVALITET, crop\)\);/);
  });

  it("☠️ korten och bildrutorna under huvudbilden är oförändrade (fill, q_72)", () => {
    assert.match(laddare, /return medSkarpning\(tightFillUrl\(src, width, width, quality \|\| 72\)\);/);
    assert.equal(galleri.split("wixRutaLoader").length - 1, 3, "importen, videorutan och bildrutorna");
    assert.doesNotMatch(galleri, /wixMainLoader/);
    assert.equal(las("components", "card-gallery.tsx").split("loader={wixMainLoader}").length - 1, 3);
  });

  it("☠️ den skarpa visas först när den är hämtad och avkodad, utan intoning", () => {
    assert.match(galleri, /im\.src = zoomAdress\(src\);\s+\(typeof im\.decode === "function"/);
    assert.match(galleri, /\{skarpKlar && \(\s+<Image\s+key=\{"h" \+ main\}\s+src=\{zoomAdress\(main\)\}\s+unoptimized\s+alt=""\s+fill\s+loading="eager"/);
    assert.doesNotMatch(galleri, /opacity: lbHiReadyFor|lbHiFor|LB_HI/);
  });

  it("☠️ zoomen väntar på den skarpa filen och förstorar aldrig mer än den räcker till", () => {
    assert.match(galleri, /if \(!skarpKlar\) \{[\s\S]{0,200}setVantarZoom\(\{ src: main, px, py, b: r\.width, h: r\.height \}\);\s+laddaZoom\(main, "high"\);\s+return;\s+\}/);
    assert.match(galleri, /const s = zoomGrans\(r\);\s+if \(!kanZooma\(s\)\) return;/);
    assert.match(galleri, /const s = clamp\(g\.startScale \* \(dist\(a, b\) \/ g\.startDist\), 1, kanZooma\(tak\) \? tak : 1\);/);
    assert.doesNotMatch(galleri, /const s = 2\.5;|, 1, 4\);/);
    // Den väntande zoomen släpps när förstoringen stängs eller bilden byts.
    assert.match(galleri, /if \(!lightbox \|\| vantarZoom\.src !== main\) setVantarZoom\(null\);/);
    // Nyp före filen: snurran visas, och en fil som felat får ett nytt försök.
    assert.match(galleri, /if \(!skarpKlar\) \{ glomFel\(\); setNypVantar\(main\); \}\s+laddaZoom\(main, "high"\);/);
    assert.match(galleri, /const snurrar = Boolean\(vantarZoom\) \|\| \(nypVantar === main && !skarpKlar && zoomFil !== "fel"\);/);
    assert.match(galleri, /\{snurrar && <span className="lb-spin" aria-hidden \/>\}/);
  });

  it("☠️ utan decode(), eller när Safari avvisar den, avgör load-händelsen och bildens mått", () => {
    assert.match(galleri, /\(typeof im\.decode === "function" \? im\.decode\(\)\.catch\(\(\) => laddad\) : laddad\)\.then\(\s+\(\) => \(im\.naturalWidth > 0 \? klar\(\) : fel\(\)\),\s+fel,\s+\);/);
    assert.ok(galleri.indexOf("im.onerror = () => nej();") < galleri.indexOf("im.src = zoomAdress(src);"), "lyssnarna före adressen");
  });

  it("förladdningen: bilden man står på, och på datorn nästa; inget i sparläge", () => {
    assert.match(galleri, /if \(!lightbox \|\| !main \|\| skipSpeculative\(\)\) return;\s+laddaZoom\(main, "high"\);\s+if \(skarpKlar && imgs\.length > 1 && window\.matchMedia\?\.\("\(pointer: fine\)"\)\.matches\) \{\s+laddaZoom\(imgs\[\(active \+ 1\) % imgs\.length\], "low"\);/);
  });

  it("☠️ prioriteten sätts före adressen: hög för bilden man väntar på, låg bara för nästa", () => {
    // En pågående hämtning byter inte prioritet: attributet måste komma först.
    assert.ok(galleri.indexOf('im.setAttribute("fetchpriority", prio);') > 0);
    assert.ok(galleri.indexOf('im.setAttribute("fetchpriority", prio);') < galleri.indexOf("im.src = zoomAdress(src);"));
    const anrop = galleri.match(/laddaZoom\([^;]*?, "(?:high|low)"\)/g) ?? [];
    assert.equal(galleri.split("laddaZoom(").length - 1, anrop.length, "varje anrop anger en prioritet");
    assert.deepEqual(anrop.filter((a) => a.endsWith('"low")')), ['laddaZoom(imgs[(active + 1) % imgs.length], "low")']);
  });

  it("☠️ datorn: den skarpa hämtas när musen vilar på huvudbilden, aldrig med finger, i sparläge eller före LCP", () => {
    assert.match(galleri, /const FORVARM_ZOOM_MS = 150;/);
    assert.match(galleri, /if \(e\.pointerType !== "mouse" \|\| forvarmTimer\.current \|\| zoomFiler\[main\] \|\| zoomLaddas\.current\.has\(main\)\) return;\s+if \(!lcpDone \|\| skipSpeculative\(\)\) return;/);
    assert.match(galleri, /forvarmTimer\.current = setTimeout\(\(\) => \{\s+forvarmTimer\.current = null;\s+laddaZoom\(src, "high"\);\s+\}, FORVARM_ZOOM_MS\);/);
    // En pekare som redan vilade på bilden när sidan laddade får ingen pointerenter.
    assert.match(galleri, /onPointerEnter=\{onHeroPekare\}\s+onPointerMove=\{onHeroPekare\}\s+onPointerLeave=\{slappForvarm\}/);
    assert.match(galleri, /useEffect\(\(\) => slappForvarm, \[\]\);/);
  });

  it("☠️ hela bilden på vit platta: contain i galleriet och förstoringen", () => {
    assert.match(css, /\.gallery \.gmain img\{[^}]*object-fit:contain;background-color:#fff;/);
    assert.match(css, /\.gallery \.gmain img\.ghero-layer\{[^}]*object-fit:contain;/);
    assert.match(css, /\.lb-imgwrap\{position:absolute;inset:0;will-change:transform;background:#fff\}/);
    assert.match(galleri, /className="lb-base"\s+style=\{\{ objectFit: "contain" \}\}/);
  });
});
