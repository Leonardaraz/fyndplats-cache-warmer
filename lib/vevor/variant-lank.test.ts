import { describe, it, expect, vi } from "vitest";
import { lankaVevorVarianter, type Artikelsida } from "./variant-lank";
import type { LankbarRad } from "../aosom/variant-lank";

const HUVUD = "https://eur.vevor.com/exempel-c_1/vevor-exempel-1-st-p_000000000001?lang=sv&currency=SEK";
const FYRA = "/exempel-c_1/vevor-exempel-4-pack-p_000000000002";

const sidor = (r: Record<string, Artikelsida>) => async () => new Map(Object.entries(r));
const rad = (r: LankbarRad): LankbarRad => r;

describe("lankaVevorVarianter", () => {
  it("byter till variantens egen VEVOR-adress när kunden köpte en annan artikel än huvudartikeln", async () => {
    const hamta = vi.fn(sidor({ B2: { sokvag: FYRA, borta: false } }));
    const [r] = await lankaVevorVarianter([rad({ artikelnummer: "B2", huvudartikel: "A1", kallUrl: HUVUD })], hamta);
    expect(r.kallUrl).toBe(`https://eur.vevor.com${FYRA}?lang=sv&currency=SEK`);
    expect(r.varning).toBeUndefined();
    expect(hamta).toHaveBeenCalledWith(["B2"]);
  });

  it("hämtar inte avläsningarna när raden redan är huvudartikeln eller saknar huvudartikel", async () => {
    const hamta = vi.fn(sidor({}));
    const rader = [
      { artikelnummer: "A1", huvudartikel: "A1", kallUrl: HUVUD },
      { artikelnummer: "X", kallUrl: null },
    ];
    expect(await lankaVevorVarianter(rader, hamta)).toBe(rader);
    expect(hamta).not.toHaveBeenCalled();
  });

  it("jämför artikelnumret utan hänsyn till versaler", async () => {
    const [r] = await lankaVevorVarianter(
      [rad({ artikelnummer: "b2", huvudartikel: "a1", kallUrl: HUVUD })],
      sidor({ B2: { sokvag: FYRA, borta: false } }),
    );
    expect(r.kallUrl).toContain("p_000000000002");
  });

  it("hämtar en gång för flera rader, och bara de artiklar som behövs", async () => {
    const hamta = vi.fn(sidor({ B2: { sokvag: FYRA, borta: false }, C3: { sokvag: "/x/y-p_0123456789", borta: false } }));
    const ut = await lankaVevorVarianter(
      [
        { artikelnummer: "B2", huvudartikel: "A1", kallUrl: HUVUD },
        { artikelnummer: "A1", huvudartikel: "A1", kallUrl: HUVUD },
        { artikelnummer: "C3", huvudartikel: "A1", kallUrl: HUVUD },
        { artikelnummer: "B2", huvudartikel: "A1", kallUrl: HUVUD },
      ],
      hamta,
    );
    expect(hamta).toHaveBeenCalledTimes(1);
    expect(hamta).toHaveBeenCalledWith(["B2", "C3"]);
    expect(ut.map((r) => r.kallUrl)).toEqual([
      `https://eur.vevor.com${FYRA}?lang=sv&currency=SEK`,
      HUVUD,
      "https://eur.vevor.com/x/y-p_0123456789?lang=sv&currency=SEK",
      `https://eur.vevor.com${FYRA}?lang=sv&currency=SEK`,
    ]);
  });

  it("varnar och behåller huvudsidan när artikeln saknas bland avläsningarna", async () => {
    const [r] = await lankaVevorVarianter([rad({ artikelnummer: "B2", huvudartikel: "A1", kallUrl: HUVUD })], sidor({}));
    expect(r.kallUrl).toBe(HUVUD);
    expect(r.varning).toMatch(/Välj varianten med artikelnummer B2/);
    expect(r.varning).toMatch(/VEVOR-avläsningarna/);
    expect(r.varning).not.toMatch(/Aosom/);
  });

  it("varnar när avläsningarna inte går att hämta, och behåller en tidigare varning", async () => {
    const [r] = await lankaVevorVarianter(
      [{ artikelnummer: "B2", huvudartikel: "A1", kallUrl: HUVUD, varning: "Tidigare." }],
      async () => {
        throw new Error("503");
      },
    );
    expect(r.kallUrl).toBe(HUVUD);
    expect(r.varning).toMatch(/^Tidigare\. Länken öppnar produktens huvudsida \(VEVOR-avläsningarna gick inte att hämta\)/);
  });

  it("ger länken men varnar när artikeln står som borta", async () => {
    const [r] = await lankaVevorVarianter(
      [rad({ artikelnummer: "B2", huvudartikel: "A1", kallUrl: HUVUD })],
      sidor({ B2: { sokvag: FYRA, borta: true } }),
    );
    expect(r.kallUrl).toContain("p_000000000002");
    expect(r.varning).toMatch(/borta hos VEVOR/);
  });
});
