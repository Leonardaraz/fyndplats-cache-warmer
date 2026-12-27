// Run: node --test --experimental-strip-types lib/feed/google-film.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filmForGoogle, filmrad, varorIFleraFarger } from "./google-film.ts";

const ID = "b379ce_c5310228a5ca41baa69fea6f91babf13";
const V = `https://video.wixstatic.com/video/${ID}`;
const fil = (storlek: string, width: number, height: number, url = `${V}/${storlek}/mp4/file.mp4`) => ({ url, width, height, format: "mp4" });
const HLS = { url: `https://files.wix.com/site/media/video/${ID}/repackage/hls`, width: 0, height: 0, format: "hls" };
const post = (...files: object[]) => ({ mediaType: "video", video: { files } });
const BILD = { mediaType: "image", image: { url: "https://static.wixstatic.com/media/a.jpg" } };

describe("filmForGoogle: varans film ur mediaposterna", () => {
  it("tar den största filen, efter bilderna", () => {
    assert.equal(filmForGoogle([BILD, BILD, post(fil("360p", 640, 360), fil("1080p", 1920, 1080), fil("720p", 1280, 720), HLS)]), `${ID}/1080p`);
    assert.equal(filmForGoogle([post(fil("720p", 1280, 720), fil("480p", 854, 480))]), `${ID}/720p`);
  });

  it("ingen film ger ingenting", () => {
    for (const x of [undefined, null, [], [BILD], [null], [{ video: null }], [post()], [post(HLS)]]) assert.equal(filmForGoogle(x), undefined);
  });

  it("under 720p nekar Google, så den skickas inte", () => {
    assert.equal(filmForGoogle([post(fil("480p", 854, 480))]), undefined);
    assert.equal(filmForGoogle([post(fil("720p", 1276, 716))]), undefined);
    assert.equal(filmForGoogle([post(fil("720p", 332, 720))]), undefined);
  });

  it("Google tar 16:9, 9:16 och 1:1, med några bildpunkters marginal", () => {
    for (const [b, h] of [[1920, 1080], [1904, 1080], [1920, 1068], [1080, 1920], [1080, 1080]]) assert.equal(filmForGoogle([post(fil("1080p", b, h))]), `${ID}/1080p`, `${b}x${h}`);
    for (const [b, h] of [[1440, 1080], [1840, 1080], [1440, 720]]) assert.equal(filmForGoogle([post(fil("1080p", b, h))]), undefined, `${b}x${h}`);
  });

  it("bara Wix egna adresser, och aldrig förhandsbilderna i en storyboard", () => {
    assert.equal(filmForGoogle([post(fil("1080p", 1920, 1080, "https://exempel.se/video/x/1080p/mp4/file.mp4"))]), undefined);
    assert.equal(filmForGoogle([post(fil("144p", 4096, 2304, `${V}/storyboard/144p/mp4/file.mp4`), fil("720p", 1280, 720))]), `${ID}/720p`);
  });

  it("duger inte den första filmen tas nästa", () => {
    assert.equal(filmForGoogle([post(fil("480p", 854, 480)), post(fil("720p", 1280, 720))]), `${ID}/720p`);
  });
});

describe("filmrad: raden i Google-flödet", () => {
  it("skriver hela adressen till filen", () => {
    assert.equal(filmrad(`${ID}/1080p`), `\n      <g:video_link>${V}/1080p/mp4/file.mp4</g:video_link>`);
  });

  it("är tom utan film, och för något som inte är en film", () => {
    for (const x of [undefined, "", "x", `${ID}/1080p/../..`, `${ID}/1080p&a=b`, "<b>/720p"]) assert.equal(filmrad(x), "");
  });
});

describe("varorIFleraFarger: filmen visar bara en färg", () => {
  it("två färger räknas, två storlekar i samma färg gör det inte", () => {
    const flera = varorIFleraFarger([
      { produkt: "fatolj", farg: "Grå" }, { produkt: "fatolj", farg: "Beige" },
      { produkt: "matta", farg: "Grå" }, { produkt: "matta", farg: "grå " },
      { produkt: "hylla", farg: "" }, { produkt: "hylla", farg: "" },
      { produkt: "", farg: "Röd" }, { produkt: "", farg: "Blå" },
    ]);
    assert.deepEqual([...flera], ["fatolj"]);
  });
});

describe("Google-flödet", () => {
  const rutt = readFileSync(new URL("../../app/feed/google.xml/route.ts", import.meta.url), "utf8");

  it("skriver filmen efter bilderna, men inte på en vara i flera färger", () => {
    assert.match(rutt, /<g:image_link>\$\{xmlEscape\(image\)\}<\/g:image_link>\$\{additional\}\$\{film\}/);
    assert.match(rutt, /const film = fleraFarger \? "" : filmrad\(product\?\.film\);/);
    assert.match(rutt, /const iFleraFarger = varorIFleraFarger\(variants\.map\(/);
    assert.match(rutt, /iFleraFarger\.has\(pid\)/);
  });

  it("filmen läses ur listan butiken ändå hämtar, utan egna anrop", () => {
    const products = readFileSync(new URL("../products.ts", import.meta.url), "utf8");
    assert.match(products, /film: filmForGoogle\(mediaItems\),/);
  });
});
