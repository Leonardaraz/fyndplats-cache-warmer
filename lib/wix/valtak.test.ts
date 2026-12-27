import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  arValtakFullt,
  forkontrolleraValtak,
  noteraSkapadeVal,
  nollstallValtakCache,
  planeraValtak,
  ValtakFulltError,
  type ValtakOption,
} from "./valtak";
import type { WixCustomization } from "./prune-customizations";

function lista(name: string, val: string[], renderType = "TEXT_CHOICES", typ = "PRODUCT_OPTION"): WixCustomization {
  return {
    id: `${name}-${renderType}`,
    name,
    renderType,
    customizationType: typ,
    choiceCount: val.length,
    choices: val.map((n, i) => ({ choiceId: `${name}-${i}`, name: n })),
  };
}

/** En lista med `antal` påhittade mått och de namn som skickas med sist. */
function full(name: string, antal: number, extra: string[] = []): WixCustomization {
  const val = Array.from({ length: antal - extra.length }, (_, i) => `${i + 1} cm`);
  return lista(name, [...val, ...extra]);
}

const storlek = (val: string[]): ValtakOption => ({ name: "Storlek", renderType: "TEXT_CHOICES", choiceNames: val });

describe("planeraValtak", () => {
  // Morgonen 2026-12-11: "Storlek" på 999 av 1 000.
  it("Storlek på 999: två nya storlekar får inte plats, en ny får det", () => {
    const listor = [full("Storlek", 999)];
    expect(planeraValtak([storlek(["ny A", "ny B"])], listor)).toEqual([
      { name: "Storlek", renderType: "TEXT_CHOICES", befintliga: 999, nya: 2, tak: 1000 },
    ]);
    expect(planeraValtak([storlek(["ny A"])], listor)).toEqual([]);
  });

  it("ett val som redan finns i listan tar ingen ny plats", () => {
    const listor = [full("Storlek", 1000, ["120 × 60 cm"])];
    expect(planeraValtak([storlek(["120 × 60 cm"])], listor)).toEqual([]);
    expect(planeraValtak([storlek(["120 × 60 cm", "ny"])], listor)).toHaveLength(1);
  });

  it("jämför namnen exakt: '120 x 60 cm' är ett nytt val bredvid '120 × 60 cm'", () => {
    const listor = [full("Storlek", 1000, ["120 × 60 cm"])];
    const brister = planeraValtak([storlek(["120 x 60 cm"])], listor);
    expect(brister).toEqual([{ name: "Storlek", renderType: "TEXT_CHOICES", befintliga: 1000, nya: 1, tak: 1000 }]);
  });

  it("samma val två gånger på produkten räknas en gång", () => {
    expect(planeraValtak([storlek(["ny", "ny"])], [full("Storlek", 999)])).toEqual([]);
  });

  it("Färg som text och Färg som färgruta är två olika listor", () => {
    const listor = [full("Färg", 1000), lista("Färg", ["Svart"], "SWATCH_CHOICES")];
    const swatch: ValtakOption = { name: "Färg", renderType: "SWATCH_CHOICES", choiceNames: ["Röd", "Blå"] };
    expect(planeraValtak([swatch], listor)).toEqual([]);
    const text: ValtakOption = { name: "Färg", renderType: "TEXT_CHOICES", choiceNames: ["Röd"] };
    expect(planeraValtak([text], listor)).toHaveLength(1);
  });

  it("en option utan lista blir en ny lista och får plats", () => {
    expect(planeraValtak([{ name: "Mått", renderType: "TEXT_CHOICES", choiceNames: ["1", "2"] }], [full("Storlek", 1000)])).toEqual([]);
  });

  it("namnet trimmas som i customization-identity: ' Storlek ' är samma lista", () => {
    const o: ValtakOption = { name: " Storlek ", renderType: "TEXT_CHOICES", choiceNames: ["ny A", "ny B"] };
    expect(planeraValtak([o], [full("Storlek", 999)])).toHaveLength(1);
  });

  it("modifierare räknas inte som option-listor", () => {
    expect(planeraValtak([storlek(["ny"])], [lista("Storlek", Array.from({ length: 1000 }, (_, i) => `${i}`), "TEXT_CHOICES", "MODIFIER")])).toEqual([]);
  });

  it("bara listan som inte räcker rapporteras när produkten har två options", () => {
    const listor = [full("Storlek", 999), full("Färg", 10)];
    const brister = planeraValtak(
      [storlek(["ny A", "ny B"]), { name: "Färg", renderType: "TEXT_CHOICES", choiceNames: ["Röd"] }],
      listor,
    );
    expect(brister.map((b) => b.name)).toEqual(["Storlek"]);
  });

  it("en lista utan läsbara val räknar alla produktens val som nya (hellre för många)", () => {
    const utanVal: WixCustomization = { id: "s", name: "Storlek", renderType: "TEXT_CHOICES", customizationType: "PRODUCT_OPTION", choiceCount: 999 };
    expect(planeraValtak([storlek(["finns kanske"])], [utanVal])).toEqual([]);
    expect(planeraValtak([storlek(["a", "b"])], [utanVal])).toHaveLength(1);
  });
});

