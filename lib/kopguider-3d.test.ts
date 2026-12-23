// De fem köpguiderna som skrevs om 2026-11-28 (Leonard: "välja ut de 5 som är
// bäst och göra dom enkla o förstå och följa så de leder till köp, och bilderna
// ska vara 3d kodade premium edition"). Bilderna ritas med tools/bloggbild.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { getLocalPost, extractProducts } from "./local-blog.ts";

const GUIDER = [
  "hobby-for-vuxna",
  "julklappstips-2026",
  "elbil-akbil-barn-kopguide",
  "presenter-till-hundalskaren",
  "konstgjord-julgran-kopguide-2026",
] as const;

const fil = (rel: string) => new URL(`../${rel}`, import.meta.url);
const md = (slug: string) => readFileSync(fil(`content/blog/${slug}.md`), "utf8");
const kropp = (slug: string) => md(slug).replace(/^---[\s\S]*?\n---\n/, "");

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

/** 3D-bilderna i texten: bildrader vars bild bor i /public. */
const tredBilder = (slug: string) =>
  [...kropp(slug).matchAll(/^\[!\[[^\]]*\]\((\/blog-[^)\s]+\.webp)\)\]\(([^\s)]+)/gm)].map((m) => ({ bild: m[1], mal: m[2] }));

for (const slug of GUIDER) {
  test(`${slug}: omskriven 2026-11-28 med ett 3D-omslag i bloggens form`, async () => {
    const p = await getLocalPost(slug);
    assert.ok(p, slug);
    assert.equal(p.updated, slug === "elbil-akbil-barn-kopguide" ? "2026-12-22" : "2026-11-28");
    assert.match(p.cover, /^\/blog-[a-z0-9-]+-3d\.jpg$/);
    const b = readFileSync(fil(`public${p.cover}`));
    const { bredd, hojd } = jpegMatt(b);
    assert.equal(`${bredd} × ${hojd}`, "1800 × 945", "formen bloggen reserverar (1200 × 630)");
    assert.ok(b.length < 200_000, `omslaget väger ${b.length} byte`);
    assert.ok(p.alt.length > 40 && !/^Konstgjord julgran 2026 –|^Julklappstips 2026 –/.test(p.alt), "alt beskriver bilden, inte rubriken");
  });

  test(`${slug}: ett kort svar överst, före första mellanrubriken`, () => {
    const fore = kropp(slug).split(/^## /m)[0];
    assert.match(fore, /^> \*\*Kort svar:\*\* /m);
  });

  test(`${slug}: 3D-bilderna är kvadratiska, lätta och länkar till en kategori, aldrig till en vara`, () => {
    const bilder = tredBilder(slug);
    assert.ok(bilder.length >= 2, `${bilder.length} 3D-bilder`);
    for (const { bild, mal } of bilder) {
      const b = readFileSync(fil(`public${bild}`));
      const { bredd, hojd } = webpMatt(b);
      assert.equal(`${bredd} × ${hojd}`, "1200 × 1200", `${bild}: inläggets bildrutor är kvadratiska`);
      assert.ok(b.length < 150_000, `${bild} väger ${b.length} byte`);
      // En bildrad som länkar till /produkt/ blir en vara i ItemList, med 3D-scenen som varans bild.
      assert.match(mal, /^\/kategori\/[a-z0-9-]+$/, `${bild} länkar till ${mal}`);
    }
    for (const v of extractProducts(md(slug))) assert.match(v.image, /^https:\/\/static\.wixstatic\.com\/media\//, `${v.url}: varans egen bild`);
  });

  test(`${slug}: frågorna står sist, och inget avgränsarstreck stoppar texten`, async () => {
    const p = await getLocalPost(slug);
    assert.ok((p?.faq?.length ?? 0) >= 6, `${p?.faq?.length} frågor`);
    const rubriker = [...kropp(slug).matchAll(/^## (.*)$/gm)].map((m) => m[1]);
    assert.match(rubriker[rubriker.length - 1], /^Vanliga frågor/);
    assert.ok(!/^---\s*$/m.test(kropp(slug)), "--- avslutar renderingen (lib/local-blog.ts)");
    assert.ok(!p?.faq?.some((f) => /Källor|https?:\/\//.test(f.a)), "ingen källrad i ett svar");
  });

  test(`${slug}: bildernas beskrivning ligger i tools/bloggbild och ritar samma filer`, () => {
    const namn = { "hobby-for-vuxna": "hobby", "julklappstips-2026": "julklapp", "elbil-akbil-barn-kopguide": "elbil", "presenter-till-hundalskaren": "hund", "konstgjord-julgran-kopguide-2026": "julgran" }[slug];
    const spec = JSON.parse(readFileSync(fil(`tools/bloggbild/${namn}.json`), "utf8")) as { ut: string }[];
    const ritade = new Set(spec.map((s) => s.ut.replace(/^public/, "")));
    const anvanda = [...tredBilder(slug).map((b) => b.bild), md(slug).match(/^cover: (\S+)$/m)?.[1]];
    for (const a of anvanda) assert.ok(a && ritade.has(a), `${a} ritas av tools/bloggbild/${namn}.json`);
  });
}

test("☠️ köpguiderna nämner inga lagersiffror eller antal varor i sortimentet: de åldras", () => {
  for (const slug of GUIDER) {
    assert.doesNotMatch(kropp(slug), /(Just nu har vi|Jämför våra|i lager:|Här finns) \d+/, slug);
  }
});

test("bildverktyget finns: mallen, skriptet och loggan", () => {
  for (const f of ["tools/bloggbild/studio.html", "tools/bloggbild/rita.cjs", "tools/bloggbild/kub.svg"]) assert.ok(existsSync(fil(f)), f);
});
