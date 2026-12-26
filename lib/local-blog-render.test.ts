// Bloggens markdown: produktrader och tabeller (köpguiderna, 2026-10-07).
import { test } from "node:test";
import assert from "node:assert/strict";
import { extractProducts, renderMarkdown, rubriker } from "./local-blog.ts";

const bild = (s: string) => `[![${s}](https://static.wixstatic.com/media/${s}.jpg)](/produkt/${s} "${s}")`;

test("en ensam produktbild blir en figur, inte en rad", () => {
  const html = renderMarkdown(bild("a"));
  assert.ok(html.startsWith('<figure class="blog-product-img">'));
  assert.ok(!html.includes("blog-produktrad"));
});

test("produktbilder utan tomrad emellan blir en rad", () => {
  const html = renderMarkdown([bild("a"), bild("b"), bild("c")].join("\n"));
  assert.equal((html.match(/blog-produktrad/g) || []).length, 1);
  assert.equal((html.match(/<figure/g) || []).length, 3);
});

test("en tomrad delar raden, som förut", () => {
  const html = renderMarkdown([bild("a"), "", bild("b")].join("\n"));
  assert.ok(!html.includes("blog-produktrad"));
  assert.equal((html.match(/<figure/g) || []).length, 2);
});

test("tabell med rubrik, länkar och fetstil", () => {
  const md = ["| Situation | Välj |", "|---|---|", "| Liten lägenhet | [Klöstunna](/kategori/klostrad) |", "| Stor katt | **Takspänt** |", "", "Efter."].join("\n");
  const html = renderMarkdown(md);
  assert.ok(html.includes('<th scope="col">Situation</th>'));
  assert.ok(html.includes('<td><a href="/kategori/klostrad">Klöstunna</a></td>'));
  assert.ok(html.includes("<td><strong>Takspänt</strong></td>"));
  assert.equal((html.match(/<tr>/g) || []).length, 3);
  assert.ok(html.endsWith("<p>Efter.</p>"));
});

test("en rad som bara börjar med | utan avgränsare är vanlig text", () => {
  assert.equal(renderMarkdown("| inte en tabell"), "<p>| inte en tabell</p>");
});

test("produktlistan för Google tar bara med länkar till produkter", () => {
  // Köpguiden för bäddfåtöljer har en måttbild som länkar till kategorin
  // (2026-10-14). Den ritas som de andra bilderna men är ingen produkt.
  const md = [
    bild("stol"),
    "[![Måttbild](/blog-matt.webp)](/kategori/stolar \"Se alla stolar\")",
    bild("stol"),
    bild("bord"),
  ].join("\n");
  assert.deepEqual(extractProducts(md).map((p) => p.url), ["/produkt/stol", "/produkt/bord"]);
  // Måttbilden ritas ändå, som en vanlig figur i raden.
  assert.equal((renderMarkdown(md).match(/<figure/g) || []).length, 4);
});

test("en miljöbild före produktkortet tar inte över produktens namn och bild", () => {
  // Köpguiden för bäddfåtöljer visar en fåtölj som fåtölj, schäslong och säng
  // högt upp, och produktkortet längre ned (2026-10-14). Listan till Google
  // ska bära kortets namn och bild, i kortens ordning.
  const miljo = "[![Samma bäddfåtölj utfälld till säng, med en kvinna som sover under en filt](https://static.wixstatic.com/media/miljo.jpg)](/produkt/stol \"Säng\")";
  const md = [miljo, "", bild("bord"), bild("stol")].join("\n");
  assert.deepEqual(extractProducts(md), [
    { name: "bord", image: "https://static.wixstatic.com/media/bord.jpg", url: "/produkt/bord" },
    { name: "stol", image: "https://static.wixstatic.com/media/stol.jpg", url: "/produkt/stol" },
  ]);
});

