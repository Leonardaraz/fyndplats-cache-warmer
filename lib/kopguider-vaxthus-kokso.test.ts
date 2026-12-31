// Run: node --test --experimental-strip-types lib/kopguider-vaxthus-kokso.test.ts
//
// Två nya köpguider (Leonard 2026-12-26: "gör 2 nya blogg inlägg som kommer
// hjälpa vår seo"): växthus och köksö. Båda leder till kategorier som redan
// visas i Google men långt ner.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { getLocalPost, extractProducts } from "./local-blog.ts";
import { AMNE_FOR } from "./blogg-amnen.ts";

const GUIDER = {
  "vaxthus-kopguide-2027": { ord: "växthus", amne: "tradgard", kategori: "vaxthus", varor: 20, lankar: ["/kategori/vaxthus", "/kategori/tunnelvaxthus", "/kategori/vaxthus-odling"] },
  "kokso-kopguide-2027": { ord: "köksö", amne: "hem", kategori: "koksoar-koksvagnar", varor: 18, lankar: ["/kategori/koksoar-koksvagnar"] },
} as const;

const mapp = new URL("../content/blog/", import.meta.url);
const md = (slug: string) => readFileSync(new URL(`${slug}.md`, mapp), "utf8");
const kropp = (slug: string) => md(slug).replace(/^---[\s\S]*?\n---\n/, "");
const falt = (slug: string, namn: string) => md(slug).match(new RegExp(`^${namn}: "?(.*?)"?$`, "m"))?.[1] ?? "";

for (const [slug, krav] of Object.entries(GUIDER)) {
  test(`${slug}: sökordet, årtalet och måtten Google visar`, async () => {
    const p = await getLocalPost(slug);
    assert.ok(p, slug);
    assert.equal(p.category, "Köpguider");
    assert.equal(p.primaryKeyword, krav.ord);
    for (const t of [p.title, p.seoTitle ?? ""]) assert.match(t.toLowerCase(), new RegExp(`^${krav.ord}.*2027`), t);
    assert.ok((p.seoTitle ?? "").length <= 48, `${p.seoTitle?.length} tecken i titeln`);
    assert.ok(p.excerpt.length >= 110 && p.excerpt.length <= 160, `${p.excerpt.length} tecken i beskrivningen`);
    assert.equal(AMNE_FOR[slug], krav.amne);
  });

  test(`${slug}: omslaget är varans foto, och rutan sist leder till kategorin`, async () => {
    const p = await getLocalPost(slug);
    assert.match(p?.cover ?? "", /^https:\/\/static\.wixstatic\.com\/media\/[^/]+\/v1\/crop\/.*\/fill\/w_1200,h_630/);
    assert.ok((p?.alt.length ?? 0) > 40, "alt beskriver omslaget");
    assert.match(falt(slug, "cover_vara"), /^\/produkt\/[a-z0-9-]+$/);
    assert.ok(falt(slug, "cover_varunamn").length > 5);
    assert.equal(falt(slug, "butikskategori"), krav.kategori);
    for (const l of krav.lankar) assert.ok(kropp(slug).includes(`](${l})`), l);
  });

  test(`${slug}: ett kort svar överst och frågorna sist`, async () => {
    const p = await getLocalPost(slug);
    assert.match(kropp(slug).split(/^## /m)[0], /^> \*\*Kort svar:\*\* /m);
    assert.ok((p?.faq?.length ?? 0) >= 8, `${p?.faq?.length} frågor`);
    const rubriker = [...kropp(slug).matchAll(/^## (.*)$/gm)].map((m) => m[1]);
    assert.equal(rubriker.at(-1), "Vanliga frågor");
    assert.ok(!/^---\s*$/m.test(kropp(slug)), "--- avslutar renderingen (lib/local-blog.ts)");
    assert.ok(!p?.faq?.some((f) => /Källa|https?:\/\//.test(f.a)), "ingen källrad i ett svar");
  });

  test(`${slug}: varje vara har sitt eget foto, och inget foto kommer två gånger`, () => {
    const varor = extractProducts(md(slug));
    assert.ok(varor.length >= krav.varor, `${varor.length} varor`);
    for (const v of varor) {
      assert.match(v.url, /\/produkt\/[a-z0-9-]+$/);
      assert.match(v.image, /^https:\/\/static\.wixstatic\.com\/media\//, v.url);
    }
    const bilder = [...md(slug).matchAll(/static\.wixstatic\.com\/media\/([^/)\s]+)/g)].map((m) => m[1]);
    assert.deepEqual(bilder.filter((b, i) => bilder.indexOf(b) !== i), []);
  });

  test(`${slug}: ☠️ inga priser, inga antal varor och inga leverantörer: priserna sätts om varje dag`, () => {
    const t = kropp(slug).replace(/fri frakt över \d+ kr/g, "");
    assert.doesNotMatch(t, /\d[\d ]* ?(kr|kronor)\b/);
    assert.doesNotMatch(t, /(Just nu har vi|Jämför våra|i lager:|Här finns) \d+/);
    assert.doesNotMatch(md(slug), /aosom|vevor|outsunny|homcom|aliexpress|songmics/i);
    assert.doesNotMatch(md(slug), /—/, "tankstreck i texten: använd –");
  });

  test(`${slug}: minst två andra inlägg länkar hit`, () => {
    const fran = readdirSync(mapp).filter((f) => f.endsWith(".md") && f !== `${slug}.md` && readFileSync(new URL(f, mapp), "utf8").includes(`](/blogg/${slug})`));
    assert.ok(fran.length >= 2, fran.join(", "));
  });
}

test("☠️ bygglovet: Boverkets alla villkor står med, och texten säger var de kommer ifrån", () => {
  const t = kropp("vaxthus-kopguide-2027");
  const del = t.slice(t.indexOf("## Behöver du bygglov"), t.indexOf("\n## ", t.indexOf("## Behöver du bygglov") + 5));
  for (const r of [/30 m²/, /4,0 m/, /4,5 m/, /45 m²/, /skriftligt/, /kommunen/i, /50 m²/, /65 m²/]) assert.match(del, r);
  assert.match(del, /https:\/\/www\.boverket\.se\//);
});

test("köksön: gångmåttet och platsen per person har sin källa", () => {
  const t = kropp("kokso-kopguide-2027");
  assert.match(t, /110–130 cm/);
  assert.match(t, /60 cm/);
  assert.match(t, /https:\/\/www\.vedum\.se\//);
});
