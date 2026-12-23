// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Vårens kategorier (runda S17, 2026-12-22): egna sidor för klaffbord,
// fotbollsmål, rutschkanor och dieselvärmare, som folk söker på men som bara
// fanns som varor inne i en större kategori. Runda S18 samma kväll lade till
// växthus och tunnelväxthus, som låg i Växthus & Odling bland lådor och spaljéer.
//
// En ny sökordskategori behöver en rad på åtta ställen. Den som glöms syns inte
// som ett fel: sidan får mallens titel, varan tappar sin Google-kategori i
// flödet, eller kategorin hamnar under "Mer" i menyn. Provet räknar upp ställena.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { CATEGORY_SEO } from "./category-seo.ts";
import { CATEGORY_CONTENT } from "./category-content.ts";
import { asciiSlug } from "./category-slug.ts";
import { grupperaUnderkategorier } from "./meny-grupper.ts";
import { MENY_BILD_VAL } from "./meny-bild-val.ts";
import { KONFIGURERADE } from "./spec-config.ts";
import { djupareKategori } from "./feed/djupare-kategori.ts";

type Ny = { namn: string; avdelning: string; rubrik: string; google: number; nod: string; ord: RegExp };

// Namnet är det som kategorin får i Wix. Adressen räknas ur namnet.
const NYA: Record<string, Ny> = {
  "klaffbord": {
    namn: "Klaffbord", avdelning: "Möbler", rubrik: "Matplats", ord: /klaffbord/i,
    google: 4355, nod: "Furniture > Tables > Kitchen & Dining Room Tables",
  },
  "fotbollsmal": {
    namn: "Fotbollsmål", avdelning: "Sport & Fritid", rubrik: "Spel & bollsport", ord: /fotbollsmål/i,
    google: 1113, nod: "Sporting Goods > Athletics > Soccer > Soccer Goals",
  },
  "rutschkanor": {
    namn: "Rutschkanor", avdelning: "Barn & Familj", rubrik: "Barnrum & utelek", ord: /rutschkana/i,
    google: 2867, nod: "Toys & Games > Outdoor Play Equipment > Slides",
  },
  "dieselvarmare": {
    namn: "Dieselvärmare", avdelning: "Bil & Garage", rubrik: "Släp & husbil", ord: /dieselvärmare/i,
    google: 2805, nod: "Vehicles & Parts > Vehicle Parts & Accessories > Motor Vehicle Parts > Motor Vehicle Climate Control",
  },
  "vaxthus": {
    namn: "Växthus", avdelning: "Trädgård & Utemöbler", rubrik: "Odling", ord: /(?<![a-zåäö])växthus(?![a-zåäö])/i,
    google: 693, nod: "Home & Garden > Lawn & Garden > Gardening > Greenhouses",
  },
  "tunnelvaxthus": {
    namn: "Tunnelväxthus", avdelning: "Trädgård & Utemöbler", rubrik: "Odling", ord: /tunnelväxthus/i,
    google: 693, nod: "Home & Garden > Lawn & Garden > Gardening > Greenhouses",
  },
};

const rutt = readFileSync("app/feed/google.xml/route.ts", "utf8");
const start = rutt.indexOf("const GOOGLE_CATEGORY_BY_SLUG");
const googleKarta = rutt.slice(start, rutt.indexOf("};", start));
const grupper = readFileSync("lib/category-groups.ts", "utf8");

test("adressen räknad ur Wix-namnet är den som butiken har texten under", () => {
  for (const [slug, k] of Object.entries(NYA)) assert.equal(asciiSlug(k.namn), slug);
});

test("egen titel och egen text, med sökordet i titeln", () => {
  for (const [slug, k] of Object.entries(NYA)) {
    assert.match(CATEGORY_SEO[slug]?.title ?? "", k.ord, `${slug}: titeln saknar sökordet`);
    assert.match(CATEGORY_CONTENT[slug]?.intro[0] ?? "", k.ord, `${slug}: första stycket saknar sökordet`);
  }
});

test("egen rad i Google-flödets karta, med taxonomins namn bredvid", () => {
  for (const [slug, k] of Object.entries(NYA)) {
    const rad = googleKarta.split("\n").find((r) => r.trim().startsWith(`${slug}:`) || r.trim().startsWith(`"${slug}":`));
    assert.ok(rad, `${slug} saknar rad i GOOGLE_CATEGORY_BY_SLUG`);
    assert.ok(rad.includes(`${k.google},`), `${slug}: fel ID i "${rad.trim()}"`);
    assert.ok(rad.includes(k.nod), `${slug}: raden saknar "${k.nod}"`);
  }
});

test("under rätt rubrik i menyn, inte under Mer", () => {
  for (const [slug, k] of Object.entries(NYA)) {
    const ut = grupperaUnderkategorier(asciiSlug(k.avdelning), [{ id: slug, slug }]);
    assert.deepEqual(ut.map((g) => g.rubrik), [k.rubrik], slug);
  }
});

