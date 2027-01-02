import { test } from "node:test";
import assert from "node:assert/strict";
import { blogkort, blokke, EMNER, emneFor, emnerMedAntal, GUIDER, guiderOm, hovedkategori, indeni, laesMere, omslag, sporgsmaal, tillIndlaeg } from "./blog.ts";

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

const guide = (slug: string, over: Record<string, unknown> = {}) => tillIndlaeg({ _id: slug, titel: slug, beskrivelse: "Kort om guiden.", dato: "2027-01-10", tekst: "Intro.", billede: { id: "a.jpg", b: 2000, h: 2000 }, ...over })!;

test("hvert emne har et navn og mindst to guider, og en ny guide uden emne hedder bare Guide", () => {
  assert.equal(new Set(EMNER.map((e) => e.id)).size, EMNER.length);
  const alle = Object.keys(GUIDER).map((s) => guide(s));
  for (const e of emnerMedAntal(alle)) assert.ok(e.antal >= 2, e.navn);
  assert.equal(emnerMedAntal(alle).reduce((n, e) => n + e.antal, 0), alle.length);
  assert.deepEqual(emneFor("en-helt-ny-guide"), { id: "", navn: "Guide" });
  assert.equal(emneFor("hegn-i-skel").navn, "Haven");
});

test("omslaget skæres i formen 40:21 ud fra, hvor motivet står", () => {
  assert.equal(omslag(guide("hvor-hoejt-skal-tv-haenge")), "https://static.wixstatic.com/media/a.jpg/v1/crop/x_0,y_95,w_2000,h_1050/fill/w_1200,h_630,al_c,q_85/file.jpg");
  assert.equal(omslag(guide("en-helt-ny-guide")), "https://static.wixstatic.com/media/a.jpg/v1/crop/x_0,y_475,w_2000,h_1050/fill/w_1200,h_630,al_c,q_85/file.jpg");
  // Et bredt foto bliver skåret i siderne i stedet.
  assert.match(omslag(guide("en-helt-ny-guide", { billede: { id: "b.jpg", b: 3000, h: 1050 } })), /x_500,y_0,w_2000,h_1050\//);
  assert.equal(omslag(guide("uden", { billede: null })), "");
});

test("kortet har adressen, emnet, en dansk dato og en kort indledning", () => {
  const k = blogkort(guide("hegn-i-skel", { overskrift: "Hegn i skel – hvem betaler?", beskrivelse: "x".repeat(20) + " " + "ord ".repeat(60) }));
  assert.equal(k.url, "/blog/hegn-i-skel");
  assert.equal(k.amneNamn, "Haven");
  assert.equal(k.datum, "10. januar 2027");
  assert.equal(k.titel, "Hegn i skel\u00a0– hvem betaler?");
  assert.ok(k.ingress.length <= 172 && !k.ingress.endsWith(" "));
});

test("vejen til varerne er den kategori, teksten henviser mest til", () => {
  assert.equal(hovedkategori("[a](/kategori/hegn) og [b](/kategori/drivhuse), [c](/kategori/hegn)"), "hegn");
  assert.equal(hovedkategori("Ingen links."), "");
});

test("fire guider mere: to i samme emne og de to næste, og alle får links ind", () => {
  const alle = Object.keys(GUIDER).map((s) => guide(s));
  const ind = new Map<string, number>();
  for (const p of alle) {
    const mere = laesMere(alle, p.slug);
    assert.equal(mere.length, 4);
    assert.ok(!mere.some((m) => m.slug === p.slug));
    assert.equal(new Set(mere.map((m) => m.slug)).size, 4);
    assert.ok(mere.filter((m) => emneFor(m.slug).id === emneFor(p.slug).id).length >= 1, p.slug);
    for (const m of mere) ind.set(m.slug, (ind.get(m.slug) ?? 0) + 1);
  }
  for (const p of alle) assert.ok((ind.get(p.slug) ?? 0) >= 2, p.slug);
});

test("en side, der sælger, viser guiderne om sin kategori, og kun dem", () => {
  const g = (slug: string, tekst: string, dato = "2026-12-01") => guide(slug, { tekst, dato })!;
  const alle = [
    g("drivhus-fundament", "Se [drivhuse](/kategori/drivhuse) og [drivhuse](/kategori/drivhuse).\n\n{{drivhus-6-m2}}"),
    g("byggetilladelse", "Se [skure](/kategori/skure), [skure](/kategori/skure) og [drivhuse](/kategori/drivhuse)."),
    g("hoens-i-haven", "Se [hønsehuse](/kategori/hoensehuse)."),
  ];
  const slugs = (...a: Parameters<typeof guiderOm> extends [unknown, ...infer R] ? R : never) => guiderOm(alle, ...a).map((p) => p.slug);
  assert.deepEqual(slugs(["drivhuse"]), ["drivhus-fundament", "byggetilladelse"], "den med kategorien som hovedemne først");
  assert.deepEqual(slugs(["skure"]), ["byggetilladelse"]);
  assert.deepEqual(slugs(["sofaer"]), [], "ingen guide er bedre end en, der handler om noget andet");
  assert.deepEqual(slugs(["skure"], "drivhus-6-m2"), ["drivhus-fundament", "byggetilladelse"], "den, der nævner varen, står først");
  assert.equal(slugs(["drivhuse", "skure", "hoensehuse"]).length, 2, "en afdeling samler sine kategoriers guider");
  assert.equal(slugs(["drivhuse", "skure", "hoensehuse"], undefined, 3).length, 3);
});