describe("forkontrolleraValtak", () => {
  beforeEach(() => {
    nollstallValtakCache();
    vi.restoreAllMocks();
  });

  it("kastar ValtakFulltError med listnamn och antal, aldrig valens namn", async () => {
    const hamta = vi.fn().mockResolvedValue([full("Storlek", 999)]);
    const err = await forkontrolleraValtak([storlek(["hemligt mått A", "hemligt mått B"])], { hamta }).catch((e) => e);
    expect(err).toBeInstanceOf(ValtakFulltError);
    expect(arValtakFullt(err)).toBe(true);
    expect(err.message).toContain('"Storlek" har 999 av 1000 val och produkten behöver 2 nya');
    expect(err.message).toContain("innan bilderna laddas upp");
    expect(err.message).not.toContain("hemligt");
  });

  it("släpper igenom produkten när den får plats", async () => {
    const hamta = vi.fn().mockResolvedValue([full("Storlek", 913)]);
    await expect(forkontrolleraValtak([storlek(["a", "b", "c"])], { hamta })).resolves.toBeUndefined();
  });

  it("fäller aldrig importen själv: går listorna inte att läsa skapas produkten utan kontroll", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const hamta = vi.fn().mockRejectedValue(new Error("Wix customizations/query misslyckades (429)"));
    await expect(forkontrolleraValtak([storlek(["a", "b"])], { hamta })).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("utan förkontroll"));
  });

  it("en produkt utan options läser inga listor", async () => {
    const hamta = vi.fn();
    await forkontrolleraValtak([], { hamta });
    expect(hamta).not.toHaveBeenCalled();
  });

  it("läser listorna en gång per tio minuter", async () => {
    const hamta = vi.fn().mockResolvedValue([full("Storlek", 10)]);
    let tid = 1_000_000;
    const nu = () => tid;
    await forkontrolleraValtak([storlek(["a"])], { hamta, nu });
    tid += 9 * 60_000;
    await forkontrolleraValtak([storlek(["b"])], { hamta, nu });
    expect(hamta).toHaveBeenCalledTimes(1);
    tid += 2 * 60_000;
    await forkontrolleraValtak([storlek(["c"])], { hamta, nu });
    expect(hamta).toHaveBeenCalledTimes(2);
  });

  it("en skapad produkts nya val räknas av nästa produkt i samma körning", async () => {
    const hamta = vi.fn().mockResolvedValue([full("Storlek", 997)]);
    const forsta = storlek(["ny A", "ny B"]);
    await forkontrolleraValtak([forsta], { hamta });
    noteraSkapadeVal([forsta]);
    // 997 + 2 = 999: en ny till får plats, två gör det inte.
    await expect(forkontrolleraValtak([storlek(["ny C"])], { hamta })).resolves.toBeUndefined();
    noteraSkapadeVal([storlek(["ny C"])]);
    await expect(forkontrolleraValtak([storlek(["ny D"])], { hamta })).rejects.toBeInstanceOf(ValtakFulltError);
    // Ett val som redan lagts in tar ingen ny plats.
    await expect(forkontrolleraValtak([storlek(["ny A"])], { hamta })).resolves.toBeUndefined();
    expect(hamta).toHaveBeenCalledTimes(1);
  });

  it("noteraSkapadeVal skapar en ny lista i minnet för en option som inte fanns", async () => {
    const hamta = vi.fn().mockResolvedValue([]);
    const matt: ValtakOption = { name: "Mått", renderType: "TEXT_CHOICES", choiceNames: Array.from({ length: 999 }, (_, i) => `${i}`) };
    await forkontrolleraValtak([matt], { hamta });
    noteraSkapadeVal([matt]);
    await expect(
      forkontrolleraValtak([{ name: "Mått", renderType: "TEXT_CHOICES", choiceNames: ["x", "y"] }], { hamta }),
    ).rejects.toBeInstanceOf(ValtakFulltError);
  });

  it("noteraSkapadeVal utan cache gör ingenting", () => {
    expect(() => noteraSkapadeVal([storlek(["a"])])).not.toThrow();
  });
});
