// Skrivplanen: poleringens Wix-skrivning på servern i stället för i chatten.
//
// Testerna låser det som stegen i steg1–5.js redan hade lärt sig den dyra
// vägen: fältmaskerna, att media skrivs ensam utan `media.main`, att SKU:n
// skrivs sist ur en färsk GET med `visible` och `options`, att ett okänt
// kategorinamn inte skriver någonting, och att återläsningen bevisar att
// fälten fanns innan en nolla tolkas. Plus det nya: planen får aldrig bära
// artikelnummerform, och felet citerar aldrig träffen.

import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ARTNR,
  MODELLNR,
  artikelnummerformer,
  fnv1a64,
  type Publiceringsplan,
  redigera,
  type Skrivplan,
  type SkrivProdukt,
  stegKategorier,
  stegMedia,
  stegSku,
  stegText,
  stegVerifiera,
  valideraPlan,
  type WixAnrop,
  WIX_STORES_APP_ID,
} from "./skrivplan";
import { WIX_MAX_BILDER_PER_PRODUKT } from "../wix/limits";
import { seoSvar } from "./seo-svar.provhjalp";

const HTML = "<p>Hej.</p>";

function produkt(over: Partial<SkrivProdukt> = {}): SkrivProdukt {
  return {
    kort: "1a2b3c4d",
    pid: "1a2b3c4d-0000-4000-8000-000000000001",
    namn: "Testbord i ek – 40 × 30 cm",
    slug: "testbord-ek",
    html: HTML,
    seoTitel: "Testbord i ek | Fyndplats",
    seoBesk: "Ett testbord i ek, 40 × 30 cm.",
    media: [
      { id: `b379ce_${"0".repeat(32)}~mv2.jpg`, altText: "Testbordet framifrån" },
      { id: `b379ce_${"1".repeat(32)}~mv2.jpg`, altText: "Måttbild: 40 × 30 cm" },
    ],
    kat: ["Mattor"],
    sku: "FP-testbord-ek",
    variantId: "2b3c4d5e-0000-4000-8000-000000000002",
    textHash: fnv1a64(HTML),
    textTecken: HTML.length,
    ...over,
  };
}

function plan(produkter: SkrivProdukt[] = [produkt()]): Skrivplan {
  return { runda: "runda-t1-test", produkter };
}

interface Anrop {
  metod: string;
  sokvag: string;
  kropp?: unknown;
}

/** Frågan textsteget ställer före allt annat: de publicerade sidornas titlar (seo-unik.ts). */
const SEO_FRAGA = "/stores/v3/products/query";

/**
 * En låtsas-Wix som svarar ur en handläggare och minns varje anrop. Frågan om de
 * publicerade sidornas titlar besvaras ur `publicerade` (tom butik om inget
 * anges) och minns som de andra anropen.
 */
function fakeWix(
  svara: (a: Anrop) => unknown,
  publicerade: Array<Record<string, unknown>> = [],
): { wix: WixAnrop; anrop: Anrop[] } {
  const anrop: Anrop[] = [];
  const wix: WixAnrop = async (metod, sokvag, kropp) => {
    const a = { metod, sokvag, kropp };
    anrop.push(a);
    if (metod === "POST" && sokvag === SEO_FRAGA) return seoSvar(publicerade, kropp);
    const s = svara(a);
    if (s instanceof Error) throw s;
    return s;
  };
  return { wix, anrop };
}

const KATEGORIER = {
  categories: [
    { id: "kat-hem", name: "Hem & Inredning" },
    { id: "kat-mattor", name: "Mattor", parentCategory: { id: "kat-hem" } },
    { id: "kat-speglar", name: "Speglar", parentCategory: { id: "kat-hem" } },
  ],
};

describe("fnv1a64", () => {
  it("räknar samma FNV-1a 64 som gatelib.fnv och steg5.js", () => {
    expect(fnv1a64("")).toBe("cbf29ce484222325");
    expect(fnv1a64("a")).toBe("af63dc4c8601ec8c");
    // UTF-8, inte UTF-16: å, ö, × och tankstreck måste bli rätt byte.
    expect(fnv1a64("Gnistskydd för öppen spis – 122 × 75 cm")).toBe("9b57c5019770eba5");
  });
});