// ── Citatrutor och omskrivna inlägg (2026-11-10) ─────────────────────────────
// Tullinlägget hade "> ### 🇪🇺 Vårt EU-löfte" i en citatruta. Renderaren
// tolkar bara rubriker på egna rader, så tecknen skrevs ut som text och stod
// så på sidan i drygt fyra månader. Sidan länkas från startsidans EU-märke.

test("en rubrikrad i en citatruta blir fet text, utan tecknen kvar", () => {
  const html = renderMarkdown(["> ### Vårt EU-löfte", "> Allt skickas från **EU-lager**."].join("\n"));
  assert.equal(html, "<blockquote><p><strong>Vårt EU-löfte</strong></p><p>Allt skickas från <strong>EU-lager</strong>.</p></blockquote>");
  // En vanlig rad som bara innehåller ett # rörs inte.
  assert.ok(renderMarkdown("> Nummer #1 i test").includes("<p>Nummer #1 i test</p>"));
});

test("inget inlägg skriver ut råa rubriktecken", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const katalog = new URL("../content/blog/", import.meta.url);
  const filer = readdirSync(katalog).filter((f) => f.endsWith(".md"));
  assert.ok(filer.length >= 40, `väntade minst 40 inlägg, fann ${filer.length}`);
  for (const f of filer) {
    const text = readFileSync(new URL(f, katalog), "utf8");
    const kropp = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
    const html = renderMarkdown(kropp);
    assert.doesNotMatch(html, /<(p|li|td|th)>\s*#{1,6}\s/, `${f}: en rubrikrad skrivs ut med tecknen kvar`);
  }
});

test("tullinlägget: uppdaterat, utan handplockade produkter och med frågor och svar", async () => {
  const { getLocalPost } = await import("./local-blog.ts");
  const p = await getLocalPost("nya-tullreglerna-2026-eu-lager");
  assert.ok(p, "inlägget ska finnas");
  assert.equal(p.date, "2026-06-30");
  assert.equal(p.updated, "2026-11-28");
  // De tre handplockade varorna stod kvar i månader, och en av dem var slutsåld.
  assert.deepEqual(p.products, []);
  assert.ok(!p.contentHtml.includes("blog-product-img"));
  assert.equal(p.faq?.length, 5);
  // Källraden står före frågorna, annars hamnar den i sista svaret i FAQPage.
  assert.ok(!p.faq?.some((f) => /Källor/.test(f.a)));
  // Omslaget är en egen bild i /public med formen 1200 × 630, samma mått som
  // sidan reserverar. En bild i annan form flyttar texten när den laddats.
  assert.equal(p.cover, "/blog-eu-tull-2026.jpg");
  const { readFileSync } = await import("node:fs");
  const fil = readFileSync(new URL("../public/blog-eu-tull-2026.jpg", import.meta.url));
  const { bredd, hojd } = jpegMatt(fil);
  assert.ok(Math.abs(bredd / hojd - 1200 / 630) < 0.01, `omslaget är ${bredd} × ${hojd}`);
  assert.ok(fil.length < 200_000, `omslaget väger ${fil.length} byte`);
});

test("ett inlägg utan updated_date har inget uppdateringsdatum", async () => {
  const { getLocalPosts } = await import("./local-blog.ts");
  const alla = await getLocalPosts();
  const utan = alla.filter((p) => !p.updated);
  // Över hälften av inläggen har aldrig skrivits om. Resten bär dagen de
  // skrevs om, till exempel de tre från maj som gjordes om 2026-12-26.
  assert.ok(utan.length > alla.length / 2);
  assert.ok(utan.every((p) => p.updated === undefined));
});

/** Bredd och höjd ur en JPEG-fils SOF-segment. */
function jpegMatt(b: Uint8Array): { bredd: number; hojd: number } {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) throw new Error("ingen JPEG-markör");
    const m = b[i + 1];
    const langd = (b[i + 2] << 8) | b[i + 3];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { hojd: (b[i + 5] << 8) | b[i + 6], bredd: (b[i + 7] << 8) | b[i + 8] };
    }
    i += 2 + langd;
  }
  throw new Error("inget SOF-segment");
}

