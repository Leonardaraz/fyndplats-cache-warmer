import { test } from "node:test";
import assert from "node:assert/strict";
import { byggKatalog, type Kategorirad, type Prisrad, type Vararad } from "./katalog.ts";
import { flode, llmsTxt, robotsTxt, sidkort } from "./synlighed.ts";

const vara = (id: string, over: Partial<Vararad> = {}): Vararad => ({
  _id: id, namn: `Bord & stol ${id}`, adress: `bord-${id}`, svenskAdress: `bord-se-${id}`, aktiv: true, kategori: "borde", ordning: 1, titel: "T", beskrivning: "Et bord <godt>.",
  text: { intro: "", punkter: [], mal: [], fragor: [], sakerhet: [] }, val: [{ namn: "Farve", varden: [{ namn: "Sort" }, { namn: "Hvid" }] }],
  varianter: [{ id: `${id}-1`, val: ["Sort"], bild: 1 }, { id: `${id}-2`, val: ["Hvid"] }], bilder: [{ id: "a.jpg", b: 1, h: 1 }, { id: "b.jpg", b: 1, h: 1 }], paket: { kg: 12, cm: 90 }, ...over,
});
const pris: Prisrad = { saljbar: true, skal: [], varianter: [{ variant: "1-1", pris: 199, lager: 2 }, { variant: "1-2", pris: 249, lager: 0 }] };
const kat = (_id: string, over: Partial<Kategorirad> = {}): Kategorirad => ({ _id, namn: _id, avdelning: "moebler", ordning: 1, titel: "", beskrivning: "Beskrivelse", varor: ["1", "2"], ...over });
const k = byggKatalog([vara("1"), vara("2")], new Map([["1", pris]]), [kat("moebler", { avdelning: null, varor: [], namn: "Møbler" }), kat("borde", { namn: "Borde" })]);

test("☠️ stängd: robots stänger allt, och kartan och flödena är tomma", () => {
  assert.match(robotsTxt("stangd"), /Disallow: \/\n/);
  assert.equal(robotsTxt("stangd").includes("Sitemap"), false);
  assert.equal(sidkort(k, "stangd").includes("<url>"), false);
  for (const lage of ["stangd", "visning"] as const) {
    assert.equal(flode(k, lage, "google"), null, lage);
  }
});

test("öppen och visning: kartan har varorna med pris, inga tunna kategorier och aldrig kassan", () => {
  const x = sidkort(k, "visning");
  assert.ok(x.includes("<loc>https://www.fyndplats.dk/produkt/bord-1</loc>"));
  assert.equal(x.includes("bord-2"), false, "utan pris");
  assert.equal(x.includes("/kategori/borde"), false, "färre än fem köpbara varor");
  assert.equal(/kasse|kurv|ordre|soeg/.test(x), false);
  assert.ok(robotsTxt("oppen").includes("Sitemap: https://www.fyndplats.dk/sitemap.xml"));
});

test("☠️ robots.txt: flødet til Google, listerne og sider med noindex kan læses", () => {
  const lukket = robotsTxt("oppen").split("\n").filter((l) => l.startsWith("Disallow: ")).map((l) => l.slice(10));
  const maa = (sti: string) => !lukket.some((l) => sti.startsWith(l));
  // Merchant Center henter ikke flødet, når robots.txt lukker adressen. En side med noindex
  // skal kunne læses, ellers ser robotten aldrig, at den ikke må vises.
  for (const sti of ["/", "/produkt/bord-1", "/feed/google.xml", "/api/liste/borde", "/api/menu", "/soeg?q=bord", "/kurv", "/kasse", "/ordre", "/favoritter", "/konto"]) assert.equal(maa(sti), true, sti);
  for (const sti of ["/api/konto/pris?v=1", "/api/kasse/status"]) assert.equal(maa(sti), false, sti);
});

test("kartan har guiderne, men kun når butikken må ses", () => {
  const guider = [{ slug: "drivhus-guide", dato: "2027-01-10" }];
  const x = sidkort(k, "visning", guider);
  assert.match(x, /<loc>https:\/\/[^<]+\/blog<\/loc>/);
  assert.match(x, /\/blog\/drivhus-guide<\/loc><lastmod>2027-01-10<\/lastmod>/);
  assert.equal(sidkort(k, "visning").includes("/blog"), false);
  assert.equal(sidkort(k, "stangd", guider).includes("/blog"), false);
});

test("kartan har dagens fund, når siden vises for Google", () => {
  assert.match(sidkort(k, "oppen", [], 5), /<loc>https:\/\/[^<]+\/dagens-fund<\/loc>/);
  assert.equal(sidkort(k, "oppen", [], 4).includes("/dagens-fund"), false, "for tynd");
  assert.equal(sidkort(k, "oppen").includes("/dagens-fund"), false, "siden findes ikke endnu");
  assert.equal(sidkort(k, "stangd", [], 5).includes("/dagens-fund"), false);
});

