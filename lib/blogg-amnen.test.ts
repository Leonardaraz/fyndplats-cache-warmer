// Bloggens ämnen och kort (2026-12-26). Run: node --test --experimental-strip-types lib/blogg-amnen.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { AMNEN, AMNE_FOR, amneFor, amnenMedAntal, bind, hittaAmne, lasMinuter, lasVidare, lokalaBredder, LOKALA_BREDDER, upprepar, wixOmslag } from "./blogg-amnen.ts";
import { getLocalPosts } from "./local-blog.ts";

const post = (slug: string, date = "2026-01-01") => ({ slug, date });

/** Bredd och höjd ur en JPEG: ramhuvudet (SOF0–SOF2) efter de andra blocken. */
function jpegMatt(d: Buffer): { b: number; h: number } {
  for (let i = 2; i < d.length; i += 2 + d.readUInt16BE(i + 2)) {
    if (d[i + 1] >= 0xc0 && d[i + 1] <= 0xc2) return { b: d.readUInt16BE(i + 7), h: d.readUInt16BE(i + 5) };
  }
  throw new Error("ingen JPEG");
}

describe("varje inlägg har ett ämne", () => {
  it("inget inlägg i content/blog saknas i AMNE_FOR, och ingen rad pekar på ett inlägg som inte finns", async () => {
    const sluggar = (await getLocalPosts()).map((p) => p.slug).sort();
    assert.ok(sluggar.length >= 47);
    assert.deepEqual(sluggar.filter((s) => !AMNE_FOR[s]), [], "nytt inlägg: skriv in det i AMNE_FOR (lib/blogg-amnen.ts)");
    assert.deepEqual(Object.keys(AMNE_FOR).filter((s) => !sluggar.includes(s)), []);
  });

  it("varje ämne finns, har eget namn och minst två inlägg", () => {
    const id = AMNEN.map((a) => a.id);
    assert.equal(new Set(id).size, id.length);
    for (const a of AMNEN) assert.match(a.id, /^[a-z-]+$/);
    for (const [slug, a] of Object.entries(AMNE_FOR)) assert.ok(id.includes(a), `${slug}: ${a}`);
    for (const a of AMNEN) assert.ok(Object.values(AMNE_FOR).filter((x) => x === a.id).length >= 2, a.id);
  });

  it("ett okänt inlägg (från Wix) får reservämnet i stället för att falla", () => {
    assert.equal(amneFor("finns-inte").id, "handla");
  });

  it("knapparna: ämnena i fast ordning med antal, tomma ämnen visas inte", () => {
    const r = amnenMedAntal([post("elkamin-kopguide-2026"), post("mysig-hostinredning"), post("klostrad-kopguide-2026")]);
    assert.deepEqual(r.map((a) => [a.id, a.antal]), [["hem", 2], ["husdjur", 1]]);
  });

  it("ämnet i adressen: bara ett som finns bland knapparna", () => {
    const finns = [{ id: "hem", namn: "Hemmet", antal: 1 }];
    assert.equal(hittaAmne("#hem", finns), "hem");
    assert.equal(hittaAmne("#husdjur", finns), "");
    assert.equal(hittaAmne("", finns), "");
    assert.equal(hittaAmne("#<script>", finns), "");
  });
});

describe("lästiden", () => {
  it("räknas på 200 ord i minuten och är minst en minut", () => {
    assert.equal(lasMinuter("ord ".repeat(10)), 1);
    assert.equal(lasMinuter("ord ".repeat(1000)), 5);
    assert.equal(lasMinuter("ord ".repeat(1010)), 6);
  });
  it("skrivs inte ut för de allra längsta guiderna och inte för en tom text", () => {
    assert.equal(lasMinuter("ord ".repeat(8000)), null);
    assert.equal(lasMinuter("  "), null);
  });
});

