// Run: node --test --experimental-strip-types lib/kopguide-elkamin.test.ts
//
// Köpguiden om elkaminer (Leonard 2026-12-01: "hitta ett bra ämne att göra en
// 10/10 köpguide som leder till köp och bra läsning"). Elkaminer var novembers
// mest besökta varukategori utan en guide (66 besökare och 173 sidvisningar på
// /kategori/elkaminer i Vercels statistik), och säsongen är nu. Samma form som
// de fem 3D-guiderna (lib/kopguider-3d.test.ts): ett kort svar överst,
// snabbval, tre steg, produktrader efter plats, beställningsdag och frågor sist.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getLocalPost, extractProducts } from "./local-blog.ts";

const SLUG = "elkamin-kopguide-2026";
const fil = (rel: string) => new URL(`../${rel}`, import.meta.url);
const md = readFileSync(fil(`content/blog/${SLUG}.md`), "utf8");
const kropp = md.replace(/^---[\s\S]*?\n---\n/, "");

/** Bredd och höjd ur en JPEG-fils SOF-segment. */
function jpegMatt(b: Uint8Array): { bredd: number; hojd: number } {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) throw new Error("ingen JPEG-markör");
    const m = b[i + 1];
    const langd = (b[i + 2] << 8) | b[i + 3];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { hojd: (b[i + 5] << 8) | b[i + 6], bredd: (b[i + 7] << 8) | b[i + 8] };
    }
    i += 2 + langd;
  }
  throw new Error("ingen SOF");
}

/** Bredd och höjd ur en WebP-fil (VP8, VP8L eller VP8X). */
function webpMatt(b: Uint8Array): { bredd: number; hojd: number } {
  const typ = String.fromCharCode(b[12], b[13], b[14], b[15]);
  if (typ === "VP8 ") return { bredd: ((b[27] << 8) | b[26]) & 0x3fff, hojd: ((b[29] << 8) | b[28]) & 0x3fff };
  if (typ === "VP8L") {
    const v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
    return { bredd: (v & 0x3fff) + 1, hojd: ((v >>> 14) & 0x3fff) + 1 };
  }
  if (typ === "VP8X") return { bredd: (b[24] | (b[25] << 8) | (b[26] << 16)) + 1, hojd: (b[27] | (b[28] << 8) | (b[29] << 16)) + 1 };
  throw new Error(`okänd WebP: ${typ}`);
}

const tredBilder = [...kropp.matchAll(/^\[!\[[^\]]*\]\((\/blog-[^)\s]+\.webp)\)\]\(([^\s)]+)/gm)].map((m) => ({ bild: m[1], mal: m[2] }));

test("guiden finns, i Köpguider, med ett 3D-omslag i bloggens form", async () => {
  const p = await getLocalPost(SLUG);
  assert.ok(p, SLUG);
  assert.equal(p.category, "Köpguider");
  assert.equal(p.primaryKeyword, "elkamin");
  assert.match(p.cover, /^\/blog-elkamin-2027-3d\.jpg$/);
  const b = readFileSync(fil(`public${p.cover}`));
  const { bredd, hojd } = jpegMatt(b);
  assert.equal(`${bredd} × ${hojd}`, "1800 × 945", "formen bloggen reserverar (1200 × 630)");
  assert.ok(b.length < 200_000, `omslaget väger ${b.length} byte`);
  assert.ok(p.alt.length > 40 && !p.alt.startsWith("Elkamin 2026"), "alt beskriver bilden, inte rubriken");
  // Rubriken i sökresultatet ryms (cirka 60 tecken), och beskrivningen också (cirka 160).
  assert.ok((p.seoTitle ?? p.title).length <= 60, p.seoTitle);
  // Ingressen är frontmatterns meta_description.
  assert.ok(p.excerpt.length <= 160, `${p.excerpt.length} tecken`);
});

test("ett kort svar överst, före första mellanrubriken", () => {
  assert.match(kropp.split(/^## /m)[0], /^> \*\*Kort svar:\*\* /m);
});

test("3D-bilderna är kvadratiska, lätta och länkar till kategorin, aldrig till en vara", () => {
  assert.ok(tredBilder.length >= 3, `${tredBilder.length} 3D-bilder`);
  for (const { bild, mal } of tredBilder) {
    const b = readFileSync(fil(`public${bild}`));
    const { bredd, hojd } = webpMatt(b);
    assert.equal(`${bredd} × ${hojd}`, "1200 × 1200", `${bild}: inläggets bildrutor är kvadratiska`);
    assert.ok(b.length < 150_000, `${bild} väger ${b.length} byte`);
    assert.equal(mal, "/kategori/elkaminer", `${bild} länkar till ${mal}`);
  }
});

test("bildernas beskrivning ligger i tools/bloggbild/elkamin.json och ritar samma filer", () => {
  const spec = JSON.parse(readFileSync(fil("tools/bloggbild/elkamin.json"), "utf8")) as { ut: string }[];
  const ritade = new Set(spec.map((s) => s.ut.replace(/^public/, "")));
  for (const a of [...tredBilder.map((b) => b.bild), md.match(/^cover: (\S+)$/m)?.[1]]) assert.ok(a && ritade.has(a), `${a} ritas av elkamin.json`);
});

test("varorna i produktraderna bär sina egna bilder från Wix", () => {
  const varor = extractProducts(md);
  assert.ok(varor.length >= 18, `${varor.length} varor`);
  for (const v of varor) {
    assert.match(v.url, /\/produkt\/[a-z0-9-]+$/);
    assert.match(v.image, /^https:\/\/static\.wixstatic\.com\/media\//, `${v.url}: varans egen bild`);
  }
});

test("frågorna står sist, minst sex, och inget avgränsarstreck stoppar texten", async () => {
  const p = await getLocalPost(SLUG);
  assert.ok((p?.faq?.length ?? 0) >= 6, `${p?.faq?.length} frågor`);
  const rubriker = [...kropp.matchAll(/^## (.*)$/gm)].map((m) => m[1]);
  assert.match(rubriker[rubriker.length - 1], /^Vanliga frågor/);
  assert.ok(!/^---\s*$/m.test(kropp), "--- avslutar renderingen (lib/local-blog.ts)");
});

test("☠️ inga priser, inga lagersiffror och inga antal varor i texten: de åldras", () => {
  assert.doesNotMatch(kropp, /(Just nu har vi|Jämför våra|i lager:|Här finns) \d+/);
  // Priser står på produktsidan. Elpriset i räkneexemplet (kronor per kWh) och
  // fraktgränsen (fri frakt över 499 kr, som i alla guider) är inga varupriser.
  const utanUndantag = kropp.replace(/\d+ kronor (per kWh|i timmen)/g, "").replace(/fri frakt över \d+ kr/g, "");
  assert.doesNotMatch(utanUndantag, /\d[\d ]* ?(kr|kronor)\b/);
});

test("☠️ julens beställningsdag är borta: den gäller inte längre", () => {
  // Till 2026-12-22 stod "beställ senast tisdag 15 december" här. Inför nästa jul
  // sätts en ny dag, samma som i julklapps-, hund- och julgransguiden
  // (CLAUDE.md, "Datumen åldras"), och då byts det här provet tillbaka.
  assert.doesNotMatch(kropp, /beställ senast|till julafton|hemma (före|till) jul/i);
  assert.match(kropp, /3–6 arbetsdagar/);
});