// ── Innehåll och hopfällda frågor (2026-12-26) ───────────────────────────────

test("rubrikerna får ankare på svenska, och två lika får olika", () => {
  const html = renderMarkdown(["## Så väljer du rätt – på väggen", "", "Text.", "", "### Mått & djup", "", "## Så väljer du rätt – på väggen"].join("\n"));
  assert.ok(html.includes('<h2 id="sa-valjer-du-ratt-pa-vaggen">Så väljer du rätt\u00a0– på väggen</h2>'), html);
  assert.ok(html.includes('<h3 id="matt-djup">Mått &amp; djup</h3>'));
  assert.ok(html.includes('<h2 id="sa-valjer-du-ratt-pa-vaggen-2">'));
});

test("en rubrik med länk eller fetstil får ankare av texten", () => {
  assert.ok(renderMarkdown("## [Elkamin](/kategori/elkaminer) i **hallen**").startsWith('<h2 id="elkamin-i-hallen">'));
});

test("frågorna blir hopfällda, och texten före första frågan står öppen", () => {
  const md = ["## Vanliga frågor om elkaminer", "", "Det här frågar kunderna.", "", "### Behövs skorsten?", "", "Nej.", "", "Bara ett vägguttag.", "", "### Kostar det mycket?", "", "- Lågan: 1 öre", "", "## Källor", "", "Slut."].join("\n");
  const html = renderMarkdown(md);
  assert.equal(
    html,
    [
      '<h2 id="vanliga-fragor-om-elkaminer">Vanliga frågor om elkaminer</h2>',
      "<p>Det här frågar kunderna.</p>",
      '<div class="faq">',
      '<details id="behovs-skorsten"><summary>Behövs skorsten?</summary><div class="ans">',
      "<p>Nej.</p>",
      "<p>Bara ett vägguttag.</p>",
      "</div></details>",
      '<details id="kostar-det-mycket"><summary>Kostar det mycket?</summary><div class="ans">',
      "<ul><li>Lågan: 1 öre</li></ul>",
      "</div></details>",
      "</div>",
      '<h2 id="kallor">Källor</h2>',
      "<p>Slut.</p>",
    ].join("\n"),
  );
});

test("frågor sist i inlägget stängs, också före en avdelare", () => {
  for (const slut of ["", "---\nutkast"]) {
    const html = renderMarkdown(["## Vanliga frågor", "", "### A?", "", "Ja.", slut].join("\n"));
    assert.ok(html.endsWith("<p>Ja.</p>\n</div></details>\n</div>"), html);
  }
});

test("frågerubriker utanför frågedelen är vanliga rubriker", () => {
  assert.ok(renderMarkdown(["## Så väljer du", "", "### Vägg eller golv?", "", "Vägg."].join("\n")).includes("<h3"));
});

test("innehållsförteckningen: varje mellanrubrik med sitt ankare, i ordning", () => {
  const html = renderMarkdown(["## Ett & två", "### Under", "## [Tre](/butik)"].join("\n\n"));
  assert.deepEqual(rubriker(html), [
    { id: "ett-tva", text: "Ett & två" },
    { id: "tre", text: "Tre" },
  ]);
});

test("i alla inlägg: varje ankare är eget, taggarna går jämnt ut och frågorna är lika många som i Googles lista", async () => {
  const { getLocalPosts } = await import("./local-blog.ts");
  for (const p of await getLocalPosts()) {
    const id = [...p.contentHtml.matchAll(/ id="([^"]*)"/g)].map((m) => m[1]);
    assert.equal(new Set(id).size, id.length, `${p.slug}: två lika ankare`);
    assert.ok(id.every((x) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(x)), `${p.slug}: ${id.find((x) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(x))}`);
    for (const t of ["details", "div", "ul", "ol", "figure", "blockquote"]) {
      assert.equal((p.contentHtml.match(new RegExp(`<${t}[ >]`, "g")) || []).length, (p.contentHtml.match(new RegExp(`</${t}>`, "g")) || []).length, `${p.slug}: <${t}>`);
    }
    assert.equal((p.contentHtml.match(/<details/g) || []).length, p.faq?.length || 0, `${p.slug}: frågorna`);
  }
});

