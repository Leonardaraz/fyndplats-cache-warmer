// Produktbilderna snabbare (Leonard 2026-12-06): rätt bild direkt i galleriet,
// grannarna i rätt ordning, täckande PNG som JPEG och kundbilderna skalade.
// Mätningarna bakom står i CLAUDE.md, "Produktsidans bilder: rätt bild direkt".
// Run: node --test --experimental-strip-types lib/produktbilder-fart.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { arTackandePng, PNG_JPEG_KVALITET, somJpeg } from "./png-jpeg.ts";
import { PNG_TACKANDE, PNG_TACKANDE_ANTAL, PNG_TACKANDE_DATUM } from "./png-tackande.ts";
import { medSkarpning, WIX_SKARPNING } from "./wix-crop.ts";
import { FIT_KANT, RECENSIONSBILD_RUTA, recensionsbildUrl } from "./wix-media-key.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");
const nyckel = (prefix: string, ext = "png") => `b379ce_${prefix}${"0".repeat(24)}~mv2.${ext}`;

describe("täckande PNG hämtas som JPEG", () => {
  it("listan är åtta hextecken per post, sorterad och utan dubbletter", () => {
    assert.match(PNG_TACKANDE, /^[0-9a-f]+$/);
    assert.equal(PNG_TACKANDE.length, 8 * PNG_TACKANDE_ANTAL);
    const poster = PNG_TACKANDE.match(/.{8}/g) ?? [];
    assert.deepEqual([...poster].sort(), poster);
    assert.equal(new Set(poster).size, poster.length);
    assert.ok(PNG_TACKANDE_ANTAL > 1000, `${PNG_TACKANDE_ANTAL} poster`);
    assert.match(PNG_TACKANDE_DATUM, /^\d{4}-\d{2}-\d{2}$/);
  });

  it("kända täckande PNG står i listan, de två som kan vara genomskinliga gör det inte", () => {
    // Kontorsstolens tredje bild (681 kB förlustfri WebP, 206 kB som JPEG) och ett av Fyndplats måttkort.
    assert.equal(arTackandePng(nyckel("b0f3bd6f"), PNG_TACKANDE), true);
    assert.equal(arTackandePng(nyckel("ce9be7ec"), PNG_TACKANDE), true);
    // Färgtyp 6 (RGBA) och en fil som heter .png men inte är en PNG.
    assert.equal(arTackandePng(nyckel("ca370c81"), PNG_TACKANDE), false);
    assert.equal(arTackandePng(nyckel("8ba13594"), PNG_TACKANDE), false);
  });

  it("☠️ bara PNG i listan: allt annat hämtas som förut", () => {
    assert.equal(arTackandePng(nyckel("b0f3bd6f", "jpg"), PNG_TACKANDE), false);
    assert.equal(arTackandePng(nyckel("b0f3bd6f", "PNG"), PNG_TACKANDE), true);
    assert.equal(arTackandePng(nyckel("ffffffff"), PNG_TACKANDE), false);
    assert.equal(arTackandePng(null, PNG_TACKANDE), false);
    assert.equal(arTackandePng(undefined, PNG_TACKANDE), false);
    assert.equal(arTackandePng("", PNG_TACKANDE), false);
    assert.equal(arTackandePng("b379ce_b0f3bd6f~mv2.png", PNG_TACKANDE), false, "för kort fil-id");
    assert.equal(arTackandePng(nyckel("b0f3bd6f"), ""), false, "tom lista");
  });

  it("adressen blir JPEG q85 med samma skärpning, och bara slutet byts", () => {
    const fill = `https://static.wixstatic.com/media/${nyckel("b0f3bd6f")}/v1/fill/w_1084,h_1084,al_c,q_${PNG_JPEG_KVALITET}/file.webp`;
    assert.equal(
      somJpeg(medSkarpning(fill)),
      `https://static.wixstatic.com/media/${nyckel("b0f3bd6f")}/v1/fill/w_1084,h_1084,al_c,q_85,${WIX_SKARPNING}/file.jpg`,
    );
    const crop = `https://static.wixstatic.com/media/${nyckel("b0f3bd6f")}/v1/crop/x_44,y_0,w_1512,h_1512/fill/w_384,h_384,al_c,q_85/file.webp`;
    assert.match(somJpeg(medSkarpning(crop)), /\/crop\/x_44,y_0,w_1512,h_1512\/fill\/w_384,h_384,al_c,q_85,usm_[^/]+\/file\.jpg$/);
    assert.equal(somJpeg("https://example.com/file.webp.png"), "https://example.com/file.webp.png");
  });

  it("☠️ laddaren byter bara för listans PNG, och vanliga bilder får samma adress som förut", () => {
    const laddare = las("lib", "hjalte-loader.ts");
    assert.match(
      laddare,
      /if \(arTackandePng\(wixMediaKey\(src\), PNG_TACKANDE\)\) return somJpeg\(medSkarpning\(tightFillUrl\(src, width, width, PNG_JPEG_KVALITET\)\)\);\s+return medSkarpning\(tightFillUrl\(src, width, width, quality \|\| 72\)\);/,
    );
    // Adressbyggaren som flöden, mejl och delningsbilder använder rörs inte.
    assert.doesNotMatch(las("lib", "wix-image.ts"), /png-jpeg|png-tackande|somJpeg/);
    // Huvudbildens laddare och förstoringens skarpa bild byter för samma lista
    // (2026-12-10: hela bilden, lib/zoom-bild.ts).
    assert.match(laddare, /if \(arTackandePng\(nyckel, PNG_TACKANDE\)\) return somJpeg\(medSkarpning\(helBildUrl\(nyckel, width, PNG_JPEG_KVALITET, crop\)\)\);/);
    assert.match(laddare, /return arTackandePng\(nyckel, PNG_TACKANDE\) \? somJpeg\(url\) : url;/);
    // Förhämtningen vid tryck och sidans tidiga skript bygger med huvudbildens laddare.
    assert.match(las("lib", "hjaltebild-varm.ts"), /loader: wixHjalteLoader/);
    assert.match(las("app", "produkt", "[slug]", "page.tsx"), /hjaltebildKandidater\(b\)/);
  });
});