describe("valideraPlan", () => {
  it("godtar en korrekt plan", () => {
    expect("plan" in valideraPlan(plan())).toBe(true);
  });

  it("vägrar fler än 20 produkter", () => {
    const många = Array.from({ length: 21 }, (_, i) => {
      const hex = i.toString(16).padStart(8, "0");
      return produkt({ kort: hex, pid: `${hex}-0000-4000-8000-000000000001`, slug: `bord-${i}`, sku: `FP-bord-${i}` });
    });
    const v = valideraPlan(plan(många));
    expect("fel" in v && v.fel.join(" ")).toMatch(/högst 20/);
  });

  it("vägrar pid som inte börjar med kort, dubbletter och fel SKU-form", () => {
    const v = valideraPlan(plan([
      produkt({ pid: "ffffffff-0000-4000-8000-000000000001" }),
      produkt(),
      produkt({ kort: "2b3c4d5e", pid: "2b3c4d5e-0000-4000-8000-000000000009", slug: "annat", sku: "fp-Versaler" }),
    ]));
    expect("fel" in v).toBe(true);
    const fel = "fel" in v ? v.fel.join("\n") : "";
    expect(fel).toMatch(/pid börjar inte med kort/);
    expect(fel).toMatch(/förekommer två gånger/);
    expect(fel).toMatch(/sku har fel form/);
  });

  it("media: högst Wix tak (50, uppmätt 2026-10-21) — exakt taket går igenom, en bild till gör det inte", () => {
    const bilder = (n: number) => Array.from({ length: n }, (_, i) => ({
      id: `b379ce_${i.toString(16).padStart(32, "0")}~mv2.jpg`,
      altText: `Bild ${i + 1}`,
    }));
    expect("plan" in valideraPlan(plan([produkt({ media: bilder(WIX_MAX_BILDER_PER_PRODUKT) })]))).toBe(true);
    const v = valideraPlan(plan([produkt({ media: bilder(WIX_MAX_BILDER_PER_PRODUKT + 1) })]));
    expect("fel" in v && v.fel.join(" ")).toMatch(new RegExp(`1–${WIX_MAX_BILDER_PER_PRODUKT} bilder`));
    expect("fel" in valideraPlan(plan([produkt({ media: [] })]))).toBe(true);
  });

  it("vägrar brödtext med avslutande radbrytning — den skickas utan", () => {
    const v = valideraPlan(plan([produkt({ html: `${HTML}\n` })]));
    expect("fel" in v && v.fel.join(" ")).toMatch(/radbrytning/);
  });

  it("vägrar artikelnummerform i vilket kundfält som helst, utan att citera träffen", () => {
    // Syntetiskt nummer, aldrig ett riktigt.
    const syntetiskt = "999-000Z00ZZ";
    for (const over of [
      { html: `<p>Referens ${syntetiskt}.</p>` },
      { namn: `Bord ${syntetiskt}` },
      { media: [{ id: `b379ce_${"0".repeat(32)}~mv2.jpg`, altText: `Bild ${syntetiskt}` }] },
    ]) {
      const v = valideraPlan(plan([produkt(over)]));
      expect("fel" in v).toBe(true);
      const fel = "fel" in v ? v.fel.join("\n") : "";
      expect(fel).toMatch(/artikelnummerform/);
      expect(fel).not.toContain(syntetiskt);
    }
  });

  it("☠️ vägrar VEVOR:s modellnummerrad i texten, utan att citera numret (Leonard 2026-10-31)", () => {
    const v = valideraPlan(plan([produkt({ html: `<p>Text.</p><ul><li><p>Artikelmodellnummer: TEST-77</p></li></ul>` })]));
    expect("fel" in v).toBe(true);
    const fel = "fel" in v ? v.fel.join("\n") : "";
    expect(fel).toMatch(/html har ett modellnummer/);
    expect(fel).not.toContain("TEST-77");
  });

  it("släpper mått och spänningar som bara ser ut som artikelnummer", () => {
    expect(artikelnummerformer("höjd 150-190 cm, 230-240V, 12-24V och USB-C")).toBe(0);
    expect(artikelnummerformer("ref 999-000Z00ZZ")).toBe(1);
  });

  it("godtar en sammanslagen sida utan sku och variantId", () => {
    const v = valideraPlan(plan([produkt({ sku: undefined, variantId: undefined, varianter: 3 })]));
    expect("plan" in v).toBe(true);
  });

  it("☠️ en sammanslagen sida med sku eller variantId vägras — den hade lagts på alla färger", () => {
    for (const over of [
      { varianter: 2 },
      { variantId: undefined, varianter: 2 },
      { sku: undefined, varianter: 2 },
    ]) {
      const v = valideraPlan(plan([produkt(over)]));
      expect("fel" in v && v.fel.join(" ")).toMatch(/bär ingen sku eller variantId/);
    }
  });

  it("vägrar ett antal varianter som inte är två eller fler, och en vanlig sida utan sku", () => {
    for (const varianter of [1, 0, 2.5]) {
      const v = valideraPlan(plan([produkt({ sku: undefined, variantId: undefined, varianter })]));
      expect("fel" in v && v.fel.join(" ")).toMatch(/varianter ska vara ett heltal/);
    }
    const utan = valideraPlan(plan([produkt({ sku: undefined, variantId: undefined })]));
    expect("fel" in utan && utan.fel.join(" ")).toMatch(/sku har fel form/);
  });
});

