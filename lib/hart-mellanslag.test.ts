import test from "node:test";
import assert from "node:assert/strict";
import { createElement as h, Fragment, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import "./prov-tsx.mjs";
import { gangertecken, hartHtml, hartMellanslag } from "./hart-mellanslag.ts";

const { hartNod } = await import("./hart-nod.ts");

const synligt = (t: string) => t.replaceAll("\u00a0", "_").replaceAll("\u2060", "|");
const ren = (t: string) => t.replaceAll("\u00a0", " ").replaceAll("\u2060", "");

test("ett belopp eller ett mått delas inte mellan två rader", () => {
  const s = (t: string) => synligt(hartMellanslag(t));
  assert.equal(s("närmare 5 000 kr i frakt"), "närmare 5_000_kr i frakt");
  assert.equal(s("runt 3 000 K är varmt, 10 000 lux är starkt"), "runt 3_000_K är varmt, 10_000_lux är starkt");
  assert.equal(s("en bädd på 190 cm och 1 200 000 kr"), "en bädd på 190_cm och 1_200_000_kr");
  assert.equal(s("upp till 10 000 mm/s, 20 %"), "upp till 10_000_mm/s, 20_%");
});

test("ett belopp skrivs på ett sätt: 1 000 kr", () => {
  const s = (t: string) => synligt(hartMellanslag(t));
  assert.equal(s("Domkrafter & billyftar under 1000 kr"), "Domkrafter & billyftar under 1_000_kr");
  assert.equal(s("Alla fynd under 500 kr, från 12500 kr"), "Alla fynd under 500_kr, från 12_500_kr");
  for (const t of ["2026 kröns", "år 2026", "art 1000", "postnummer 15244"]) assert.equal(hartMellanslag(t), t, t);
});

test("ett mått med gångertecken hålls ihop, och ett långt bryts bara efter tecknet", () => {
  const s = (t: string) => synligt(hartMellanslag(t));
  assert.equal(s("bädd 183 × 98 cm och rygg"), "bädd 183_×_98_cm och rygg");
  assert.equal(s("bord 70 × 50 × 40 cm, vit"), "bord 70_×_50_×_40_cm, vit");
  assert.equal(s("gravör 1400 x 900 mm"), "gravör 1400_×_900_mm");
  assert.equal(s("motorn är 148,5 × 117,2 × 100,5 cm"), "motorn är 148,5_× 117,2_× 100,5_cm");
  assert.equal(s("Ø 17 × 43 cm"), "Ø_17_×_43_cm");
  assert.equal(s("2 x fler"), "2 x fler");
});

test("ett intervall delas inte efter tankstrecket", () => {
  const s = (t: string) => synligt(hartMellanslag(t));
  assert.equal(s("Leveranstiden är 3–6 arbetsdagar."), "Leveranstiden är 3–|6_arbetsdagar.");
  assert.equal(s("ungefär 500–5 000 kr inklusive moms"), "ungefär 500–|5_000_kr inklusive moms");
  assert.equal(s("vardagar 09–17"), "vardagar 09–|17");
});

test("ordet före en siffra följer med den", () => {
  const s = (t: string) => synligt(hartMellanslag(t));
  assert.equal(s("Dag 15–30 gäller egna villkor, se punkt 7"), "Dag_15–|30 gäller egna villkor, se punkt_7");
  assert.equal(s("fram till kl 19, måndag–fredag kl. 09–17"), "fram till kl_19, måndag–fredag kl._09–|17");
  assert.equal(s("ring +46 73 663 09 90 vardagar"), "ring +46_73_663_09_90 vardagar");
});

test("andra mellanslag rörs inte", () => {
  for (const t of ["räcker för 2 vuxna", "3 med lock", "från 2 till 4", "modell 12 300x", "måndag 5 i", "måndag–fredag", "EU 2026/382"]) assert.equal(hartMellanslag(t), t, t);
});

test("☠️ texten är densamma i övrigt", () => {
  const t = "Måtten är 72 × 60 cm, vikten 12,5 kg och priset 1 299 kr. Leverans 3–6 dagar, dag 15–30.";
  assert.equal(ren(hartMellanslag(t)), t);
});

test("html: bara texten ändras, aldrig taggarna", () => {
  const html = '<p title="5 000 kr">Fri frakt över 499 kr.</p><a href="/a?b=3–6&c=5 000">5 000 kr</a><script>var a = "5 000 kr"</script><style>a{margin:0 3 000 m}</style>';
  assert.equal(
    synligt(hartHtml(html)),
    '<p title="5 000 kr">Fri frakt över 499_kr.</p><a href="/a?b=3–6&c=5 000">5_000_kr</a><script>var a = "5 000 kr"</script><style>a{margin:0 3 000 m}</style>',
  );
  assert.equal(hartHtml("5 000 kr"), hartMellanslag("5 000 kr"));
});

test("en sida: texten i alla element, och inga andra ändringar", () => {
  const Ruta = ({ text }: { text: string }) => h("i", null, text);
  const sida = h("main", { className: "x" },
    h("h2", null, "Frakt"),
    h("p", { title: "5 000 kr" }, "Fri över ", h("strong", null, "499 kr"), ". Leverans 3–6 dagar."),
    h("ul", null, ["a 5 kg", "b 6 kg"].map((t, i) => h("li", { key: i }, t))),
    h(Fragment, null, "7 cm"),
    h(Ruta, { text: "5 000 kr" }),
    h("script", { type: "application/ld+json", dangerouslySetInnerHTML: { __html: '{"a":"5 000 kr"}' } }),
    h("style", null, "a{margin:0 5 cm}"),
    null, false, 7,
  );
  const ut = hartNod(sida); assert.ok(isValidElement(ut));
  assert.equal(
    synligt(renderToStaticMarkup(ut)),
    '<main class="x"><h2>Frakt</h2><p title="5 000 kr">Fri över <strong>499_kr</strong>. Leverans 3–|6_dagar.</p><ul><li>a 5_kg</li><li>b 6_kg</li></ul>7_cm<i>5 000 kr</i>'
      + '<script type="application/ld+json">{"a":"5 000 kr"}</script><style>a{margin:0 5 cm}</style>7</main>',
  );
  assert.equal(ren(renderToStaticMarkup(ut)), renderToStaticMarkup(sida));
});

test("ett tal som sätts ihop av flera bitar i koden hålls också ihop", () => {
  // <h2>Om {namn} under {pris} kr</h2> blir fyra textbitar, och "1000" och " kr" låg i var sin.
  const ut = hartNod(h("h2", null, "Om ", "möbler", " under ", 1000, " kr"));
  assert.equal(synligt(renderToStaticMarkup(ut)), "<h2>Om möbler under 1_000_kr</h2>");
  assert.equal(synligt(renderToStaticMarkup(hartNod(h("b", null, 3, "–", 6)))), "<b>3–|6</b>");
  // Ett element emellan delar texten, och ordningen är kvar.
  assert.equal(synligt(renderToStaticMarkup(hartNod(h("p", null, "a ", 5, " kg ", h("b", null, "b"), " 6", " cm", null, false)))), "<p>a 5_kg <b>b</b> 6_cm</p>");
});

test("☠️ ingen lookbehind: Safari före 16.4 kan det inte", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["hart-mellanslag.ts", "hart-nod.ts"]) assert.doesNotMatch(readFileSync(new URL(`./${f}`, import.meta.url), "utf8"), /\(\?<[=!]/);
});

