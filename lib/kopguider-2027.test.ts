// Run: node --test --experimental-strip-types lib/kopguider-2027.test.ts
//
// De fjorton köpguiderna som hade 2026 i titeln (Leonard 2026-12-22: "kör sen
// punkt 2", uppdatera guiderna, dieselvärmare först). Tre skrevs om i samma form
// som 3D-guiderna, sju fick nya varor och nytt år, och fyra där vi inte längre
// säljer varan tappade året i stället för att låtsas vara en ny upplaga.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { getLocalPost, extractProducts } from "./local-blog.ts";

const DATUM = "2026-12-22";

/** Omskrivna från grunden: kort svar, tre steg, produktrader efter behov, frågor sist. */
const OMSKRIVNA = {
  "dieselvarmare-kopguide-2026": { ord: "dieselvärmare", varor: 16 },
  "uppblasbart-talt-kopguide-2026": { ord: "uppblåsbart tält", varor: 9 },
  "paviljong-kopguide-2026": { ord: "paviljong", varor: 14 },
} as const;

/** Nya varor i stället för slutsålda, genomgångna fakta och nytt år. */
const GENOMGANGNA = [
  "elbil-akbil-barn-kopguide",
  "elkamin-kopguide-2026",
  "baddfatolj-kopguide-2026",
  "klostrad-kopguide-2026",
  "uppresningsfatolj-kopguide-2026",
  "leksakskok-kopguide-2026",
  "terrassvarmare-kopguide-2026",
] as const;

/** Vi säljer inte varan (eller en enda): råden står kvar, men utan årtal. */
const UTAN_AR = [
  "bladlos-nackflakt-kopguide-2026",
  "stjarnprojektor-kopguide-2026",
  "massagepistol-kopguide-2026",
  "barbar-projektor-kopguide-2026",
] as const;

const fil = (rel: string) => new URL(`../${rel}`, import.meta.url);
const md = (slug: string) => readFileSync(fil(`content/blog/${slug}.md`), "utf8");
const kropp = (slug: string) => md(slug).replace(/^---[\s\S]*?\n---\n/, "");

