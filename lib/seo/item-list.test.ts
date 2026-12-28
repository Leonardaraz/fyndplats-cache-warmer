// Run: node --test --experimental-strip-types 'lib/**/*.test.ts'
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BILDRAD_PA_PROV, bildradItemList, listsidansItemList } from "./item-list.ts";
import { CATEGORY_SEO } from "../category-seo.ts";

const SITE = "https://www.fyndplats.se";
const produkter = [
  { name: "Testsoffa", slug: "testsoffa" },
  { name: "Testbord", slug: "testbord" },
];

test("varje rad är en länk med plats och namn", () => {
  const lista = listsidansItemList(SITE, "Möbler under 1000 kr", `${SITE}/under-1000-kr/mobler`, produkter) as {
    numberOfItems: number;
    itemListElement: Record<string, unknown>[];
  };
  assert.equal(lista.numberOfItems, 2);
  assert.deepEqual(lista.itemListElement[1], {
    "@type": "ListItem",
    position: 2,
    url: `${SITE}/produkt/testbord`,
    name: "Testbord",
  });
});

// Ett Product-objekt på en listsida blir ett eget objekt i Search Console, utan
// beskrivning, frakt, returvillkor och märke. Varudatan hör till produktsidan.
test("listan bär ingen varudata", () => {
  const json = JSON.stringify(listsidansItemList(SITE, "Lista", `${SITE}/lista`, produkter));
  for (const falt of ['"Product"', '"Offer"', '"offers"', '"price"', '"availability"']) {
    assert.ok(!json.includes(falt), `${falt} ska inte finnas i listsidans ItemList`);
  }
});

// ── Googles bildrad på prov (runda S19, punkt 6 i SEO-rapporten 2026-12-27) ──
// Google kan visa en rad med bild, namn och pris under en sökträff i EES. Den
// kräver ett Product-objekt per rad, det listan ovan annars inte får ha. Därför
// bara på de 20 kategorisidor som låg närmast första sidan, aldrig på alla.
const vara = (n: number, extra: Record<string, unknown> = {}) => ({
  name: `Vara ${n}`,
  slug: `vara-${n}`,
  img: `https://static.wixstatic.com/media/bild-${n}.jpg`,
  currency: "SEK",
  priceNum: 100 * n,
  ...extra,
});

test("bildraden: varje rad är en vara med bild, namn, adress och pris", () => {
  const lista = bildradItemList(SITE, "Terrarier", `${SITE}/kategori/terrarier`, [vara(1), vara(2), vara(3)]) as {
    "@type": string;
    numberOfItems: number;
    itemListElement: Record<string, unknown>[];
  };
  assert.equal(lista["@type"], "ItemList");
  assert.equal(lista.numberOfItems, 3);
  assert.deepEqual(lista.itemListElement[1], {
    "@type": "ListItem",
    position: 2,
    item: {
      "@type": "Product",
      name: "Vara 2",
      url: `${SITE}/produkt/vara-2`,
      image: "https://static.wixstatic.com/media/bild-2.jpg",
      offers: { "@type": "Offer", price: 200, priceCurrency: "SEK" },
    },
  });
});

test("bildraden: en vara med flera priser får lägsta och högsta, samma som kortets \"från\"", () => {
  // Samma fält som katalogen ger listorna (mapProduct i lib/products.ts). Grundpriset
  // kan vara det lägsta, eller ett i mitten.
  const flera = (priceNum: number, extra = {}) => vara(1, { hasRange: true, priceFromNum: 299, priceToNum: 599, priceNum, ...extra });
  const pris = (p: ReturnType<typeof vara>) =>
    (bildradItemList(SITE, "Terrarier", SITE, [p, vara(2), vara(3)]) as { itemListElement: { item: { offers: object } }[] }).itemListElement[0].item.offers;
  const spann = { "@type": "AggregateOffer", lowPrice: 299, highPrice: 599, priceCurrency: "SEK" };
  assert.deepEqual(pris(flera(349)), spann);
  assert.deepEqual(pris(flera(299)), spann);
  // En katalog från före fältet: spannet sägs ändå, utan att hitta på det högsta priset.
  assert.deepEqual(pris(flera(299, { priceToNum: undefined })), { "@type": "AggregateOffer", lowPrice: 299, priceCurrency: "SEK" });
});

// Provet ovan matar in priserna själv. Första versionen läste ett fält som listorna
// aldrig har, och då gick bara lägsta priset ut till Google (granskat 2026-12-27).
test("katalogen ger listorna både lägsta och högsta priset", () => {
  const kod = readFileSync(new URL("../products.ts", import.meta.url), "utf8");
  const karta = kod.slice(kod.indexOf("function mapProduct("), kod.indexOf("function extractOptions("));
  assert.match(karta, /priceFromNum: hasRange && minV != null \? minV : undefined,/);
  assert.match(karta, /priceToNum: hasRange && maxV != null \? maxV : undefined,/);
});

test("bildraden: bara korten som syns från början, och platserna räknas utan hål", () => {
  const lista = bildradItemList(SITE, "Terrarier", SITE, [vara(1, { img: "" }), vara(2, { priceNum: 0 }), ...Array.from({ length: 40 }, (_, i) => vara(i + 3))]) as {
    numberOfItems: number;
    itemListElement: { position: number; item: { url: string } }[];
  };
  // De 24 första korten (PAGE_SIZE i components/shopbrowser.tsx), minus de två utan bild eller pris.
  assert.equal(lista.numberOfItems, 22);
  assert.deepEqual(lista.itemListElement.map((r) => r.position), Array.from({ length: 22 }, (_, i) => i + 1));
  assert.equal(lista.itemListElement[0].item.url, `${SITE}/produkt/vara-3`);
});

test("bildraden: färre än tre varor ger ingen bildrad, för Google kräver tre", () => {
  assert.equal(bildradItemList(SITE, "Terrarier", SITE, [vara(1), vara(2)]), null);
  assert.equal(bildradItemList(SITE, "Terrarier", SITE, [vara(1), vara(2), vara(3, { img: "" })]), null);
});

test("bildraden provas på tjugo riktiga kategorisidor, inte på alla", () => {
  assert.equal(BILDRAD_PA_PROV.size, 20);
  for (const slug of BILDRAD_PA_PROV) assert.ok(CATEGORY_SEO[slug], `${slug} finns inte i lib/category-seo.ts`);
});

test("bildraden lämnar inget betyg till Google", () => {
  const json = JSON.stringify(bildradItemList(SITE, "Terrarier", SITE, [vara(1, { rating: { stars: 5, count: 3 } }), vara(2), vara(3)]));
  assert.ok(!/rating|review/i.test(json));
});