describe("stegText", () => {
  it("torrkörningen läser men skriver aldrig", async () => {
    const { wix, anrop } = fakeWix(() => ({ product: { revision: "3", visible: false } }));
    const u = await stegText(plan(), wix, true);
    expect(u.ok).toBe(true);
    // Först frågan om de publicerade sidornas titlar, sedan produkten. Ingen skrivning.
    expect(anrop.map((a) => `${a.metod} ${a.sokvag}`)).toEqual([
      `POST ${SEO_FRAGA}`,
      "GET /stores/v3/products/1a2b3c4d-0000-4000-8000-000000000001",
    ]);
  });

  it("skriver namn, slug, brödtext, två SEO-taggar, tomma nyckelord och synlighet med färsk revision", async () => {
    const { wix, anrop } = fakeWix((a) =>
      a.metod === "GET"
        ? { data: { product: { revision: "7", visible: false } } } // tolerant läsning av .data
        : { product: { revision: "8" } },
    );
    const u = await stegText(plan(), wix, false);
    expect(u.ok).toBe(true);
    const patch = anrop.find((a) => a.metod === "PATCH");
    expect(patch?.sokvag).toBe("/stores/v3/products/1a2b3c4d-0000-4000-8000-000000000001");
    expect(patch?.kropp).toEqual({
      product: {
        revision: "7",
        name: "Testbord i ek – 40 × 30 cm",
        slug: "testbord-ek",
        plainDescription: HTML,
        visible: true,
        seoData: {
          tags: [
            { type: "title", children: "Testbord i ek | Fyndplats" },
            { type: "meta", props: { name: "description", content: "Ett testbord i ek, 40 × 30 cm." } },
          ],
          settings: { keywords: [] },
        },
      },
      fieldMask: { paths: ["name", "slug", "plainDescription", "visible", "seoData"] },
    });
    expect(u.rader[0]).toMatchObject({ ok: true, revisionFore: "7", revisionEfter: "8" });
  });

  it("ett fel på en produkt stoppar inte nästa, och syns i utfallet", async () => {
    const andra = produkt({ kort: "2b3c4d5e", pid: "2b3c4d5e-0000-4000-8000-000000000001", slug: "andra", sku: "FP-andra" });
    const { wix } = fakeWix((a) => {
      if (a.metod === "GET") return { product: { revision: "1" } };
      return a.sokvag.includes("1a2b3c4d") ? new Error("Wix 409: INVALID_REVISION") : { product: { revision: "2" } };
    });
    const u = await stegText(plan([produkt(), andra]), wix, false);
    expect(u.ok).toBe(false);
    expect(u.sammanfattning).toBe("1 av 2 skrivna");
    expect(u.rader[0]).toMatchObject({ ok: false, fel: expect.stringContaining("INVALID_REVISION") });
  });

  describe("☠️ titeln och metabeskrivningen ska vara sidans egna (2026-11-11)", () => {
    const annanSida = (titel: string, besk = "En helt annan beskrivning.") => ({
      id: "9f8e7d6c-0000-4000-8000-000000000009",
      visible: true,
      name: "Ett annat bord",
      seoData: { tags: [{ type: "title", children: titel }, { type: "meta", props: { name: "description", content: besk } }] },
    });

    for (const torr of [true, false]) {
      it(`en titel som redan står på en annan publicerad sida skriver ingenting (${torr ? "torrt" : "skarpt"})`, async () => {
        const { wix, anrop } = fakeWix(() => ({ product: { revision: "3", visible: false } }), [annanSida("Testbord i ek | Fyndplats")]);
        const u = await stegText(plan(), wix, torr);
        expect(u.ok).toBe(false);
        expect(u.sammanfattning).toBe("0 skrivna");
        expect(u.avbrutet).toContain("1a2b3c4d: titeln står redan på 9f8e7d6c");
        expect(u.rader).toEqual([{ kort: "1a2b3c4d", ok: false, fel: "seoTitel står redan på 9f8e7d6c" }]);
        // Bara frågan: produkten läses inte och ingenting skrivs.
        expect(anrop.map((a) => a.metod)).toEqual(["POST"]);
      });
    }

    it("ett kommatecken räddar inte titeln, och samma beskrivning fälls för sig", async () => {
      const { wix, anrop } = fakeWix(() => ({ product: { revision: "3" } }), [annanSida("Testbord, i ek | Fyndplats", "Ett testbord i ek – 40 × 30 cm")]);
      const u = await stegText(plan(), wix, false);
      expect(u.rader.map((r) => r.fel)).toEqual(["seoTitel står redan på 9f8e7d6c", "seoBesk står redan på 9f8e7d6c"]);
      expect(anrop.some((a) => a.metod === "PATCH")).toBe(false);
    });

    it("☠️ en titel på butikens ANDRA sida av svaret fälls också: markören följs, utan filter", async () => {
      const butik = [
        { ...annanSida("Stol A | Fyndplats", "Stol A."), id: "11111111-0000-4000-8000-000000000001" },
        { ...annanSida("Stol B | Fyndplats", "Stol B."), id: "22222222-0000-4000-8000-000000000002" },
        annanSida("Testbord i ek | Fyndplats"),
      ];
      const { wix, anrop } = fakeWix(() => ({ product: { revision: "3" } }), butik);
      const u = await stegText(plan(), wix, false);
      expect(u.ok).toBe(false);
      expect(u.avbrutet).toContain("1a2b3c4d: titeln står redan på 9f8e7d6c");
      // Två sidor av frågan, och sedan ingenting: ingen läsning och ingen skrivning.
      expect(anrop.map((a) => a.metod)).toEqual(["POST", "POST"]);
      expect(anrop[0].kropp).toEqual({ query: { filter: { visible: true }, cursorPaging: { limit: 100 } } });
      expect(anrop[1].kropp).toEqual({ query: { cursorPaging: { limit: 100, cursor: "m2" } } });
    });

    it("sidans egen publicerade titel hindrar inte en omskrivning", async () => {
      const egen = { ...annanSida("Testbord i ek | Fyndplats", "Ett testbord i ek, 40 × 30 cm."), id: "1a2b3c4d-0000-4000-8000-000000000001" };
      const { wix, anrop } = fakeWix((a) => (a.metod === "GET" ? { product: { revision: "7" } } : { product: { revision: "8" } }), [egen]);
      const u = await stegText(plan(), wix, false);
      expect(u.ok).toBe(true);
      expect(anrop.map((a) => a.metod)).toEqual(["POST", "GET", "PATCH"]);
    });

    it("kan butiken inte svara på frågan skrivs ingenting", async () => {
      const anrop: string[] = [];
      const wix: WixAnrop = async (metod) => {
        anrop.push(metod);
        if (metod === "POST") throw new Error("Wix 503: nere");
        return { product: { revision: "1" } };
      };
      await expect(stegText(plan(), wix, false)).rejects.toThrow("503");
      expect(anrop).toEqual(["POST"]);
    });

    it("valideraPlan: två produkter i samma plan får inte dela titel eller beskrivning", () => {
      const andra = produkt({ kort: "2b3c4d5e", pid: "2b3c4d5e-0000-4000-8000-000000000001", slug: "andra", sku: "FP-andra" });
      const v = valideraPlan(plan([produkt(), andra]));
      expect("fel" in v && v.fel).toEqual([
        "2b3c4d5e: seoTitel är densamma som hos 1a2b3c4d i planen",
        "2b3c4d5e: seoBesk är densamma som hos 1a2b3c4d i planen",
      ]);
      const egen = { ...andra, seoTitel: "Ett annat bord | Fyndplats", seoBesk: "Ett annat bord i ek." };
      expect("plan" in valideraPlan(plan([produkt(), egen]))).toBe(true);
    });
  });

  it("☠️ ett Wix-fel som citerar ett artikelnummer tvättas innan det lämnar steget", async () => {
    // Syntetiskt nummer. Planen kan inte bära formen, men ett felsvar kan citera
    // data vi aldrig skickade — och svaret går till en publik logg.
    const { wix } = fakeWix((a) =>
      a.metod === "GET" ? { product: { revision: "1" } } : new Error('Wix 400: {"sku":"FP-999-000Z00ZZ-alt"}'),
    );
    const u = await stegText(plan(), wix, false);
    expect(JSON.stringify(u)).not.toContain("999-000Z00ZZ");
    expect(u.rader[0].fel).toContain("‹REDIGERAT›");
  });
});