describe("raderna bryts på rätt ställe", () => {
  it("tankstrecket hör till raden före, och siffran till sin månad och enhet", () => {
    assert.equal(bind("Elkamin 2027 – köpguide"), "Elkamin 2027\u00a0– köpguide");
    assert.equal(bind("Black Friday 26 november, från 499 kr"), "Black Friday 26\u00a0november, från 499\u00a0kr");
    assert.equal(bind("1–3 år och 12 krukor"), "1–3 år och 12 krukor");
    assert.equal(bind(""), "");
  });
});

describe("ingressen upprepar inte första stycket", () => {
  it("samma mening i ingressen och först i texten räknas som upprepning", () => {
    assert.ok(upprepar("Hej och välkommen till Fyndplats! Vi är glada att du hittat hit.", "<p>Hej och välkommen till Fyndplats! Vi är glada att du hittat hit. Här samlar vi …</p>"));
    assert.ok(upprepar("En <b>elkamin</b> ger brasans sken utan skorsten.", "<p>En elkamin ger brasans sken utan skorsten, ved och sotning.</p>"));
  });
  it("en egen ingress är ingen upprepning", () => {
    assert.ok(!upprepar("Välj rätt elkamin i tre steg.", "<p>En elkamin ger brasans sken utan skorsten.</p>"));
    assert.ok(!upprepar("", "<p>En elkamin.</p>"));
  });
  it("inget inlägg säger samma sak två gånger", async () => {
    for (const p of await getLocalPosts()) assert.ok(!upprepar(p.excerpt, p.contentHtml), p.slug);
  });
});

describe("läs vidare", () => {
  const alla = ["elkamin-kopguide-2026", "klostrad-kopguide-2026", "mysig-hostinredning", "hemmakontor-tips", "leksakskok-kopguide-2026", "baddfatolj-kopguide-2026", "aktivera-hunden-inomhus"].map((s, i) => post(s, `2026-01-0${9 - i}`));

  it("två ur samma ämne och de två nästa i bloggens ordning, aldrig sig själv och inget två gånger", () => {
    const r = lasVidare(alla, "elkamin-kopguide-2026").map((p) => p.slug);
    assert.deepEqual(r, ["mysig-hostinredning", "hemmakontor-tips", "klostrad-kopguide-2026", "leksakskok-kopguide-2026"]);
  });

  it("alla inlägg får minst två länkar in (Semrush 2026-11-11, lib/seo/grannlankar.ts)", async () => {
    const poster = await getLocalPosts();
    const inn = new Map(poster.map((p) => [p.slug, 0]));
    for (const p of poster) {
      const r = lasVidare(poster, p.slug);
      assert.equal(r.length, 4, p.slug);
      assert.ok(!r.some((x) => x.slug === p.slug));
      assert.equal(new Set(r.map((x) => x.slug)).size, 4);
      for (const x of r) inn.set(x.slug, inn.get(x.slug)! + 1);
    }
    for (const [slug, n] of inn) assert.ok(n >= 2, `${slug}: ${n}`);
  });

  it("ett inlägg som inte finns i listan får de nyaste i stället för en tom rad", () => {
    assert.equal(lasVidare(alla, "ny").length, 4);
  });
});