test("länkad från avdelningens kort på /butik och startsidan", () => {
  for (const [slug, k] of Object.entries(NYA)) {
    const fran = grupper.indexOf(`main: "${k.avdelning}"`);
    const subs = grupper.slice(fran, grupper.indexOf("heroPicks", fran));
    assert.ok(fran > 0 && subs.includes(`"${k.namn}"`), `${slug} står inte under ${k.avdelning} i MAIN_GROUPS`);
  }
});

test("egna filter och en handvald bild i menyn", () => {
  for (const slug of Object.keys(NYA)) {
    assert.ok(KONFIGURERADE.includes(slug), `${slug} saknar egen rad i lib/spec-config.ts`);
    assert.ok(MENY_BILD_VAL[slug], `${slug} saknar bild i lib/meny-bild-val.ts`);
  }
});

// Menyn ger alla kategorier samma länk. Bloggen är det som får klick från Google
// (44 inlägg gav fler klick än 183 kategorier 22/11 till 19/12), så därifrån ska
// det gå att klicka sig till en ny sida.
test("minst två blogginlägg länkar till varje ny sida", () => {
  const inlagg = readdirSync("content/blog").filter((f) => f.endsWith(".md"))
    .map((f) => readFileSync(`content/blog/${f}`, "utf8"));
  for (const slug of Object.keys(NYA)) {
    const antal = inlagg.filter((t) => t.includes(`](/kategori/${slug})`)).length;
    assert.ok(antal >= 2, `${slug}: ${antal} inlägg länkar dit`);
  }
});

// Flödet tar varans FÖRSTA underkategori. Blir den nya sidan först får varan
// aldrig en grundare eller felaktig nod än den hade: ett matset är fortfarande
// ett set, skumklossar är skumklossar och en vattenrutschkana hör till vattenleken.
test("varorna behåller sin Google-kategori när den nya sidan blir deras första", () => {
  const fall: [string, string, number | undefined][] = [
    ["klaffbord", "Matgrupp 3 delar — klaffbord 70/110 cm och två stolar", 6347],
    ["klaffbord", "Klaffbord i bambu 149,5 cm – två klaffar och två hyllplan, bär 150 kg", undefined],
    ["klaffbord", "Ovalt klaffbord 163 cm – två klaffar, vitt med ekfärgad skiva", undefined],
    ["fotbollsmal", "Fotbollsmål 240 × 160 cm med vadderad ram och nät", undefined],
    ["rutschkanor", "Barnrutschkana 3-i-1, 133 cm med tvåstegs stege och basketkorg", undefined],
    ["rutschkanor", "Rutschbana 5-i-1 för barn med kikare och basketkorg - Grön och gul", undefined],
    ["rutschkanor", "Lekstuga med rutschkana för småbarn från 1 år, med basketkorg och kryptunnel", undefined],
    ["rutschkanor", "Klätterkupol med rutschkana 2,4 m – galvaniserat stål för 2–3 barn", undefined],
    ["rutschkanor", "Mjukt klätterset med trappa, rutschkana och pall för barn 1–3 år - Vit och grå", 3172],
    ["rutschkanor", "Vattenrutschkana för barn, 165 cm med sprinkler och glidmatta – orange", 6464],
    ["rutschkanor", "Klätterställning 3-i-1 i trä – hopfällbar med rutschkana och klättervägg", 6271],
    ["rutschkanor", "Klätterställning för barn 4-i-1 – klätterbåge, ramp, rutschkana och vippa", 6271],
    ["vaxthus", "Tomatväxthus med upphöjd odlingsbädd – foliehus i stål, 141 × 141 × 190 cm", undefined],
    ["tunnelvaxthus", "Låg odlingstunnel med nätfönster – 45 cm hög, i två längder - Grön / 200 cm", undefined],
  ];
  for (const [slug, namn, id] of fall) assert.equal(djupareKategori(slug, namn), id, `${slug}: ${namn}`);
});

// Den gamla sidan behåller varorna men ska inte tävla om samma sökord. Från mars
// till 19 december 2026 visades den omkring 250 gånger, på plats 25 till 80.
test("Växthus & Odling handlar om det som inte har en egen sida", () => {
  const seo = CATEGORY_SEO["vaxthus-odling"];
  assert.doesNotMatch(seo.title, /tunnelväxthus|miniväxthus|väggväxthus|(?<![a-zåäö])växthus(?![a-zåäö])/i);
  assert.match(seo.title, /växthusplast/i);
  assert.match(seo.title, /drivbänk/i);
  // Texten visar vidare till båda sidorna med deras namn.
  const intro = CATEGORY_CONTENT["vaxthus-odling"].intro.join(" ");
  assert.match(intro, /Under Växthus ligger/);
  assert.match(intro, /under Tunnelväxthus ligger/);
});