test("Google-flödet: en rad per variant i danska kronor, med fri frakt och skyddade tecken", () => {
  const x = flode(k, "oppen", "google")!;
  assert.equal((x.match(/<item>/g) ?? []).length, 2);
  assert.ok(x.includes("<g:price>199.00 DKK</g:price>") && x.includes("<g:price>249.00 DKK</g:price>"));
  assert.ok(x.includes("<g:availability>out_of_stock</g:availability>"));
  assert.ok(x.includes("<g:link>https://www.fyndplats.dk/produkt/bord-1?variant=1-1</g:link>"));
  assert.ok(x.includes("<g:title>Bord &amp; stol 1, Sort</g:title>"));
  assert.ok(x.includes("&lt;godt&gt;"));
  assert.ok(x.includes("<g:color>Sort</g:color>"));
  assert.ok(/<g:country>DK<\/g:country>\s*<g:price>0.00 DKK/.test(x));
  assert.ok(x.includes("<g:image_link>https://static.wixstatic.com/media/b.jpg"), "variantens egen bild");
});

test("en nedsat vare har førprisen som pris og den nye som tilbudspris, og kun hos Google", () => {
  const nedsat = { ...k, priser: new Map([...k.priser].map(([id, p]) => [id, { ...p, varianter: p.varianter.map((v, i) => (i === 0 ? { ...v, foer: 259 } : v)) }] as const)) };
  const x = flode(nedsat, "oppen", "google")!;
  assert.ok(x.includes("<g:price>259.00 DKK</g:price>\n  <g:sale_price>199.00 DKK</g:sale_price>"));
  assert.equal((x.match(/<g:sale_price>/g) ?? []).length, 1);
  assert.equal(flode(nedsat, "oppen", "pricerunner")!.includes("sale_price"), false, "de andre viser prisen, kunden betaler");
  assert.ok(flode(nedsat, "oppen", "pricerunner")!.includes("<g:price>199.00 DKK</g:price>"));
});

test("jämförelsesajterna får bara varor i lager", () => {
  assert.equal((flode(k, "oppen", "pricerunner")!.match(/<item>/g) ?? []).length, 1);
});