test("mått och spann bryts inte mitt itu, och pilen står aldrig ensam på en rad", () => {
  const nb = "\u00a0";
  assert.equal(renderMarkdown("Djup 20–32 cm, 2 000 W och 26 november – klart."), `<p>Djup <span class="nb">20–32${nb}cm</span>, 2 000${nb}W och 26${nb}november${nb}– klart.</p>`);
  assert.equal(renderMarkdown("Barn på 1–3 år, 1 800–2 000 W."), `<p>Barn på <span class="nb">1–3${nb}år</span>, <span class="nb">1 800–2 000${nb}W</span>.</p>`);
  assert.equal(renderMarkdown("Mattan är 150 × 180 cm."), `<p>Mattan är 150${nb}×${nb}180${nb}cm.</p>`);
  // Adresser och bindestreck rörs inte.
  assert.equal(renderMarkdown("[LED-björk](/produkt/led-bjork-180-cm)"), '<p><a href="/produkt/led-bjork-180-cm">LED-björk</a></p>');
  assert.ok(renderMarkdown('[![a](https://static.wixstatic.com/media/a.jpg)](/produkt/a "Se i butiken →")').includes(`>Se i butiken${nb}→</a>`));
  // Bildtexten är en flexrad: en tagg mitt i den åt upp mellanslaget före ("Takspänt,240–260 cm").
  assert.ok(renderMarkdown('[![a](https://static.wixstatic.com/media/a.jpg)](/produkt/a "Takspänt, 240–260 cm")').includes(`>Takspänt, 240–260${nb}cm</a>`));
});

test("inget inlägg skriver ut priset på en av butikens varor", async () => {
  // Priserna sätts om varje dag och texten står still: 2026-12-26 stod 13 varor
  // med fel pris, ett loungeset för 4 439 kr som kostade 4 999. Länken visar
  // rätt pris. Gränsen för fri frakt och frakten är butikens villkor.
  const { readdirSync, readFileSync } = await import("node:fs");
  const katalog = new URL("../content/blog/", import.meta.url);
  for (const f of readdirSync(katalog).filter((x) => x.endsWith(".md"))) {
    for (const rad of readFileSync(new URL(f, katalog), "utf8").split("\n")) {
      const priser = [...rad.matchAll(/(\d[\d \u00a0]*) kr\b/g)].map((m) => m[1].replace(/\D/g, "")).filter((p) => p !== "499" && p !== "19");
      assert.ok(!(priser.length && rad.includes("](/produkt/")), `${f}: ${rad.slice(0, 120)}`);
      assert.doesNotMatch(rad, /\*\*(?:Från )?\d[\d \u00a0]* kr\.?\*\*/, `${f}: ${rad.slice(0, 120)}`);
    }
  }
});

test("produktbilderna hämtas i den storlek de visas: ensam i spalten eller flera i rad", () => {
  const bas = "https://static.wixstatic.com/media/a.jpg/v1/fill";
  const ensam = renderMarkdown(bild("a"));
  assert.ok(ensam.includes(`srcset="${bas}/w_480,h_480,al_c,q_75,usm_0.66_1.00_0.01/img.webp 480w, ${bas}/w_960,h_960,al_c,q_75,usm_0.66_1.00_0.01/img.webp 960w"`), ensam);
  assert.ok(ensam.includes('sizes="(max-width:600px) calc(100vw - 32px), 440px"'));
  const rad = renderMarkdown([bild("a"), bild("b")].join("\n"));
  assert.equal((rad.match(/sizes="\(max-width:600px\) 46vw, 232px"/g) || []).length, 2);
  // Bilder i /public finns bara i en storlek.
  assert.ok(!renderMarkdown('[![x](/blog-matt.webp)](/kategori/stolar "Se alla")').includes("srcset"));
});