test("ett långt tankstreck ritas kort, också i texter som skrivits på annat håll", () => {
  assert.equal(hartMellanslag("Bäddsoffa i skum — utan montering"), "Bäddsoffa i skum – utan montering");
  assert.equal(hartMellanslag("203 cm — bädd"), "203\u00a0cm – bädd");
  assert.equal(hartMellanslag("A—B"), "A—B");
});

test("gångertecknet är ett gångertecken, inte bokstaven x", () => {
  // "140 x 91 cm" och "140 × 91 cm" stod i samma lista: 1 410 namn mot 3 239.
  assert.equal(synligt(hartMellanslag("Hus 140 x 91,5 cm")), "Hus 140_×_91,5_cm");
  assert.equal(gangertecken("Akustikpaneler 1200 x 600 x 21 mm"), "Akustikpaneler 1200 × 600 × 21 mm");
  for (const t of ["4x4", "Xbox x 2", "M8 x-axel", "a x b", "72 × 60 cm"]) assert.equal(gangertecken(t), t);
});

test("ett tal delas inte från ordet det räknar", () => {
  for (const ord of ["timmar", "dagar", "arbetsdagar", "minuter", "veckor", "månader", "år", "personer", "st"]) assert.equal(synligt(hartMellanslag(`inom 24 ${ord}.`)), `inom 24_${ord}.`);
  for (const ord of ["dagars öppet köp", "års garanti", "timmars svarstid", "kronor"]) assert.equal(synligt(hartMellanslag(`har 30 ${ord}`)), `har 30_${ord}`);
  assert.equal(hartMellanslag("7 dagarna"), "7 dagarna");
});

test("e-post, EU-lager och IP-adress bryts inte efter bindestrecket", () => {
  assert.equal(ren(hartMellanslag("ange din e-postadress")), "ange din e-postadress");
  assert.equal(hartMellanslag("ange din e-postadress"), "ange din e-\u2060postadress");
  assert.equal(hartMellanslag("E-handel"), "E-\u2060handel");
  assert.equal(hartMellanslag("från EU-lager, din IP-adress"), "från EU-\u2060lager, din IP-\u2060adress");
  for (const t of ["grå-post", "LED-belysning", "TV-bänk", "neu-lager", "EU-"]) assert.equal(hartMellanslag(t), t, "ett sökord får inget osynligt tecken");
});

test("ett datum delas inte mellan dagen och månaden", () => {
  assert.equal(synligt(hartMellanslag("Beräknad leverans ons 6 – mån 11 januari")), "Beräknad leverans ons_6 – mån_11_januari");
  assert.equal(synligt(hartMellanslag("från 3 december till 7 jan")), "från 3_december till 7_jan");
  assert.equal(synligt(hartMellanslag("den 1 juli 2026, söndag 3 januari")), "den 1_juli 2026, söndag 3_januari");
  assert.equal(synligt(hartMellanslag("sats med 25 delar")), "sats med 25_delar");
  // "mars" och "maj" är månader, men "majs" och "marsipan" är det inte.
  assert.equal(hartMellanslag("2 majskolvar"), "2 majskolvar");
});