test("llms.txt berättar vad butiken är, på danska", () => {
  const t = llmsTxt(k, { lage: "oppen", leveranstid: "3–6 hverdage", returdage: 30, oppnar: "", aabnet: null, startsida: [] });
  assert.match(t, /^# Fyndplats\n/);
  assert.ok(t.includes("[Borde](https://www.fyndplats.dk/kategori/borde)"));
  assert.equal(/[äö]/.test(t), false);
});

test("☠️ en vare, der mangler, mens flødet bygges, vælter ikke hele flødet, men et halvt flød sendes aldrig", () => {
  const [id, v] = [...k.varor][0];
  const kort = k.kort.get(id)!;
  const mange = (antal: number, mangler: number) => ({
    ...k,
    kort: new Map(Array.from({ length: antal }, (_, i) => [`v${i}`, { ...kort, id: `v${i}` }] as const)),
    varor: new Map(Array.from({ length: antal - mangler }, (_, i) => [`v${i}`, { ...v, _id: `v${i}` }] as const)),
    priser: new Map(Array.from({ length: antal }, (_, i) => [`v${i}`, k.priser.get(id)!] as const)),
  });
  const raekker = (x: string) => new Set([...x.matchAll(/<g:item_group_id>([^<]+)</g)].map((m) => m[1])).size || (x.match(/<item>/g) ?? []).length;
  const hel = raekker(flode(mange(400, 0), "oppen", "google")!);
  assert.ok(raekker(flode(mange(400, 2), "oppen", "google")!) < hel, "to færre");
  assert.throws(() => flode(mange(400, 300), "oppen", "google"), /mangler 300 af 400/, "Google beholder hellere det forrige flød");
});

test("en variant uden værdi for et valg får hverken et tomt led i titlen eller et tomt felt", () => {
  const [id, v] = [...k.varor][0];
  const tom = { ...k, varor: new Map(k.varor).set(id, { ...v, val: [{ namn: "Farve", varden: [{ namn: "Sort" }] }, { namn: "Størrelse", varden: [{ namn: "80 cm" }] }], varianter: v.varianter.map((x) => ({ ...x, val: [""] })) }) };
  const x = flode(tom, "oppen", "google")!;
  assert.ok(x.includes(`<g:title>${v.namn.replace("&", "&amp;")}</g:title>`));
  assert.doesNotMatch(x, /<g:(?:color|size)><\/g|undefined/);
});

test("☠️ robots.txt fejler aldrig: uden svar fra Wix gælder den åbne, og lukkede sider siger selv noindex", () => {
  assert.equal(robotsTxt(null), robotsTxt("oppen"));
});

// ── Det, der skiller varianterne, og filmen ───────────────────────────
const post = (x: string, id: string) => x.split("<item>").find((p) => p.includes(`<g:id>${id}</g:id>`)) ?? "";
const felt = (x: string, navn: string) => [...x.matchAll(new RegExp(`<g:${navn}>([^<]*)</g:${navn}>`, "g"))].map((m) => m[1]);
const med = (over: Partial<Vararad>) => byggKatalog([vara("1", over)], new Map([["1", pris]]), [kat("borde", { avdelning: null, namn: "Borde" })]);
const valg = (...akser: [string, ...string[]][]) => akser.map(([namn, ...v]) => ({ namn, varden: v.map((n) => ({ namn: n })) }));

test("☠️ Google får at vide, hvad der skiller varianterne, også når valget ikke hedder farve eller størrelse", () => {
  const antal = flode(med({ val: valg(["Antal", "21 dele", "36 dele"]), varianter: [{ id: "1-1", val: ["21 dele"] }, { id: "1-2", val: ["36 dele"] }] }), "oppen", "google")!;
  assert.deepEqual(felt(post(antal, "1-1"), "size"), ["21 dele"]);
  assert.deepEqual(felt(post(antal, "1-2"), "size"), ["36 dele"]);
  const moenster = flode(med({ val: valg(["Mønster", "Ensfarvet", "Blomster"]), varianter: [{ id: "1-1", val: ["Ensfarvet"] }, { id: "1-2", val: ["Blomster"] }] }), "oppen", "google")!;
  assert.deepEqual([felt(post(moenster, "1-1"), "pattern"), felt(post(moenster, "1-1"), "size")], [["Ensfarvet"], []]);
  const begge = flode(med({ val: valg(["Farve", "Sort", "Hvid"], ["Antal", "4 stk.", "8 stk."]), varianter: [{ id: "1-1", val: ["Sort", "4 stk."] }, { id: "1-2", val: ["Hvid", "8 stk."] }] }), "oppen", "google")!;
  assert.deepEqual([felt(post(begge, "1-2"), "color"), felt(post(begge, "1-2"), "size")], [["Hvid"], ["8 stk."]]);
});

test("☠️ to varianter i samme gruppe har aldrig ens felter", () => {
  const x = flode(med({ val: valg(["Størrelse", "4×4 cm"], ["Antal", "4 stk.", "8 stk."]), varianter: [{ id: "1-1", val: ["4×4 cm", "4 stk."] }, { id: "1-2", val: ["4×4 cm", "8 stk."] }] }), "oppen", "google")!;
  assert.deepEqual(felt(post(x, "1-1"), "size"), ["4×4 cm / 4 stk."]);
  assert.deepEqual(felt(post(x, "1-2"), "size"), ["4×4 cm / 8 stk."]);
});

test("gruppen har en fælles titel og valgene med deres eget navn, men kun hos Google og kun med flere varianter", () => {
  const x = flode(k, "oppen", "google")!;
  assert.deepEqual(felt(post(x, "1-1"), "item_group_title"), ["Bord &amp; stol 1"]);
  assert.match(post(x, "1-1"), /<g:variant_option>\s*<g:name>Farve<\/g:name>\s*<g:value>Sort<\/g:value>\s*<\/g:variant_option>/);
  const en = flode(med({ val: valg(["Farve", "Sort"]), varianter: [{ id: "1-1", val: ["Sort"] }] }), "oppen", "google")!;
  assert.deepEqual([felt(en, "item_group_title"), felt(en, "item_group_id"), /variant_option/.test(en)], [[], [], false]);
  assert.deepEqual(felt(en, "color"), ["Sort"], "farven står der stadig");
  assert.equal(/variant_option|item_group_title|video_link/.test(flode(k, "oppen", "pricerunner")!), false);
});

test("filmen følger med til Google i den største udgave, Google tager, og kun når varen har én farve", () => {
  const fil = (p: number, b: number, h: number) => ({ url: `https://video.wixstatic.com/video/x_film/${p}p/mp4/file.mp4`, b, h });
  const film = { id: "x_film", b: 1920, h: 1080, sek: 18, filer: [fil(480, 854, 480), fil(720, 1280, 720), fil(1080, 1920, 1080)] };
  const en = { val: valg(["Farve", "Sort"]), varianter: [{ id: "1-1", val: ["Sort"] }] };
  assert.deepEqual(felt(flode(med({ ...en, film }), "oppen", "google")!, "video_link"), [fil(1080, 1, 1).url]);
  assert.deepEqual(felt(flode(med({ film }), "oppen", "google")!, "video_link"), [], "filmen viser kun den ene farve");
  assert.deepEqual(felt(flode(med({ ...en, film: { ...film, filer: [fil(480, 854, 480)] } }), "oppen", "google")!, "video_link"), [], "for lille til Google");
  for (const sek of [5, 241]) assert.deepEqual(felt(flode(med({ ...en, film: { ...film, sek } }), "oppen", "google")!, "video_link"), [], `${sek} sekunder`);
  assert.deepEqual(felt(flode(med({ ...en, film }), "oppen", "gowish")!, "video_link"), []);
});
