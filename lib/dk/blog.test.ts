import { test } from "node:test";
import assert from "node:assert/strict";
import { blokke, indeni, sporgsmaal, tillIndlaeg } from "./blog.ts";

test("teksten bliver til blokke: overskrifter, afsnit, lister, tabeller og varer", () => {
  assert.deepEqual(blokke("Første afsnit\nfortsætter.\n\n## En overskrift\n\n- a\n- b\n\n1. et\n2. to\n\n| Mål | Pris |\n| 80 cm | 100 kr. |\n\n{{bord-80-cm, stol-sort}}"), [
    { slags: "afsnit", tekst: "Første afsnit fortsætter." },
    { slags: "overskrift", niveau: 2, tekst: "En overskrift" },
    { slags: "liste", ordnet: false, punkter: ["a", "b"] },
    { slags: "liste", ordnet: true, punkter: ["et", "to"] },
    { slags: "tabel", hoved: ["Mål", "Pris"], raekker: [["80 cm", "100 kr."]] },
    { slags: "varer", adresser: ["bord-80-cm", "stol-sort"] },
  ]);
});

test("spørgsmål står for sig og følger ikke med i brødteksten", () => {
  const t = "Intro.\n\n? Hvor stort er det?\n80 cm.\n\n? Kan det stå ude?\nJa, med overtræk.";
  assert.deepEqual(sporgsmaal(t), [["Hvor stort er det?", "80 cm."], ["Kan det stå ude?", "Ja, med overtræk."]]);
  assert.deepEqual(blokke(t), [{ slags: "afsnit", tekst: "Intro." }]);
});

test("links og fed skrift inde i teksten, og kun links til butikkens egne sider", () => {
  assert.deepEqual(indeni("Se **vores** [drivhuse](/kategori/drivhuse) nu"), ["Se ", { fed: "vores" }, " ", { tekst: "drivhuse", til: "/kategori/drivhuse" }, " nu"]);
  assert.deepEqual(indeni("[væk](https://example.com) og [skidt](javascript:x)"), ["[væk](https://example.com) og [skidt](javascript:x)"]);
});

test("en række uden titel, tekst eller dato er intet indlæg", () => {
  const r = { _id: "drivhus-guide", titel: "Drivhus", beskrivelse: "b", dato: "2027-01-10", tekst: "Intro.", billede: { id: "a.jpg", b: 10, h: 10 } };
  assert.equal(tillIndlaeg(r)!.slug, "drivhus-guide");
  for (const over of [{ _id: "Forkert adresse" }, { titel: "" }, { dato: "i går" }]) assert.equal(tillIndlaeg({ ...r, ...over }), null);
  assert.equal(tillIndlaeg({ ...r, tekst: undefined })!.tekst, "");
});