describe("omslagen", () => {
  it("en bild i /public väljs ur tre bredder", () => {
    assert.deepEqual(lokalaBredder("/blog-elkamin-2027-3d.jpg"), {
      src: "/blogg-sma/blog-elkamin-2027-3d-1200.webp",
      srcSet: "/blogg-sma/blog-elkamin-2027-3d-800.webp 800w, /blogg-sma/blog-elkamin-2027-3d-1200.webp 1200w, /blog-elkamin-2027-3d.jpg 1800w",
    });
  });

  it("varje inlägg har ett omslag i formen 40:21, och varje lokal bild har sina mindre versioner", async () => {
    const rot = new URL("../public", import.meta.url).pathname;
    for (const p of await getLocalPosts()) {
      assert.ok(p.cover, p.slug);
      assert.ok(p.alt && p.alt !== p.title, `${p.slug}: bildtexten ska beskriva bilden, inte upprepa rubriken`);
      if (p.cover.startsWith("/")) {
        assert.ok(existsSync(rot + p.cover), p.cover);
        // Originalet är den största i srcset. En bild i 4:3 kapade medlemskorten på mitten.
        const m = jpegMatt(readFileSync(rot + p.cover));
        assert.ok(Math.abs(m.b / m.h - 40 / 21) < 0.02, `${p.slug}: ${p.cover} är ${m.b} × ${m.h}, inte 40:21`);
        for (const b of LOKALA_BREDDER) {
          const fil = `${rot}/blogg-sma/${p.cover.slice(1).replace(/\.[a-z]+$/, "")}-${b}.webp`;
          assert.ok(existsSync(fil), `${p.slug}: kör tools/bloggbild/sma.py`);
          assert.ok(readFileSync(fil).length < b * 160, `${fil} är för tung`);
        }
      } else {
        const m = p.cover.match(/\/fill\/w_(\d+),h_(\d+)/);
        assert.ok(m, `${p.slug}: omslaget ska vara beskuret, annars klipper rutan var som helst`);
        assert.ok(Math.abs(Number(m[1]) / Number(m[2]) - 1200 / 630) < 0.01, p.slug);
      }
    }
  });

  it("ingen mindre version utan inlägg", async () => {
    const anvanda = (await getLocalPosts()).filter((p) => p.cover.startsWith("/")).map((p) => lokalaBredder(p.cover).srcSet).join(" ");
    for (const f of readdirSync(new URL("../public/blogg-sma/", import.meta.url))) assert.ok(anvanda.includes(`/blogg-sma/${f} `), f);
  });
});

// Runda S19, punkt 8 i SEO-rapporten 2026-12-27: omslaget är det största på
// inläggets sida och kom som JPEG i kvalitet 85. Växthusguiden: 159 kB på en
// telefon, 89 kB som WebP i kvalitet 75, utan synlig skillnad.
describe("lättare omslag", () => {
  it("ett omslag hos Wix visas som WebP i kvalitet 75, med utsnittet orört", () => {
    const cover = "https://static.wixstatic.com/media/b379ce_abc~mv2.jpg/v1/crop/x_0,y_200,w_2000,h_1050/fill/w_1200,h_630,al_c,q_85/file.jpg";
    assert.equal(wixOmslag(cover), "https://static.wixstatic.com/media/b379ce_abc~mv2.jpg/v1/crop/x_0,y_200,w_2000,h_1050/fill/w_1200,h_630,al_c,q_75/file.webp");
    assert.equal(
      wixOmslag("https://static.wixstatic.com/media/b379ce_abc~mv2.jpg/v1/fill/w_1200,h_630,al_c,q_85/leksakskok-kopguide.jpg"),
      "https://static.wixstatic.com/media/b379ce_abc~mv2.jpg/v1/fill/w_1200,h_630,al_c,q_75/leksakskok-kopguide.webp",
    );
  });

  it("omslag utan Wix-transform och bilder på andra ställen lämnas orörda", () => {
    for (const u of ["/blog-fyndkalendern-2027.jpg", "https://static.wixstatic.com/media/b379ce_abc~mv2.jpg", "https://images.unsplash.com/photo-1?w=800", ""]) {
      assert.equal(wixOmslag(u), u);
    }
  });

  it("den stora bilden på inlägget hämtas först, och delningsbilden är kvar som JPEG", () => {
    const komponent = readFileSync(new URL("../components/blogg-bild.tsx", import.meta.url), "utf8");
    assert.match(komponent, /src=\{wixOmslag\(cover\)\}/);
    assert.match(komponent, /preload=\{prio\}/);
    assert.equal(komponent.match(/fetchPriority=\{prio \? "high" : undefined\}/g)?.length, 2, "båda sorternas omslag ska gå före skripten");
    // Facebook, LinkedIn och Googles artikelbild läser originalet, inte WebP.
    const sida = readFileSync(new URL("../app/blogg/[slug]/page.tsx", import.meta.url), "utf8");
    assert.match(sida, /absolutCover\(p\.cover\)/);
    assert.ok(!sida.includes("wixOmslag"));
  });
});
