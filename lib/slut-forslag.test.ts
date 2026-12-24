// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// En slutsåld vara visar upp till tre varor av samma sort som går att köpa,
// direkt under beskedet (2026-12-24). Förut stod där bara en länk ner till
// "Liknande produkter", under hela beskrivningen.
import "./prov-tsx.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { I_RUTAN, I_SEKTIONEN, nedanfor } from "./slut-forslag.ts";
import { pickRelated, SAMMA_TYP } from "./related-pick.ts";
import type { Product } from "./products.ts";

const las = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const vy = las("components/productview.tsx");
const sida = las("app/produkt/[slug]/page.tsx");
const css = las("app/globals.css");

const vara = (slug: string, name = slug, over: Partial<Product> = {}): Product =>
  ({ id: slug, slug, name, priceNum: 500, inStock: true, collectionIds: ["leksaker"], ...over }) as unknown as Product;
const varor = (...slugs: string[]) => slugs.map((s) => vara(s));
const slugs = (p: { slug: string }[]) => p.map((x) => x.slug);

// Lasertag är butikens mest besökta slutsålda varor. Ingen lasertag finns i
// lager, och samma kategori har varor för småbarn (mätt 2026-12-24).
const lasertag = vara("lasertag", "Lasertag 4 spelare med USB-laddning – pistoler och västar", { inStock: false });
const smabarn = [
  vara("klatter", "Klätterställning för barn 4-i-1 – klätterbåge, ramp, rutschkana och vippa"),
  vara("lekset", "Lekset med rutschkana, gunga och bil – 7-i-1 för barn 1–4 år"),
  vara("skum", "Klätterblock i skum, 5 delar för småbarn"),
];
const kattorn = vara("kattorn-140", "Kattorn 140 cm med två hålor, hängmatta och stege – beige", { inStock: false });
const fler = [
  vara("kattorn-192", "Kattorn 192 cm med två hålor, två hängmattor och ramp – ljusgrå"),
  vara("kattorn-148", "Kattorn 148 cm med håla och rund bädd överst – beige"),
  vara("kattorn-slut", "Kattorn 120 cm med håla", { inStock: false }),
];
const katalog = [lasertag, ...smabarn, kattorn, ...fler];

test("i rutan står bara varor av samma sort, och bara de som går att köpa", () => {
  assert.deepEqual(slugs(pickRelated(kattorn, katalog, I_RUTAN, SAMMA_TYP)).sort(), ["kattorn-148", "kattorn-192"]);
});

test("finns ingen av samma sort blir rutan tom, hellre än fylld med något annat", () => {
  assert.deepEqual(pickRelated(lasertag, katalog, I_RUTAN, SAMMA_TYP), []);
  // Sektionen längre ner är som förut: den tar det som finns i kategorin.
  assert.equal(pickRelated(lasertag, katalog, I_SEKTIONEN).length, 4);
});

test("en vara i lager får samma fyra förslag som förut", () => {
  assert.equal(I_SEKTIONEN, 4);
  assert.deepEqual(slugs(nedanfor(varor("a", "b", "c", "d"), [])), ["a", "b", "c", "d"]);
});

test("sektionen upprepar inte det som står i rutan", () => {
  assert.equal(I_RUTAN, 3);
  const sju = varor("a", "b", "c", "d", "e", "f", "g");
  assert.deepEqual(slugs(nedanfor(sju, varor("a", "c", "x"))), ["b", "d", "e", "f"]);
});

test("sektionen upprepar hellre än försvinner: den visas först vid två varor", () => {
  assert.deepEqual(slugs(nedanfor(varor("a", "b", "c", "d"), varor("a", "b", "c"))), ["a", "b", "c", "d"]);
  assert.deepEqual(slugs(nedanfor(varor("a", "b", "c", "d"), varor("a", "b"))), ["c", "d"]);
});

test("ett större antal byter inte de fyra bästa", () => {
  // Urvalet väljer en i taget. Sidan ber om fler när rutan tar några av dem.
  const lampor = Array.from({ length: 30 }, (_, i) => vara(`lampa-${i}`, `Lampa ${i}`, { popularity: i } as Partial<Product>));
  const fyra = slugs(pickRelated(lampor[1], lampor, 4));
  assert.deepEqual(slugs(pickRelated(lampor[1], lampor, 7)).slice(0, 4), fyra);
});

test("sidan frågar bara efter varor av samma sort, och bara när varan är slut", () => {
  assert.match(sida, /p\.inStock \? \[\] : pickRelated\(p, all, I_RUTAN, SAMMA_TYP\)/);
  assert.match(sida, /nedanfor\(pickRelated\(p, all, I_SEKTIONEN \+ iRutan\.length\), iRutan\)/);
  // Raden bär bara det den visar, med samma pristext som produktkortet.
  assert.match(sida, /slutForslag=\{iRutan\.map\(\(v\) => \(\{ slug: v\.slug, namn: v\.name, bild: v\.img, pris: listPris\(v\) \}\)\)\}/);
});

test("raderna är riktiga länkar med namn och pris", () => {
  const start = vy.indexOf("{!inStock && slutForslag.length > 0 && (");
  assert.ok(start > -1, "förslagen saknas");
  const ruta = vy.slice(start, vy.indexOf("pdp-price pdp-price-rea", start));
  assert.match(ruta, /href=\{`\/produkt\/\$\{f\.slug\}`\}/);
  assert.match(ruta, /\{f\.namn\}/);
  assert.match(ruta, /\{f\.pris\}/);
  assert.match(ruta, /slutForslag\.length === 1 \? "En liknande vara i lager" : "Liknande varor i lager"/);
});

test("ett tryck på ett förslag räknas i Analytics, med Googles egna fält", async () => {
  const { trackSlutForslag } = await import("./analytics.ts");
  const skickat: [string, Record<string, unknown>][] = [];
  (globalThis as Record<string, unknown>).window = {
    location: { href: "https://www.fyndplats.se/produkt/kattorn-140" },
    gtag: (_: string, namn: string, p: Record<string, unknown>) => skickat.push([namn, p]),
  };
  trackSlutForslag("kattorn-192");
  assert.deepEqual(skickat, [["select_content", { page_location: "https://www.fyndplats.se/produkt/kattorn-140", content_type: "slutsald_forslag", content_id: "kattorn-192" }]]);
  assert.match(vy, /vidKlick=\{\(\) => trackSlutForslag\(f\.slug\)\}/);
  assert.match(las("components/prefetch-link.tsx"), /varmHjaltebild\(hjaltebild, e\.currentTarget\);\s*vidKlick\?\.\(\);/);
});

test("beskedet läses upp som status, men inte listan med länkar", () => {
  const start = vy.indexOf('<div className="oos-banner" role="status">');
  assert.ok(start > -1, "beskedet saknar role=status");
  assert.doesNotMatch(vy.slice(start, vy.indexOf("</div>", start)), /oos-forslag/);
});

test("raderna går att trycka på med ett finger", () => {
  const regel = css.match(/\.oos-forslag-rad\{([^}]*)\}/)?.[1] ?? "";
  const hojd = Number(/min-height:(\d+)px/.exec(regel)?.[1] ?? 0);
  assert.ok(hojd >= 44, `radens höjd är ${hojd} px`);
});

test("radernas bildkomponent skymmer inte webbläsarens Image", () => {
  // Köpknappen förladdar korgens bild med new Image(). Heter importen Image kraschar det.
  assert.match(vy, /new Image\(\)/);
  assert.doesNotMatch(vy, /import Image from "next\/image"/);
});
