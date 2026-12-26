import { test } from "node:test";
import assert from "node:assert/strict";
import { broedkrummer, robots, sideMeta, vareSchema } from "./seo.ts";
import type { Prisrad, Vararad } from "./katalog.ts";

const vara: Vararad = {
  _id: "p", namn: "Sengebord med skuffe", adress: "sengebord", svenskAdress: "x", aktiv: true, kategori: "sengeborde", ordning: 1, titel: "Sengebord", beskrivning: "Et bord.",
  text: { intro: "", punkter: [], mal: [], fragor: [], sakerhet: [] }, val: [{ namn: "Farve", varden: [{ namn: "Sort" }, { namn: "Hvid" }] }],
  varianter: [{ id: "a", val: ["Sort"] }, { id: "b", val: ["Hvid"] }], bilder: [{ id: "f.jpg", b: 1, h: 1 }],
};
const pris: Prisrad = { saljbar: true, skal: [], varianter: [{ variant: "a", pris: 199, lager: 2 }, { variant: "b", pris: 249, lager: 0 }] };

test("☠️ stängd: ingen sida får indexeras, och en tunn sida aldrig", () => {
  assert.deepEqual(robots("stangd"), { index: false, follow: false });
  assert.deepEqual(robots("visning"), { index: true, follow: true, "max-image-preview": "large" });
  assert.deepEqual(robots("oppen", false), { index: false, follow: true });
  assert.deepEqual(robots("stangd", true), { index: false, follow: false });
});

test("☠️ canonical pekar alltid på den danska adressen", () => {
  const m = sideMeta({ sti: "/kategori/borde", titel: "Borde", beskrivelse: "B", lage: "oppen" });
  assert.equal(m.alternates!.canonical, "https://www.fyndplats.dk/kategori/borde");
  assert.equal((m.openGraph as { url: string }).url, "https://www.fyndplats.dk/kategori/borde");
});

test("varan: pris per variant i danska kronor när butiken säljer", () => {
  const s = vareSchema(vara, pris, { lage: "oppen", returdage: 30 }) as Record<string, unknown>;
  assert.equal(s["@type"], "ProductGroup");
  const v = s.hasVariant as { offers: Record<string, unknown>; name: string }[];
  assert.deepEqual(v.map((x) => [x.name, x.offers.price, x.offers.priceCurrency, x.offers.availability]), [
    ["Sengebord med skuffe, Sort", "199.00", "DKK", "https://schema.org/InStock"],
    ["Sengebord med skuffe, Hvid", "249.00", "DKK", "https://schema.org/OutOfStock"],
  ]);
});

test("☠️ visning: inget erbjudande i den strukturerade datan", () => {
  for (const lage of ["visning", "stangd"] as const) assert.equal(JSON.stringify(vareSchema(vara, pris, { lage, returdage: 30 })).includes("Offer"), false, lage);
});

test("en vara utan pris har inget erbjudande, och en utan val är en vanlig vara", () => {
  const enkel = { ...vara, val: [], varianter: [{ id: "a", val: [] }] };
  const s = vareSchema(enkel, { saljbar: true, skal: [], varianter: [{ pris: 5, lager: 1 }] }, { lage: "oppen", returdage: 30 }) as Record<string, unknown>;
  assert.equal(s["@type"], "Product");
  assert.equal((s.offers as { price: string }).price, "5.00");
  assert.equal("offers" in (vareSchema(enkel, undefined, { lage: "oppen", returdage: 30 }) as object), false);
});

test("brödsmulorna är numrerade och absoluta", () => {
  const b = broedkrummer([{ navn: "Møbler", sti: "/kategori/moebler" }, { navn: "Bord" }]) as { itemListElement: unknown[] };
  assert.deepEqual(b.itemListElement, [
    { "@type": "ListItem", position: 1, name: "Forside", item: "https://www.fyndplats.dk/" },
    { "@type": "ListItem", position: 2, name: "Møbler", item: "https://www.fyndplats.dk/kategori/moebler" },
    { "@type": "ListItem", position: 3, name: "Bord" },
  ]);
});

test("hreflang på den danska sidan: bara när butiken är öppen", () => {
  const s = { sti: "/produkt/bord-1", titel: "Bord", beskrivelse: "Et bord.", svensk: "/produkt/bord-se-1" };
  for (const lage of ["stangd", "visning"] as const) assert.deepEqual(sideMeta({ ...s, lage }).alternates, { canonical: "https://www.fyndplats.dk/produkt/bord-1" });
  assert.deepEqual(sideMeta({ ...s, lage: "oppen" }).alternates, {
    canonical: "https://www.fyndplats.dk/produkt/bord-1",
    languages: { "sv-SE": "https://www.fyndplats.se/produkt/bord-se-1", "da-DK": "https://www.fyndplats.dk/produkt/bord-1" },
  });
});
