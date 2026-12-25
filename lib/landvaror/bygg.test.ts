import { describe, expect, it } from "vitest";
import type { Svenskvara } from "./bilder";
import { adressAv, bygg } from "./bygg";
import { lasMarkup } from "./markup";
import { ordbok, oversatt } from "./oversatt";
import { tabell } from "./tabell";

const BOK = ordbok("mått=mål material=materiale stål=stål färg=farve svart=sort vit=hvid vikt=vægt max=maks. belastning cm kg montering=samling krävs=kræves x");
const VARA: Svenskvara = {
  id: "11111111-2222-4333-8444-555555555555",
  slug: "hylla-i-stal",
  plainDescription:
    "<p>En hylla.</p><h2>Tekniska specifikationer</h2><ul><li><p><b>Mått:</b> 80 × 30 × 180 cm</p></li><li><p><b>Material:</b> stål</p></li><li><p><b>Max belastning:</b> 90 kg</p></li><li><p><b>Leverantörsord:</b> något okänt</p></li></ul>",
  media: { itemsInfo: { items: [{ image: { id: "x_aaaaaa~mv2.jpg", width: 900, height: 900 } }, { image: { id: "x_bbbbbb~mv2.jpg", width: 900, height: 900, altText: "Ett kort med mått" } }] } },
  options: [{ id: "o1", name: "Färg", choicesSettings: { choices: [{ choiceId: "c1", name: "Svart", linkedMedia: [{ id: "x_aaaaaa~mv2.jpg" }] }, { choiceId: "c2", name: "Vit" }] } }],
  variantsInfo: { variants: [{ id: "v1", choices: [{ optionChoiceIds: { optionId: "o1", choiceId: "c1" } }] }, { id: "v2", visible: false, choices: [{ optionChoiceIds: { optionId: "o1", choiceId: "c2" } }] }] },
};
const TEXT = `#11111111
N Reol i stål med fem hylder, 80 × 180 cm
I Reol i stål med fem hylder til garage og kælder. Den er 80 × 30 cm, 180 cm høj og bærer 90 kg.
- Fem hylder: Plads til det hele.
- Kan ikke vælte: Beslag til væggen medfølger.
k Fastgør reolen til væggen.`;