describe("kundbilderna i recensionerna skalas hos Wix", () => {
  const ra = `https://static.wixstatic.com/media/${nyckel("12345678", "jpg")}`;

  it("rutan får 360 px och förstoringen 1 400 px, båda WebP", () => {
    assert.equal(RECENSIONSBILD_RUTA, 360);
    assert.equal(recensionsbildUrl(ra), `${ra}/v1/fit/w_360,h_360,q_80/file.webp`);
    assert.equal(recensionsbildUrl(ra, FIT_KANT), `${ra}/v1/fit/w_1400,h_1400,q_85/file.webp`);
    assert.equal(recensionsbildUrl(`${ra}/`), `${ra}/v1/fit/w_360,h_360,q_80/file.webp`);
  });

  it("☠️ WebP också för PNG: Wix gör genomskinligt svart i JPEG", () => {
    const png = `https://static.wixstatic.com/media/${nyckel("12345678")}`;
    assert.match(recensionsbildUrl(png), /\/file\.webp$/);
  });

  it("andra adresser lämnas orörda", () => {
    for (const url of [
      `${ra}/v1/fill/w_168,h_168,al_c,q_80/file.webp`,
      "https://ae01.alicdn.com/kf/S1234.jpg",
      "/recensioner/foto.jpg",
      `${ra}?token=1`,
      "",
    ]) assert.equal(recensionsbildUrl(url), url, url);
  });

  it("☠️ nekar Wix skalningen visas originalet, och först därefter räknas bilden som trasig", () => {
    const rec = las("components", "ProductReviews.tsx");
    assert.match(rec, /src=\{rutansBild\(url\)\}/);
    assert.match(rec, /const rutansBild = \(url: string\) => \(originalFor\.has\(url\) \? url : recensionsbildUrl\(url\)\);/);
    assert.match(rec, /if \(!originalFor\.has\(url\) && recensionsbildUrl\(url\) !== url\) setOriginalFor\(\(f\) => new Set\(f\)\.add\(url\)\);\s+else setTrasigaBilder/);
    assert.match(rec, /src=\{storOriginal === photo\.url \? photo\.url : recensionsbildUrl\(photo\.url, FIT_KANT\)\}/);
    assert.doesNotMatch(rec, /src=\{url\}/);
  });

  it("☠️ en skalning som nekades innan sidan hydrerats fångas också", () => {
    // React kopplar onError först vid hydreringen och spelar inte upp ett fel
    // som redan hänt. Mätt mot ett lokalt bygge: utan avläsningen blev det en
    // tom knapp i stället för originalet.
    const rec = las("components", "ProductReviews.tsx");
    assert.match(rec, /data-url=\{url\}/);
    assert.match(rec, /<section className="sec revsec" id="recensioner" ref=\{sektionRef\}>/);
    assert.match(rec, /querySelectorAll<HTMLImageElement>\("img\.rev-photo\[data-url\]"\)\.forEach\(\(im\) => \{\s+if \(im\.complete && im\.naturalWidth === 0 && im\.dataset\.url\) bildFelade\(im\.dataset\.url\);/);
  });
});

describe("galleriet: rätt bild direkt och grannarna i rätt ordning", () => {
  const galleri = las("components", "gallery.tsx");
  const css = las("app", "globals.css");

  it("en tryckt bild utan stor fil visar bildrutans fil efter en kort paus", () => {
    const paus = Number(galleri.match(/const FORHAND_PAUS_MS = (\d+);/)?.[1]);
    assert.ok(paus > 0 && paus < 250, `pausen ${paus} ms`);
    assert.match(galleri, /if \(shown === main \|\| glomt\) return;/);
    // Bara samma foto, bara en hämtad fil och minst lika bred som kortets bild får vara.
    assert.match(galleri, /if \(wixMediaKey\(url\) !== nyckel \|\| wixUtbredd\(url\) < KORTBILD_MINSTA_BREDD\) continue;/);
    assert.match(galleri, /if \(!url \|\| !im\.complete \|\| im\.naturalWidth === 0\) continue;/);
    // Hann den stora filen fram under pausen tonar den in som vanligt.
    assert.match(galleri, /if \(im\.dataset\.src === main && im\.complete && im\.naturalWidth > 0\) return;/);
    assert.match(galleri, /setForhand\(\(f\) => \(f\[main\] === url \? f : \{ \.\.\.f, \[main\]: url \}\)\);\s+setShown\(main\);/);
  });

  it("☠️ förhandsbilden ligger som bakgrund under lagrets egen fil, med placeholder empty", () => {
    assert.match(galleri, /const underBild = isInitial && kortbild \? kortbild : forhand\[src\];/);
    assert.match(galleri, /placeholder=\{underBild \? "empty" : "blur"\}/);
    // Bara tills lagrets egen fil kommit: den visas hel, och förhandsbilden är kvadratisk.
    assert.match(galleri, /style=\{underBild && !loaded\[src\] \? somBakgrund\(underBild\) : undefined\}/);
  });

  it("snurran tonar in efter 0,25 s, också med minska rörelse", () => {
    assert.match(css, /\.gallery \.gmain \.ghero-spin\{[^}]*opacity:0;animation:gheroSpin \.7s linear infinite,gheroSpinIn \.2s ease \.25s forwards;/);
    assert.match(css, /@keyframes gheroSpinIn\{to\{opacity:1\}\}/);
    assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.gallery \.gmain \.ghero-spin\{animation:gheroSpinIn \.2s ease \.25s forwards!important\}\}/);
  });

  it("grannarna startar direkt när den visade bilden är klar, bulken efter", () => {
    assert.match(galleri, /const aktivKlar = !!loaded\[main\] \|\| !!felade\[main\];/);
    assert.match(
      galleri,
      /if \(!lcpDone \|\| !aktivKlar \|\| imgs\.length <= 1 \|\| skipSpeculative\(\)\) return;[\s\S]{0,240}?const t = setTimeout\(\(\) => addMounted\(nearWindow\(active, imgs\.length\)\.map\(\(i\) => imgs\[i\]\)\), 0\);/,
    );
    assert.match(galleri, /if \(!lcpDone \|\| !aktivKlar \|\| skipSpeculative\(\)\) return;\s+return onIdle\(doPreload, 3000\);/);
    // En bild som inte gick att hämta stoppar inte grannarna.
    assert.match(galleri, /onError=\{\(\) => setFelade\(\(f\) => \(f\[src\] \? f : \{ \.\.\.f, \[src\]: true \}\)\)\}/);
  });
});