for (const [slug, krav] of Object.entries(OMSKRIVNA)) {
  test(`${slug}: omskriven inför 2027, med sökordet för hela varan`, async () => {
    const p = await getLocalPost(slug);
    assert.ok(p, slug);
    assert.equal(p.updated, DATUM);
    assert.equal(p.date, md(slug).match(/^publish_date: (\S+)$/m)?.[1], "publiceringsdagen står kvar");
    assert.equal(p.category, "Köpguider");
    assert.equal(p.primaryKeyword, krav.ord);
    for (const t of [p.title, p.seoTitle ?? ""]) assert.match(t.toLowerCase(), new RegExp(`${krav.ord}.*2027`), t);
    assert.ok((p.seoTitle ?? "").length <= 48, `${p.seoTitle}: ${p.seoTitle?.length} tecken`);
    assert.ok(p.excerpt.length >= 110 && p.excerpt.length <= 160, `${p.excerpt.length} tecken i beskrivningen`);
    assert.ok(p.alt.length > 40, "alt beskriver omslaget");
  });

  test(`${slug}: ett kort svar överst och frågorna sist`, async () => {
    const p = await getLocalPost(slug);
    assert.match(kropp(slug).split(/^## /m)[0], /^> \*\*Kort svar:\*\* /m);
    assert.ok((p?.faq?.length ?? 0) >= 8, `${p?.faq?.length} frågor`);
    const rubriker = [...kropp(slug).matchAll(/^## (.*)$/gm)].map((m) => m[1]);
    assert.match(rubriker[rubriker.length - 1], /^Vanliga frågor/);
    assert.ok(!/^---\s*$/m.test(kropp(slug)), "--- avslutar renderingen (lib/local-blog.ts)");
    assert.ok(!p?.faq?.some((f) => /Källor|https?:\/\//.test(f.a)), "ingen källrad i ett svar");
  });

  test(`${slug}: varorna ligger i produktrader med sina egna bilder`, () => {
    const varor = extractProducts(md(slug));
    assert.ok(varor.length >= krav.varor, `${varor.length} varor`);
    for (const v of varor) {
      assert.match(v.url, /\/produkt\/[a-z0-9-]+$/);
      assert.match(v.image, /^https:\/\/static\.wixstatic\.com\/media\//, `${v.url}: varans egen bild`);
    }
  });

  test(`${slug}: ☠️ inga priser och inga antal varor i texten: de åldras`, () => {
    const t = kropp(slug).replace(/fri frakt över \d+ kr/g, "").replace(/\d+ kronor (per kWh|i timmen)/g, "");
    assert.doesNotMatch(t, /\d[\d ]* ?(kr|kronor)\b/);
    assert.doesNotMatch(t, /(Just nu har vi|Jämför våra|i lager:|Här finns) \d+/);
    assert.doesNotMatch(t, /\b(våra|alla) (två|tre|fyra|fem|sex|sju|åtta) (värmare|dieselvärmare|modeller|modellerna|värmarna|tält|lufttält|paviljonger)/i);
  });
}

test("dieselguidens 3D-bilder har bloggens form, länkar till en kategori och ritas av bildverktyget", async () => {
  const slug = "dieselvarmare-kopguide-2026";
  const p = await getLocalPost(slug);
  assert.equal(p?.cover, "/blog-dieselvarmare-3d.jpg");
  const bilder = [...kropp(slug).matchAll(/^\[!\[[^\]]*\]\((\/blog-[^)\s]+\.webp)\)\]\(([^\s)]+)/gm)].map((m) => ({ bild: m[1], mal: m[2] }));
  assert.ok(bilder.length >= 2, `${bilder.length} 3D-bilder`);
  const spec = JSON.parse(readFileSync(fil("tools/bloggbild/dieselvarmare.json"), "utf8")) as { ut: string }[];
  const ritade = new Set(spec.map((s) => s.ut.replace(/^public/, "")));
  for (const { bild, mal } of bilder) {
    assert.ok(existsSync(fil(`public${bild}`)), bild);
    assert.ok(readFileSync(fil(`public${bild}`)).length < 150_000, `${bild} är för tung`);
    assert.match(mal, /^\/kategori\/[a-z0-9-]+$/, `${bild} länkar till ${mal}`);
    assert.ok(ritade.has(bild), `${bild} ritas av tools/bloggbild/dieselvarmare.json`);
  }
  assert.ok(ritade.has("/blog-dieselvarmare-3d.jpg"));
  assert.ok(readFileSync(fil("public/blog-dieselvarmare-3d.jpg")).length < 200_000);
});

test("☠️ dieselguiden säger avgaserna ut, egen kolmonoxidvarnare och aldrig i ett stängt garage", () => {
  const t = kropp("dieselvarmare-kopguide-2026");
  assert.match(t, /avgasröret[^.]*ut i det fria/i);
  assert.match(t, /egen kolmonoxidvarnare/i);
  assert.match(t, /aldrig[^.]*stängt garage/i);
  assert.match(t, /vinterdiesel/i);
});

test("dieselguiden förklarar att 5–8 kW är en storlek och att förbrukningen visar värmen", () => {
  const t = kropp("dieselvarmare-kopguide-2026");
  assert.match(t, /storleksklass/i);
  assert.match(t, /högsta förbrukning/i);
  // 0,36 l/h × cirka 9 kWh värme per liter är drygt 3 kW, inte 8.
  assert.doesNotMatch(t, /välj (5|8) kW om/i);
});

test("de sju genomgångna guiderna har nytt år och nytt datum, men samma adress", async () => {
  for (const slug of GENOMGANGNA) {
    const p = await getLocalPost(slug);
    assert.ok(p, slug);
    assert.equal(p.updated, DATUM, slug);
    assert.doesNotMatch(`${p.title} ${p.seoTitle ?? ""} ${p.excerpt}`, /2026/, slug);
  }
});

test("de fyra guiderna till varor vi inte säljer tappar året, och får inget nytt datum", async () => {
  for (const slug of UTAN_AR) {
    const p = await getLocalPost(slug);
    assert.ok(p, slug);
    assert.doesNotMatch(`${p.title} ${p.seoTitle ?? ""}`, /202\d/, slug);
    assert.doesNotMatch(kropp(slug).match(/^# (.*)$/m)?.[1] ?? "", /202\d/, slug);
    assert.equal(p.updated, undefined, `${slug}: inget påstått datum`);
  }
});

// Slut i lager eller sammanslagna när guiderna gicks igenom 2026-12-22. En guide
// som skickar kunden till en slutsåld vara säljer ingenting.
const SLUT = [
  "baddfatolj-186-cm-armstod-gra", "hopfallbar-golvfatolj-kudde-baddbar-soffa-madrass", "baddfatolj-190-cm-beige",
  "golvflakt-med-vattendimma", "dieselvarmare-husbil-8kw-allt-i-ett", "parkeringsvarmare-diesel-8kw-bluetooth",
  "dieselvarmare-5-8-kw-orange-fargdisplay-rostmeddelande", "elektrisk-svangbil-barn-wigglebil-tva-motorer-rgb-ljus",
  "elkamin-ultratunn-kristaller-lagfarger-vagg", "elkamin-mantel-panoramafonster-lagor", "tv-bank-elkamin-kristallbadd",
  "elkamin-mantel-vedhylla-tresidigt-fonster", "elkamin-mantel-fack-ved-varmgula-lagor", "elkamin-mantel-svart-sockel-lagor",
  "elkamin-vagg-89-cm-valvd-glasfront", "klostrad-114-cm-med-koja", "kattorn-140-cm-stege-hangmatta",
  "klostrad-100-cm-fyra-plattformar-sisal", "klostrad-72-cm-klosbage-plattformar", "klostrad-90-cm-cremevit",
  "klostrad-83-cm-tva-grottor-klosbrada", "klostrad-vaggmonterat-137-cm", "klostunna-vattenhyacint-tre-plan-boho",
  "katthus-tv-design-med-kudde", "kattkorg-vattenhyacint-tvattbar-kudde", "katthala-50-cm-flatat-rep",
  "kattstuga-utomhus-77-cm", "katthus-tva-katter-85-cm", "klostrad-220-240-cm-gront-och-rosa",
  "leksakskok-i-tra-naturfargat-gardiner-griffeltavla", "leksakskok-rosa-33-delar-ljus-ljud",
  "leksaksdiskmaskin-tra-diskho-32-tillbehor", "hopfallbar-massagebank-tra-186cm", "bordslampa-fargat-glas",
  "takvarmare-terrass-2000w-led", "uppresningsfatolj-gra-frotte-60-grader",
  "uppresningsfatolj-graddvit-konstlader-massage-landvarme", "uppresningsfatolj-morkgra-chenille-massage-varme",
  "reclinerfatolj-ljusgra-massage-28-cm-ryggdyna",
];

test("☠️ ingen av de fjorton guiderna länkar till en slutsåld eller sammanslagen vara", () => {
  for (const slug of [...Object.keys(OMSKRIVNA), ...GENOMGANGNA, ...UTAN_AR]) {
    const lankar = [...md(slug).matchAll(/\]\(\/produkt\/([a-z0-9-]+)/g)].map((m) => m[1]);
    assert.deepEqual(lankar.filter((l) => SLUT.includes(l)), [], slug);
  }
});

test("bara köpguider som är genomgångna har ett årtal i titeln, och aldrig ett gammalt", () => {
  for (const f of readdirSync(fil("content/blog")).filter((n) => /kopguide/.test(n) && n.endsWith(".md"))) {
    const huvud = readFileSync(fil(`content/blog/${f}`), "utf8").split(/\n---\n/)[0];
    const titel = huvud.match(/^title: (.*)$/m)?.[1] ?? "";
    // Säsongens guider hör till sitt år och görs om inför nästa säsong.
    if (/halloween|jul/.test(f)) continue;
    assert.doesNotMatch(titel, /2026/, f);
  }
});