describe("bygg", () => {
  const { rad, varn } = bygg(TEXT, VARA, BOK, ["garagereoler", 7], new Set(["*"]));

  it("tar med den svenska varans film, utan att räkna den som en bild", () => {
    const film = { id: "x_film", video: { id: "x_film", resolutions: [{ url: "https://video.wixstatic.com/video/x_film/720p/mp4/file.mp4", format: "mp4", width: 1280, height: 720 }] } };
    const med = { ...VARA, media: { itemsInfo: { items: [...VARA.media!.itemsInfo!.items!, film] } } };
    const r = bygg(TEXT, med, BOK, ["garagereoler", 7], new Set(["*"])).rad;
    expect(r.video).toEqual({ id: "x_film", b: 1280, h: 720, sek: 0, filer: [{ url: film.video.resolutions[0].url, b: 1280, h: 720 }] });
    expect(r.bilder).toEqual(rad.bilder);
    expect(rad).not.toHaveProperty("video");
  });

  it("ger en rad med landets text och den svenska varans id", () => {
    expect(rad).toMatchObject({ _id: VARA.id, svenskAdress: "hylla-i-stal", aktiv: true, kategori: "garagereoler", ordning: 7, adress: "reol-i-staal-med-fem-hylder-80-x-180-cm" });
    expect(rad.text.stycken).toHaveLength(2);
    expect(rad.text.sakerhet).toContain("Fastgør reolen til væggen.");
  });

  it("översätter tabellen och lämnar bort rader med okända ord", () => {
    expect(rad.text.mal).toContainEqual(["Materiale", "Stål"]);
    expect(rad.text.mal.flat().join(" ")).not.toMatch(/okänt|Leverantörsord/);
    expect(varn.join(" ")).toMatch(/tabellrad utan ord/);
  });

  it("tar inte med bilder som är kort med svensk text", () => {
    expect(rad.bilder.map((b) => b.id)).toEqual(["x_aaaaaa~mv2.jpg"]);
    expect(rad.kortbilder).toHaveLength(1);
  });

  it("behåller bilderna när ordet i filnamnet är varans eget, så att ingen vara blir utan bild", () => {
    const bild = (n: string, altText = "") => ({ image: { id: `x_${n}~mv2.jpg`, width: 900, height: 900, filename: `vaska-for-graderade-kort-${n}.jpg`, altText } });
    const media = { itemsInfo: { items: [bild("cccccc"), bild("dddddd"), bild("eeeeee", "Faktakort med mått")] } };
    const ut = bygg(TEXT, { ...VARA, media }, BOK, ["garagereoler", 7], new Set(["*"]));
    expect(ut.rad.bilder.map((b) => b.id)).toEqual(["x_cccccc~mv2.jpg", "x_dddddd~mv2.jpg"]);
  });

  it("översätter valen och hoppar över dolda varianter", () => {
    expect(rad.val).toEqual([{ namn: "Farve", varden: [{ namn: "Sort", bilder: [0] }, { namn: "Hvid" }] }]);
    expect(rad.varianter).toEqual([{ id: "v1", val: ["Sort"] }]);
    expect(rad.farver).toEqual(["sort", "hvid"]);
  });

  it("översätter vad valet heter, också när det inte är färg eller storlek", () => {
    const heter = (name: string) => {
      const vara = { ...VARA, options: [{ ...VARA.options![0], name }] };
      return bygg(TEXT, vara, ordbok("längd=længde svart=sort vit=hvid"), ["garagereoler", 7], new Set()).rad.val[0].namn;
    };
    expect(["Längd", "Mått", "Kvantitet"].map(heter)).toEqual(["Længde", "Størrelse", "Antal"]);
  });

  it("ger alltid en titel, också när namnet är långt", () => {
    const langt = TEXT.replace(/^N .*$/m, "N Reol i galvaniseret stål med fem hylder til garage og kælder, 80 × 180 cm");
    const titel = bygg(langt, VARA, BOK, ["garagereoler", 7], new Set()).rad.titel;
    expect(titel.length).toBeGreaterThan(10);
    expect(titel.length).toBeLessThanOrEqual(54);
    const ordet = bygg(TEXT.replace(/^N .*$/m, "N Hylde i galvaniseret og pulverlakeret stål til garagen eller kælderen"), VARA, BOK, ["x", 1], new Set()).rad.titel;
    expect(ordet).toBe("Hylde i galvaniseret og pulverlakeret stål til garagen");
  });

  it("vägrar en text utan ingress", () => {
    expect(() => bygg("#11111111\nN Reol", VARA, BOK, ["x", 1], new Set())).toThrow(/ingress/);
  });
});

describe("delarna", () => {
  it("oversatt säger vilka ord som saknas", () => {
    expect(oversatt("Svart stål", BOK)).toEqual({ da: "sort stål", saknas: [] });
    expect(oversatt("Svart plåt", BOK).saknas).toEqual(["plåt"]);
  });
  it("fraser går före ord", () => {
    expect(oversatt("med galler", ordbok("med=med med_galler=med_rist")).da).toBe("med rist");
  });
  it("tabell delar en rad med flera uppgifter", () => {
    expect(tabell("<h2>Specifikationer</h2><ul><li>Mått: 10 cm. Vikt: 2 kg.</li></ul>")).toEqual([["Mått", "10 cm"], ["Vikt", "2 kg"]]);
  });
  it("lasMarkup säger ifrån om en okänd rad", () => {
    expect(() => lasMarkup("#x\nÅ fel")).toThrow(/okänd rad/);
  });
  it("adressAv klarar danska bokstäver", () => {
    expect(adressAv("Højbed på 1 m² & låg")).toBe("hoejbed-paa-1-m2-og-laag");
  });
});
