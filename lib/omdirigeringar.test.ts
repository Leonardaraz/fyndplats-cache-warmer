// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
//
// Omdirigeringarna i next.config.ts. Provet vaktar fyra saker:
//
// 1. INGA KEDJOR. En regel får inte peka på en adress som själv omdirigeras.
//    Kategoriflytten 2026-09-30 gjorde 41 av de äldre reglerna till kedjor
//    (gammal Wix-produkt → nedlagd kategori → ny kategori), och ingen märkte
//    det förrän Search Console-exporten 2026-10-08 följdes steg för steg.
//    Google följer kedjan men kostar två genomsökningar per adress.
// 2. INGA DUBBLETTER. Next tar första regeln som matchar, så en andra regel
//    för samma adress gör ingenting och ser ändå ut att göra något.
// 3. KODADE KÄLLOR. Next matchar source mot den URL-kodade sökvägen, så ett
//    "ö" rakt i en source matchar aldrig (se kommentaren i next.config.ts).
// 4. MÅLEN FINNS. Ett blogginlägg som pekas ut måste finnas, och de gamla
//    Wix-produkterna måste stå före wildcarden /product-page/:slug, annars
//    skickar den dem till en /produkt/-sida som svarar 404.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import nextConfig from "../next.config.ts";
import { CATEGORY_SEO } from "./category-seo.ts";

const regler = await nextConfig.redirects!();
const exakta = (r: { source: string }) => !r.source.includes(":");
const vag = (mal: string) => mal.split("?")[0];

test("ingen regel pekar på en adress som själv omdirigeras", () => {
  const kallor = new Set(regler.filter(exakta).map((r) => r.source));
  const kedjor = regler
    .filter((r) => !r.destination.includes(":") && kallor.has(vag(r.destination)))
    .map((r) => `${r.source} → ${r.destination}`);
  assert.deepEqual(kedjor, []);
});

test("varje adress har högst en regel", () => {
  const sedda = new Set<string>();
  const dubbletter = regler.filter((r) => (sedda.has(r.source) ? true : (sedda.add(r.source), false)));
  assert.deepEqual(dubbletter.map((r) => r.source), []);
});

test("källorna är URL-kodade", () => {
  const okodade = regler.filter((r) => !/^[\x21-\x7e]+$/.test(r.source)).map((r) => r.source);
  assert.deepEqual(okodade, []);
});

test("bloggreglerna pekar på inlägg som finns", () => {
  for (const r of regler.filter((r) => r.destination.startsWith("/blogg/"))) {
    const slug = vag(r.destination).slice("/blogg/".length);
    assert.ok(existsSync(`content/blog/${slug}.md`), `${r.source} pekar på ${r.destination}, som saknas`);
  }
});

test("de gamla Wix-produkterna står före wildcarden", () => {
  const wildcard = regler.findIndex((r) => r.source === "/product-page/:slug");
  assert.ok(wildcard > 0, "saknar /product-page/:slug");
  const efter = regler.slice(wildcard + 1).filter((r) => r.source.startsWith("/product-page/"));
  assert.deepEqual(efter.map((r) => r.source), []);
});

test("nya regler ur Search Console 2026-10-08", () => {
  const mal = new Map(regler.map((r) => [r.source, r.destination]));
  assert.equal(mal.get("/kategori/barn-och-familj"), "/kategori/barn-familj");
  assert.equal(mal.get("/kategori/hemtextil-badrum"), "/kategori/badrum-hemtextil");
  assert.equal(mal.get("/kategori/kok-matlagning"), "/kategori/kok-husgerad");
  assert.equal(mal.get("/mobiltillbehor"), mal.get("/mobiltillbeh%C3%B6r"));
  assert.equal(
    mal.get("/post/bladl%C3%B6s-nackfl%C3%A4kt-2026-k%C3%B6pguide-test-och-3-saker-att-kolla"),
    "/blogg/bladlos-nackflakt-kopguide-2026",
  );
  // Kategorin finns inte, och regeln gav en 308 rakt in i en 404.
  assert.equal(mal.has("/smycken"), false);
  // Varor vi inte säljer får en ärlig 404 (granskningen 2026-09-24).
  for (const s of ["hogtalare", "laddare", "iphoneskal", "armband", "halsband", "datorvaska", "mobil-surfplatta"]) {
    assert.equal(mal.has(`/kategori/${s}`), false, `/kategori/${s} ska svara 404`);
  }
});

// VEVOR-trädet 2026-10-31: Verktyg & Fordon heter Verktyg & Maskiner, och
// butiken räknar adressen ur namnet. Den gamla adressen ska flytta permanent,
// och ingenting annat i koden får leva kvar på den: en text, en Google-kategori
// eller en menyrubrik under den gamla nyckeln hade tyst slutat gälla.
const GAMLA_VERKTYG = "verktyg" + "-fordon";