describe("ARTNR", () => {
  const GRINDAR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "tools", "polish-gates");

  it("☠️ är gatelibs ARTNR tecken för tecken — samma form som läcktestet kör", () => {
    const python = execFileSync(
      "python3",
      ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(GRINDAR)}); from gatelib import ARTNR; sys.stdout.write(ARTNR)`],
      { encoding: "utf-8" },
    );
    expect(ARTNR.source).toBe(python);
  });

  it("fäller varje form läcktestet fäller, även den formsvepet släpper", () => {
    // Syntetiska nummer, ett per form. `999-000CM` är hålet: formsvepet släpper
    // det som ett mått, men gatelib fäller det — och då ska rutten också göra det.
    for (const s of ["99Z-000Z00ZZ", "Z99-000Z00ZZ", "999-000Z00ZZ", "99Z-000", "999-000CM"]) {
      expect(artikelnummerformer(`ref ${s} här`)).toBe(1);
      expect(redigera(`ref ${s} här`)).toBe("ref ‹REDIGERAT› här");
    }
  });

  it("släpper spänning och effekt, som gatelib också gör", () => {
    expect(artikelnummerformer("220-240V, 850-1000W")).toBe(0);
  });

  it("☠️ fäller VEVOR:s form: 19 eller 22 tecken, versaler och siffror i ett", () => {
    // Syntetiska nummer i VEVOR:s två längder, aldrig riktiga.
    for (const s of ["TESTVEVOR0123456789", "TESTVEVORSKU0123456789"]) {
      expect(artikelnummerformer(`ref ${s} här`)).toBe(1);
      expect(redigera(`ref ${s} här`)).toBe("ref ‹REDIGERAT› här");
    }
  });

  it("släpper långa tal, ord utan siffra, gemener och andra längder", () => {
    // Ett ordernummer från AliExpress är bara siffror, en Wix-fil har gemener,
    // och kortens HTML bar koder på 17 och 20 tecken som inte är nummer.
    for (const s of ["1234567890123456789", "VERSALERUTANSIFFROR", "testvevor0123456789", "TESTVEVOR01234567", "TESTVEVOR01234567890"]) {
      expect(artikelnummerformer(`ref ${s} här`)).toBe(0);
    }
  });
});

describe("MODELLNR", () => {
  const GRINDAR = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "tools", "polish-gates");

  it("☠️ är gatelibs MODELLNR tecken för tecken", () => {
    const python = execFileSync(
      "python3",
      ["-c", `import sys; sys.path.insert(0, ${JSON.stringify(GRINDAR)}); from gatelib import MODELLNR; sys.stdout.write(MODELLNR)`],
      { encoding: "utf-8" },
    );
    expect(MODELLNR.source).toBe(python);
  });

  it("fäller VEVOR:s modellnummerrader och släpper vårt FP-nummer och en modell med ord", () => {
    for (const s of [
      '<li><p><span style="font-weight: 700">Artikelmodellnummer:</span> TEST-1</p></li>',
      "<li><p>Modell: TEST-2</p></li>",
      "<li><p>Artikelnummer: 12345</p></li>",
      "<li><p>Produktmodell: TEST-3</p></li>",
    ]) {
      expect(MODELLNR.test(s)).toBe(true);
    }
    for (const s of ["<li><p>Artikelnummer: FP-test-1</p></li>", "<li><p>Modell: Premium</p></li>", "Kompatibel bilmodell: Testbil"]) {
      expect(MODELLNR.test(s)).toBe(false);
    }
  });
});

describe("redigera", () => {
  it("byter bara artikelnummerformer och lämnar mått, spänningar och id orörda", () => {
    expect(redigera("ref 999-000Z00ZZ, höjd 150-190 cm, 230-240V")).toBe("ref ‹REDIGERAT›, höjd 150-190 cm, 230-240V");
    expect(redigera("1a2b3c4d-0000-4000-8000-000000000001")).toBe("1a2b3c4d-0000-4000-8000-000000000001");
  });
});

describe("stegMedia", () => {
  it("☠️ skriver ingenting när listan tappar en bild som ett färgval pekar på", async () => {
    // En sida med färgval — t.ex. en färgsammanslagen Aosom-sida — bär en
    // kopplad bild per val. Listan ersätter allt, så en tappad bild hade tagit
    // valets bild med sig.
    const val = { choicesSettings: { choices: [{ name: "Grå", linkedMedia: [{ id: "fil-gra" }] }] } };
    const { wix, anrop } = fakeWix(() => ({ product: { revision: "4", options: [val] } }));
    const u = await stegMedia(plan(), wix, false);
    expect(anrop.some((a) => a.metod === "PATCH")).toBe(false);
    expect(u.ok).toBe(false);
  });

  it("släpper igenom en lista som bär varje kopplad bild", async () => {
    const id = produkt().media[0].id;
    const val = { choicesSettings: { choices: [{ name: "Svart", linkedMedia: [{ id }] }] } };
    const { wix, anrop } = fakeWix((a) =>
      a.metod === "GET" ? { product: { revision: "4", options: [val] } } : { product: { revision: "5" } });
    await stegMedia(plan(), wix, false);
    expect(anrop.some((a) => a.metod === "PATCH")).toBe(true);
  });

  it("skriver bildlistan ensam, utan media.main", async () => {
    const { wix, anrop } = fakeWix((a) => (a.metod === "GET" ? { product: { revision: "4" } } : { product: { revision: "5" } }));
    await stegMedia(plan(), wix, false);
    const patch = anrop.find((a) => a.metod === "PATCH");
    expect(patch?.kropp).toEqual({
      product: { revision: "4", media: { itemsInfo: { items: produkt().media } } },
      fieldMask: { paths: ["media"] },
    });
  });
});

describe("stegKategorier", () => {
  it("ett okänt kategorinamn skriver ingenting alls", async () => {
    const { wix, anrop } = fakeWix(() => KATEGORIER);
    const u = await stegKategorier(plan([produkt({ kat: ["Hem & Inredning", "Finns inte"] })]), wix, false);
    expect(u.ok).toBe(false);
    expect(u.avbrutet).toMatch(/Finns inte/);
    expect(anrop.some((a) => a.sokvag.includes("add-items"))).toBe(false);
  });

  // Fyra ställdon låg bara i Verktyg & Maskiner till 2027-01-01.
  it("☠️ bara avdelningen stoppar planen, om den inte är undantagen med skäl", async () => {
    const { wix, anrop } = fakeWix(() => KATEGORIER);
    const bara = produkt({ kat: ["Hem & Inredning"] });
    const u = await stegKategorier(plan([bara]), wix, false);
    expect(u.ok).toBe(false);
    expect(u.avbrutet).toMatch(/bara avdelningen.*1a2b3c4d.*ingenting skrivet/i);
    expect(anrop.some((a) => a.sokvag.includes("add-items"))).toBe(false);
    const undantagen = { ...bara, katUndantag: [{ kat: "Hem & Inredning", skal: "provet: ingen underkategori passar" }] };
    expect((await stegKategorier(plan([undantagen]), fakeWix(() => KATEGORIER).wix, true)).ok).toBe(true);
  });

  // Runda S20: Verktyg & Hemmafix är upplöst. Wix behåller den som dold, så
  // namnet finns kvar i trädet, och varan hade hamnat i en sida ingen ser.
  it("☠️ en upplöst kategori stoppar planen när den är dold, och säger vart varan ska", async () => {
    const trad = (visible: boolean) => ({
      categories: [
        ...KATEGORIER.categories,
        { id: "kat-vm", name: "Verktyg & Maskiner" },
        { id: "kat-vh", name: "Verktyg & Hemmafix", visible, parentCategory: { id: "kat-vm" } },
      ],
    });
    const p = plan([produkt({ kat: ["Verktyg & Maskiner", "Verktyg & Hemmafix"] })]);
    const dold = fakeWix(() => trad(false));
    const u = await stegKategorier(p, dold.wix, true);
    expect(u.ok).toBe(false);
    expect(u.avbrutet).toMatch(/Verktyg & Hemmafix är upplöst: .*Elverktyg.*ingenting skrivet/);
    expect(dold.anrop.some((a) => a.sokvag.includes("add-items"))).toBe(false);
    // Före rundan är den synlig, och då går planen igenom som förut.
    expect((await stegKategorier(p, fakeWix(() => trad(true)).wix, true)).ok).toBe(true);
  });

  it("kopplar per kategori med Wix Stores app-id, och ALREADY_EXISTS räknas som kopplad", async () => {
    const andra = produkt({ kort: "2b3c4d5e", pid: "2b3c4d5e-0000-4000-8000-000000000001", slug: "andra", sku: "FP-andra", kat: ["Mattor", "Speglar"] });
    const { wix, anrop } = fakeWix((a) => {
      if (a.sokvag.endsWith("/query")) return KATEGORIER;
      if (a.sokvag.includes("kat-mattor")) {
        return {
          results: [
            { itemMetadata: { item: { catalogItemId: produkt().pid }, success: true } },
            // id saknas i raden — härleds ur originalIndex mot det vi skickade
            { itemMetadata: { originalIndex: 1, success: false, error: { code: "ALREADY_EXISTS" } } },
          ],
        };
      }
      return { results: [{ itemMetadata: { originalIndex: 0, success: true } }] };
    });
    const u = await stegKategorier(plan([produkt(), andra]), wix, false);
    expect(u.ok).toBe(true);
    expect(u.sammanfattning).toBe("3 av 3 rader kopplade");
    const mattor = anrop.find((a) => a.sokvag === "/categories/v1/bulk/categories/kat-mattor/add-items");
    expect(mattor?.kropp).toEqual({
      items: [
        { catalogItemId: produkt().pid, appId: WIX_STORES_APP_ID },
        { catalogItemId: andra.pid, appId: WIX_STORES_APP_ID },
      ],
      treeReference: { appNamespace: "@wix/stores" },
    });
    expect(u.rader.find((r) => r.kort === "2b3c4d5e" && r.kat === "Mattor")).toMatchObject({ ok: true, redan: true });
  });

  it("en rad utan utfall är ett fel, inte en tyst framgång", async () => {
    const { wix } = fakeWix((a) => (a.sokvag.endsWith("/query") ? KATEGORIER : { results: [] }));
    const u = await stegKategorier(plan(), wix, false);
    expect(u.ok).toBe(false);
    expect(u.rader[0]).toMatchObject({ ok: false, fel: "inget utfall för raden" });
  });
});

describe("stegSku", () => {
  const variant = {
    id: "2b3c4d5e-0000-4000-8000-000000000002",
    visible: true,
    sku: "FP-gammal-tysk-sku",
    choices: [],
    price: { actualPrice: { amount: "819" } },
    physicalProperties: {},
  };

  it("sätter bara sku, behåller resten av varianten och skickar visible och options i masken", async () => {
    const { wix, anrop } = fakeWix((a) =>
      a.metod === "GET"
        ? { product: { revision: "9", visible: true, options: [{ name: "Färg" }], variantsInfo: { variants: [variant] } } }
        : { product: { revision: "10" } },
    );
    const u = await stegSku(plan(), wix, false);
    expect(u.ok).toBe(true);
    expect(anrop[0].sokvag).toContain("fields=VARIANT_OPTION_CHOICE_NAMES");
    const patch = anrop.find((a) => a.metod === "PATCH");
    expect(patch?.kropp).toEqual({
      product: {
        revision: "9",
        visible: true,
        variantsInfo: { variants: [{ ...variant, sku: "FP-testbord-ek" }] },
        options: [{ name: "Färg" }],
      },
      fieldMask: { paths: ["variantsInfo", "visible", "options"] },
    });
    // Den gamla SKU:n kan bära leverantörens nummer och skrivs aldrig ut.
    expect(JSON.stringify(u)).not.toContain("FP-gammal-tysk-sku");
  });

  it("☠️ varukostnaden följer med: läsningen ber om den och PATCH:en bär den, men inte profit och marginal", async () => {
    const kostnad = { cost: { amount: "850.00", formattedAmount: "850,00 kr" } };
    const { wix, anrop } = fakeWix((a) => {
      if (a.metod !== "GET") return { product: { revision: "10" } };
      // Som Wix: kostnaden kommer bara med MERCHANT_DATA.
      const rd = a.sokvag.includes("MERCHANT_DATA") ? { revenueDetails: { ...kostnad, profit: { amount: "150.00" }, profitMargin: 15 } } : {};
      return { product: { revision: "9", visible: true, variantsInfo: { variants: [{ ...variant, ...rd }] } } };
    });
    const u = await stegSku(plan(), wix, false);
    expect(u.ok).toBe(true);
    expect(anrop[0].sokvag).toContain("fields=MERCHANT_DATA");
    const patch = anrop.find((a) => a.metod === "PATCH");
    const skickad = ((patch?.kropp as { product: { variantsInfo: { variants: Record<string, unknown>[] } } }).product.variantsInfo.variants[0]);
    expect(skickad.revenueDetails).toEqual(kostnad);
    expect(u.rader[0]).not.toHaveProperty("kostnad");
  });

  it("☠️ nekas kostnadsfältet skrivs SKU:n ändå, och raden säger att kostnaden inte följde med", async () => {
    const { wix, anrop } = fakeWix((a) => {
      if (a.sokvag.includes("MERCHANT_DATA")) return new Error('Wix 403: {"message":"NO_PERMISSION_TO_READ_MERCHANT_DATA"}');
      return a.metod === "GET"
        ? { product: { revision: "9", visible: true, variantsInfo: { variants: [variant] } } }
        : { product: { revision: "10" } };
    });
    const u = await stegSku(plan(), wix, false);
    expect(u.ok).toBe(true);
    expect(u.rader[0]).toMatchObject({ kostnad: expect.stringContaining("MERCHANT_DATA") });
    expect(anrop.some((a) => a.metod === "PATCH")).toBe(true);
  });

  it("☠️ en dold enda variant blir synlig, annars visar den publicerade sidan Slutsåld", async () => {
    const dold = { ...variant, visible: false };
    const { wix, anrop } = fakeWix((a) =>
      a.metod === "GET"
        ? { product: { revision: "4", visible: true, variantsInfo: { variants: [dold] } } }
        : { product: { revision: "5" } },
    );
    const u = await stegSku(plan(), wix, false);
    expect(u.ok).toBe(true);
    expect(u.rader[0]).toMatchObject({ variantSynligFore: false });
    const patch = anrop.find((a) => a.metod === "PATCH");
    expect(patch?.kropp).toEqual({
      product: {
        revision: "4",
        visible: true,
        variantsInfo: { variants: [{ ...variant, sku: "FP-testbord-ek", visible: true }] },
      },
      fieldMask: { paths: ["variantsInfo", "visible"] },
    });
  });

  it("vägrar flera varianter och ett variant-id som inte stämmer med planen", async () => {
    for (const variants of [[variant, { ...variant, id: "x" }], [{ ...variant, id: "3c4d5e6f-0000-4000-8000-000000000003" }]]) {
      const { wix, anrop } = fakeWix(() => ({ product: { revision: "1", visible: true, variantsInfo: { variants } } }));
      const u = await stegSku(plan(), wix, false);
      expect(u.ok).toBe(false);
      expect(anrop.some((a) => a.metod === "PATCH")).toBe(false);
    }
  });

  it("torrkörningen skriver ingenting", async () => {
    const { wix, anrop } = fakeWix(() => ({ product: { revision: "1", visible: true, variantsInfo: { variants: [variant] } } }));
    const u = await stegSku(plan(), wix, true);
    expect(u.ok).toBe(true);
    expect(anrop.some((a) => a.metod === "PATCH")).toBe(false);
  });

  it("☠️ en sammanslagen sida rörs inte alls — varje färg har redan sin SKU", async () => {
    const { wix, anrop } = fakeWix(() => {
      throw new Error("inget anrop väntat");
    });
    const u = await stegSku(plan([produkt({ sku: undefined, variantId: undefined, varianter: 2 })]), wix, false);
    expect(u.ok).toBe(true);
    expect(u.rader[0]).toMatchObject({ ok: true, hoppad: expect.stringContaining("sammanslagen") });
    expect(anrop).toEqual([]);
  });
});

describe("stegVerifiera", () => {
  function lagrad(over: Record<string, unknown> = {}) {
    const p = produkt();
    return {
      product: {
        revision: "12",
        name: p.namn,
        slug: p.slug,
        visible: true,
        plainDescription: HTML,
        seoData: {
          tags: [
            { type: "title", children: p.seoTitel },
            { type: "meta", props: { name: "description", content: p.seoBesk } },
          ],
          settings: { keywords: [] },
        },
        media: { itemsInfo: { items: p.media } },
        directCategoriesInfo: { categories: [{ id: "kat-mattor" }, { id: "all-products" }] },
        variantsInfo: {
          variants: [{ id: p.variantId, sku: p.sku, visible: true, price: { actualPrice: { amount: "819" } } }],
        },
        inventory: { availabilityStatus: "IN_STOCK" },
        ...over,
      },
    };
  }

  it("godkänner en produkt där allt stämmer", async () => {
    const { wix } = fakeWix((a) => (a.sokvag.endsWith("/query") ? KATEGORIER : lagrad()));
    const u = await stegVerifiera(plan(), wix);
    expect(u.ok).toBe(true);
    expect(u.rader[0]).toMatchObject({ ok: true, bilder: 2, kategorier: 2, pris: "819", lager: "IN_STOCK" });
  });

  it("ett saknat fält i projektionen är inte samma sak som tom text", async () => {
    const { wix } = fakeWix((a) => (a.sokvag.endsWith("/query") ? KATEGORIER : lagrad({ plainDescription: undefined })));
    const u = await stegVerifiera(plan(), wix);
    expect(u.rader[0]).toMatchObject({ ok: false, fel: expect.stringContaining("saknas i projektionen") });
  });

  it("namnger varje kontroll som faller", async () => {
    const p = produkt();
    const fel = lagrad({
      media: { itemsInfo: { items: [p.media[0], { ...p.media[1], altText: "Annan text" }] } },
      seoData: { tags: [{ type: "title", children: p.seoTitel }], settings: { keywords: [] } },
    });
    const { wix } = fakeWix((a) => (a.sokvag.endsWith("/query") ? KATEGORIER : fel));
    const u = await stegVerifiera(plan(), wix);
    expect(u.ok).toBe(false);
    expect(u.rader[0].fel).toBe("seo, media");
  });

  describe("sammanslagen sida", () => {
    const sammanslagen = produkt({ sku: undefined, variantId: undefined, varianter: 2 });
    const varianter = [
      { id: "v-1", sku: "FP-bord-ek", visible: true, price: { actualPrice: { amount: "819" } } },
      { id: "v-2", sku: "FP-bord-ek-vit", visible: true, price: { actualPrice: { amount: "859" } } },
    ];

    it("godkänner text och bilder utan att jämföra någon SKU", async () => {
      const { wix } = fakeWix((a) =>
        a.sokvag.endsWith("/query") ? KATEGORIER : lagrad({ variantsInfo: { variants: varianter } }),
      );
      const u = await stegVerifiera(plan([sammanslagen]), wix);
      expect(u.ok).toBe(true);
      expect(u.rader[0]).toMatchObject({ ok: true, varianter: 2, pris: null });
    });

    it("☠️ en variant som försvunnit eller blivit osynlig fäller", async () => {
      for (const [vs, vantat] of [
        [[varianter[0]], "varianter"],
        [[varianter[0], { ...varianter[1], visible: false }], "variantSynlig"],
      ] as const) {
        const { wix } = fakeWix((a) =>
          a.sokvag.endsWith("/query") ? KATEGORIER : lagrad({ variantsInfo: { variants: vs } }),
        );
        const u = await stegVerifiera(plan([sammanslagen]), wix);
        expect(u.ok).toBe(false);
        expect(u.rader[0].fel).toBe(vantat);
      }
    });
  });
});

describe("publiceringsspärren i text- och verifieringssteget (steg 7)", () => {
  const PID = "1a2b3c4d-0000-4000-8000-000000000001";
  const hindrad: Publiceringsplan = {
    hinder: new Map([[PID, "GPSR ej komplett (ingen manual)"]]),
    marke: new Map(),
    markesnamn: new Map(),
  };
  const medMarke: Publiceringsplan = {
    hinder: new Map(),
    marke: new Map([[PID, "marke-vevor"]]),
    markesnamn: new Map([[PID, "VEVOR"]]),
  };

  it("☠️ en hindrad produkt skrivs med visible: false och rapporteras som inte publicerad", async () => {
    const { wix, anrop } = fakeWix((a) => (a.metod === "GET" ? { product: { revision: "7", visible: false } } : { product: { revision: "8" } }));
    const u = await stegText(plan(), wix, false, hindrad);
    const patch = anrop.find((a) => a.metod === "PATCH");
    expect((patch?.kropp as { product: { visible: boolean } }).product.visible).toBe(false);
    expect(u.rader[0]).toMatchObject({ publicerad: false, hinder: "GPSR ej komplett (ingen manual)" });
  });

  it("torrkörningen säger att produkten inte publiceras", async () => {
    const { wix } = fakeWix(() => ({ product: { revision: "3", visible: false } }));
    const u = await stegText(plan(), wix, true, hindrad);
    expect(u.rader[0]).toMatchObject({ publiceras: false });
  });

  it("märket skrivs med id och står i fältmasken", async () => {
    const { wix, anrop } = fakeWix((a) => (a.metod === "GET" ? { product: { revision: "7", visible: false } } : { product: { revision: "8" } }));
    await stegText(plan(), wix, false, medMarke);
    const kropp = anrop.find((a) => a.metod === "PATCH")?.kropp as { product: Record<string, unknown>; fieldMask: { paths: string[] } };
    expect(kropp.product.brand).toEqual({ id: "marke-vevor" });
    expect(kropp.product.visible).toBe(true);
    expect(kropp.fieldMask.paths).toContain("brand");
  });

  function lagrad(over: Record<string, unknown> = {}) {
    const p = produkt();
    return {
      product: {
        revision: "12",
        name: p.namn,
        slug: p.slug,
        visible: true,
        plainDescription: HTML,
        seoData: {
          tags: [
            { type: "title", children: p.seoTitel },
            { type: "meta", props: { name: "description", content: p.seoBesk } },
          ],
          settings: { keywords: [] },
        },
        media: { itemsInfo: { items: p.media } },
        directCategoriesInfo: { categories: [{ id: "kat-mattor" }] },
        variantsInfo: { variants: [{ id: p.variantId, sku: p.sku, visible: true }] },
        ...over,
      },
    };
  }

  it("☠️ verifieringen fäller en hindrad produkt som ändå är synlig", async () => {
    const { wix } = fakeWix((a) => (a.sokvag.endsWith("/query") ? KATEGORIER : lagrad({ visible: true })));
    const u = await stegVerifiera(plan(), wix, hindrad);
    expect(u.rader[0]).toMatchObject({ ok: false, fel: expect.stringContaining("synlig") });
  });

  it("godkänner en hindrad produkt som är dold", async () => {
    const { wix } = fakeWix((a) => (a.sokvag.endsWith("/query") ? KATEGORIER : lagrad({ visible: false })));
    const u = await stegVerifiera(plan(), wix, hindrad);
    expect(u.rader[0]).toMatchObject({ ok: true, publicerad: false });
  });

  it("fäller ett märke som inte sitter, godkänner ett som gör det", async () => {
    const utan = fakeWix((a) => (a.sokvag.endsWith("/query") ? KATEGORIER : lagrad()));
    expect((await stegVerifiera(plan(), utan.wix, medMarke)).rader[0]).toMatchObject({ ok: false, fel: expect.stringContaining("marke") });
    const med = fakeWix((a) => (a.sokvag.endsWith("/query") ? KATEGORIER : lagrad({ brand: { id: "marke-vevor", name: "Vevor" } })));
    expect((await stegVerifiera(plan(), med.wix, medMarke)).rader[0]).toMatchObject({ ok: true });
  });
});
