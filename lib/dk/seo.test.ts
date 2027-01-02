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

test("en lång titel står utan butikens namn, som annars kapas av Google", () => {
  const titel = (t: string) => sideMeta({ sti: "/produkt/x", titel: t, beskrivelse: "B", lage: "oppen" }).title;
  assert.equal(titel("Sengebord med skuffe, 40 cm"), "Sengebord med skuffe, 40 cm", "layouten lägger till namnet");
  assert.deepEqual(titel("Loungesæt med sofa og chaiselong, cremehvid polyrattan"), { absolute: "Loungesæt med sofa og chaiselong, cremehvid polyrattan" });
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

test("varje variant är en egen vara för Google: egen adress, egen beskrivning, färg och storlek", () => {
  const s = vareSchema(vara, pris, { lage: "oppen", returdage: 30, leveranstid: "3–6 hverdage" }) as Record<string, unknown>;
  assert.deepEqual(s.variesBy, ["https://schema.org/color"], "bara det Google känner, som hela adresser");
  const v = s.hasVariant as Record<string, unknown>[];
  assert.deepEqual(v.map((x) => x.color), ["Sort", "Hvid"]);
  assert.deepEqual(v.map((x) => x.description), ["Et bord. Farve: Sort.", "Et bord. Farve: Hvid."]);
  // Sidan förväljer varianten ur ?variant=, samma adress som i flödet.
  assert.deepEqual(v.map((x) => (x.offers as { url: string }).url), ["a", "b"].map((id) => `https://www.fyndplats.dk/produkt/sengebord?variant=${id}`));
  const antal = { ...vara, val: [{ namn: "Størrelse", varden: [{ namn: "40 cm" }] }, { namn: "Antal", varden: [{ namn: "2 stk." }] }], varianter: [{ id: "a", val: ["40 cm", "2 stk."] }] };
  const g = vareSchema(antal, pris, { lage: "oppen", returdage: 30 }) as Record<string, unknown>;
  assert.deepEqual(g.variesBy, ["https://schema.org/size"], "antal är ingen egenskap hos Google, det står i namnet");
  assert.equal((g.hasVariant as { size: string }[])[0].size, "40 cm");
});

test("leveranstiden står i erbjudandet, delad i packning och transport som i Sverige", () => {
  const tid = (leveranstid?: string) => {
    const s = vareSchema({ ...vara, val: [], varianter: [{ id: "a", val: [] }] }, pris, { lage: "oppen", returdage: 30, leveranstid }) as { offers: { shippingDetails: { deliveryTime?: Record<string, { minValue: number; maxValue: number; unitCode: string }> } } };
    return s.offers.shippingDetails.deliveryTime;
  };
  const t = tid("3–6 hverdage")!;
  assert.deepEqual([t.handlingTime.minValue, t.handlingTime.maxValue, t.transitTime.minValue, t.transitTime.maxValue], [1, 2, 2, 4]);
  assert.equal(t.handlingTime.unitCode, "DAY");
  assert.equal(tid("snart"), undefined, "en text utan två tal ger ingen gissning");
  assert.equal(tid(), undefined);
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

test("en variant uden navngivet valg får hverken et tomt led eller en tom egenskab", () => {
  const s = vareSchema({ ...vara, val: [{ namn: "Farve", varden: [{ namn: "Sort" }] }, { namn: "Størrelse", varden: [{ namn: "40 cm" }] }], varianter: [{ id: "a", val: ["", "40 cm"] }, { id: "b", val: [] }] }, pris, { lage: "oppen", returdage: 30 }) as Record<string, unknown>;
  const [a, b] = s.hasVariant as Record<string, unknown>[];
  assert.equal(a.name, `${vara.namn}, 40 cm`);
  assert.equal(a.description, `${vara.beskrivning} Størrelse: 40 cm.`);
  assert.equal(b.name, vara.namn);
  assert.equal(b.description, vara.beskrivning);
});