test("Verktyg & Fordon flyttar permanent till Verktyg & Maskiner", () => {
  const r = regler.find((x) => x.source === `/kategori/${GAMLA_VERKTYG}`);
  assert.ok(r, "saknar 301 för den gamla avdelningsadressen");
  assert.equal(r.destination, "/kategori/verktyg-maskiner");
  assert.equal(r.permanent, true);
});

test("inget annat i koden heter som den gamla avdelningen", () => {
  const traffar: string[] = [];
  const ga = (dir: string) => {
    for (const namn of readdirSync(dir)) {
      if (namn === "node_modules" || namn.startsWith(".")) continue;
      const fil = join(dir, namn);
      if (statSync(fil).isDirectory()) { ga(fil); continue; }
      if (!/\.(ts|tsx|js|mjs|json|md)$/.test(namn)) continue;
      if (readFileSync(fil, "utf8").includes(GAMLA_VERKTYG)) traffar.push(fil);
    }
  };
  for (const dir of ["app", "components", "lib", "data", "content", "scripts"]) if (existsSync(dir)) ga(dir);
  assert.deepEqual(traffar, []);
  // next.config.ts får bara nämna den i 301:an.
  const cfg = readFileSync("next.config.ts", "utf8").split("\n").filter((rad) => rad.includes(GAMLA_VERKTYG));
  assert.deepEqual(cfg.map((rad) => rad.trim()), [
    `{ source: "/kategori/${GAMLA_VERKTYG}", destination: "/kategori/verktyg-maskiner", permanent: true },`,
  ]);
});

// SEO-rapporten 2026-12-27 (runda S19): 790 gamla adresser ur Search Console
// följdes steg för steg. 26 var döda, och 210 gick till hela sortimentet.
test("döda adresser som någon söker sig till går till en liknande vara eller sida", () => {
  const mal = new Map(regler.map((r) => [r.source, r.destination]));
  for (const [fran, till] of [
    ["/produkt/stor-fagelbur", "/produkt/fagelbur-med-lekplats-hjul"],
    ["/produkt/fagelbur-med-tillbehor", "/produkt/fagelbur-svart-stal-bricka-matlador-76-cm"],
    ["/produkt/bollkastare-for-hund", "/produkt/bollkastare-hund-tre-kastlangder-sex-bollar"],
    ["/product-page/baby-pacifier-chain-silicone-pacifier-storage-clip-food-grade-nipple-holder-sili", "/kategori/baby-smabarn"],
    ["/post/astronaut-stj%C3%A4rnprojektor-2026-s%C3%A5-f%C3%B6rvandlar-du-barnrummet-till-en-galax", "/blogg/stjarnprojektor-kopguide-2026"],
    ["/sekrestesspolicy", "/sekretesspolicy"],
    ["/blogg/hobby-for-vuxen", "/blogg/hobby-for-vuxna"],
  ]) assert.equal(mal.get(fran), till, fran);
  // Det vi inte säljer svarar ärligt att det inte finns.
  for (const s of ["/produkt/honat-hast-slow-feeder-pe-flatat", "/produkt/elektrisk-tandborste-sonisk-usb-5-lagen", "/kategori/klockor-solglasogon", "/kategori/smycken"]) {
    assert.equal(mal.has(s), false, `${s} ska svara 404`);
  }
});

test("en utfasad vara med egen kategori når den i ett steg, från båda sina gamla adresser", () => {
  const mal = new Map(regler.map((r) => [r.source, r.destination]));
  for (const [slug, till] of [
    ["handhallen-kladangare", "/kategori/hushallsapparater"],
    ["speedy-tail-2-0-olika-interaktiv", "/kategori/lek-tillbehor-for-husdjur"],
    ["duschmunstycke-hogtryck", "/kategori/badrumsrenovering"],
    ["tuggskyddad-hamsterbur-med-tillbehor-rymlig", "/kategori/hamsterburar-gnagarburar"],
    ["bladlos-nackflakt", "/blogg/bladlos-nackflakt-kopguide-2026"],
  ]) {
    assert.equal(mal.get(`/produkt/${slug}`), till, slug);
    assert.equal(mal.get(`/product-page/${slug}`), till, `${slug} från den gamla Wix-adressen`);
  }
  // Glas och myggdödare säljer vi inte, så de ligger kvar på hela sortimentet.
  assert.equal(mal.get("/produkt/4-pack-glas-ribbad-design"), "/alla-produkter");
  assert.equal(mal.get("/produkt/elektrisk-myggdodare-uv"), "/alla-produkter");
});

test("varje kategori som en regel pekar på finns", () => {
  const saknas = regler
    .map((r) => vag(r.destination))
    .filter((d) => d.startsWith("/kategori/") && !d.includes(":") && !CATEGORY_SEO[d.slice("/kategori/".length)]);
  assert.deepEqual([...new Set(saknas)], []);
});
