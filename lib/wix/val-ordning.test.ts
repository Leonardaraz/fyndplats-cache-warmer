import { describe, expect, it } from "vitest";
import { iStorleksordning, ordnaEfterStorlek, ordnadeIndex, storleksnyckel } from "./val-ordning";

const ordna = (axel: string, namn: string[]) => ordnaEfterStorlek(axel, namn, (x) => x);

describe("storleksnyckel", () => {
  it("läser längder i mm, cm, m, tum och fot som mm", () => {
    expect(storleksnyckel("3352 mm")).toEqual({ kategori: "langd", matt: [3352] });
    expect(storleksnyckel("45,7 cm")).toEqual({ kategori: "langd", matt: [457] });
    expect(storleksnyckel("0,6 m")).toEqual({ kategori: "langd", matt: [600] });
    expect(storleksnyckel("14 tum")?.kategori).toBe("langd");
    expect(storleksnyckel("14 tum")?.matt[0]).toBeCloseTo(355.6);
    expect(storleksnyckel("10 fötter")?.matt[0]).toBeCloseTo(3048);
    expect(storleksnyckel("7 fot")?.matt[0]).toBeCloseTo(2133.6);
  });

  it("läser mått med två och tre led", () => {
    expect(storleksnyckel("2,44 x 3,05 m")).toEqual({ kategori: "langd", matt: [2440, 3050] });
    expect(storleksnyckel("60 × 80 cm")).toEqual({ kategori: "langd", matt: [600, 800] });
    expect(storleksnyckel("112x112x184 cm")).toEqual({ kategori: "langd", matt: [1120, 1120, 1840] });
  });

  it("tar det metriska måttet när värdet står i både tum och mm", () => {
    expect(storleksnyckel("4 tum / 100 mm")).toEqual({ kategori: "langd", matt: [100] });
    expect(storleksnyckel("139,27 tum/1000 mm")).toEqual({ kategori: "langd", matt: [1000] });
    expect(storleksnyckel("52 x 34,3 x 7,3 tum / 1320 x 870 x 185 mm")).toEqual({ kategori: "langd", matt: [1320, 870, 185] });
    expect(storleksnyckel("18x12x14 tum (≈46 × 30 × 36 cm)")).toEqual({ kategori: "langd", matt: [460, 300, 360] });
  });

  it("läser antal och rackenheter", () => {
    expect(storleksnyckel("100 st")).toEqual({ kategori: "antal", matt: [100] });
    expect(storleksnyckel("6-pack")).toEqual({ kategori: "antal", matt: [6] });
    expect(storleksnyckel("2 pack")).toEqual({ kategori: "antal", matt: [2] });
    expect(storleksnyckel("4 kärl")).toEqual({ kategori: "antal", matt: [4] });
    expect(storleksnyckel("Set med 60 delar")).toEqual({ kategori: "antal", matt: [60] });
    expect(storleksnyckel("56-delars set")).toEqual({ kategori: "antal", matt: [56] });
    expect(storleksnyckel("1 förpackning")).toEqual({ kategori: "antal", matt: [1] });
    expect(storleksnyckel("10 nivåer")).toEqual({ kategori: "antal", matt: [10] });
    expect(storleksnyckel("15U")).toEqual({ kategori: "rack", matt: [15] });
  });

  it("vägrar allt som inte går att läsa säkert", () => {
    for (const namn of [
      "15 och 30 cm",
      "25, 32 och 58 mm, 300 delar",
      "4 par, 1–4 kg",
      "16,4 fot (sidostolpe)",
      "25x76x213 cm (Ny)",
      "350x250x73 mm (Orange)",
      "Metall 40 tum",
      "Rund 12 fot",
      "12 V – 2000 W",
      "PWM 10A-regulator",
      "Pro-9 nivåer/45 poddar",
      "153 st Marble Run Set",
      "4 st - H71 x B20 tum",
      "70-80",
      "2300LM",
      "Svart",
      "",
      "3 meter",
    ]) {
      expect(storleksnyckel(namn), namn).toBeNull();
    }
  });

  it("vägrar två olika metriska mått och mått med olika många led", () => {
    expect(storleksnyckel("100 mm / 200 mm")).toBeNull();
    expect(storleksnyckel("4 tum / 100 x 50 mm")).toBeNull();
    expect(storleksnyckel("4 tum / 6 tum")).toBeNull();
  });
});

describe("ordnaEfterStorlek: sidorna som stod fel 2026-12-09", () => {
  const fall: [string, string[], string[]][] = [
    ["Längd", ["1200 mm", "1000 mm", "800 mm"], ["800 mm", "1000 mm", "1200 mm"]],
    ["Förpackning", ["100 st", "50 st", "30 st"], ["30 st", "50 st", "100 st"]],
    ["Förpackning", ["6-pack", "10-pack", "2-pack"], ["2-pack", "6-pack", "10-pack"]],
    ["Storlek", ["3352 mm", "3048 mm", "2286 mm"], ["2286 mm", "3048 mm", "3352 mm"]],
    ["Storlek", ["58 mm", "25 mm", "32 mm"], ["25 mm", "32 mm", "58 mm"]],
    ["Storlek", ["15U", "12U"], ["12U", "15U"]],
    ["Storlek", ["4 kärl", "1 kärl"], ["1 kärl", "4 kärl"]],
    ["Längd", ["19,81 m", "30,48 m", "6,1 m"], ["6,1 m", "19,81 m", "30,48 m"]],
    [
      "Längd",
      ["0,6 m", "0,9 m", "1,2 m", "1,52 m", "2,12 m", "3 m", "3,3 m", "3,96 m", "2,4 m", "2,7 m"],
      ["0,6 m", "0,9 m", "1,2 m", "1,52 m", "2,12 m", "2,4 m", "2,7 m", "3 m", "3,3 m", "3,96 m"],
    ],
    [
      "Längd",
      ["203,2 mm", "101,6 mm", "152,4 mm", "304,8 mm", "1016 mm"],
      ["101,6 mm", "152,4 mm", "203,2 mm", "304,8 mm", "1016 mm"],
    ],
    ["Längd", ["120 cm", "140 cm", "160 cm", "100 cm"], ["100 cm", "120 cm", "140 cm", "160 cm"]],
    [
      "Slaglängd",
      ["4 tum / 100 mm", "6 tum / 150 mm", "16 tum / 400 mm", "18 tum / 450 mm", "12 tum / 300 mm"],
      ["4 tum / 100 mm", "6 tum / 150 mm", "12 tum / 300 mm", "16 tum / 400 mm", "18 tum / 450 mm"],
    ],
    ["Storlek", ["6,6 × 8,2 fot", "4,6 × 6,6 fot"], ["4,6 × 6,6 fot", "6,6 × 8,2 fot"]],
    [
      "Storlek",
      ["2,44 x 3,05 m", "1,52 x 2,13 m", "2,74 x 3,66 m", "0,91 x 1,52 m"],
      ["0,91 x 1,52 m", "1,52 x 2,13 m", "2,44 x 3,05 m", "2,74 x 3,66 m"],
    ],
    ["Storlek", ["350 × 200 cm", "245 × 200 cm"], ["245 × 200 cm", "350 × 200 cm"]],
    ["Storlek", ["60 × 80 cm", "50 × 70 cm", "70 × 100 cm"], ["50 × 70 cm", "60 × 80 cm", "70 × 100 cm"]],
  ];
  for (const [axel, fore, efter] of fall) {
    it(`${axel}: ${fore.join(", ")}`, () => {
      expect(ordna(axel, fore)).toEqual(efter);
      expect(iStorleksordning(axel, fore)).toBe(false);
      expect(iStorleksordning(axel, efter)).toBe(true);
    });
  }
});

describe("ordnaEfterStorlek: rätt ordning lämnas orörd", () => {
  it("två mått där det ena är längre och det andra bredare behåller sin ordning", () => {
    for (const v of [
      ["50 × 70 cm", "60 × 90 cm", "50 × 110 cm"],
      ["50 × 70 cm", "50 × 110 cm", "60 × 90 cm"],
      ["7 × 8 m", "6 × 10 m", "8 × 10 m"],
      ["24 x 12 tum (≈61 × 30 cm)", "30 x 12 tum (≈76 × 30 cm)", "24 x 18 tum (≈61 × 46 cm)", "30 x 18 tum (≈76 × 46 cm)"],
    ]) {
      expect(ordna("Storlek", v)).toEqual(v);
      expect(iStorleksordning("Storlek", v)).toBe(true);
    }
  });

  it("☠️ nästan lika volym är ingen anledning att flytta (katalogen 2026-12-09)", () => {
    // Volymerna skiljer en och två procent; ytan och volymen hade bytt plats på dem.
    for (const v of [
      ["1212x610x838 mm", "1372x737x878 mm", "1400x726x864 mm", "1400x745x880 mm"],
      ["674x540x796 mm", "696x510x800 mm"],
      ["40 × 100 cm", "60 × 100 cm", "40 × 150 cm"],
      ["40x40x160 cm", "60x60x180 cm", "80x80x180 cm", "100x100x200 cm", "120x60x180 cm", "120x120x200 cm", "150x150x200 cm"],
    ]) {
      expect(ordna("Storlek", v)).toEqual(v);
    }
  });

  it("☠️ hundburen: 27x10x10 tum är smalare men längre, och står kvar som tvåa", () => {
    const v = [
      "18x12x14 tum (≈46 × 30 × 36 cm)",
      "27x10x10 tum (≈69 × 25 × 25 cm)",
      "24x12x14 tum (≈61 × 30 × 36 cm)",
      "24x18x18 tum (≈61 × 46 × 46 cm)",
      "36x24x24 tum (≈91 × 61 × 61 cm)",
      "48x18x18 tum (≈122 × 46 × 46 cm)",
    ];
    expect(ordna("Storlek", v)).toEqual(v);
  });

  it("ett val som är mindre i varje led flyttas fram, och resten ligger så nära som möjligt", () => {
    expect(ordna("Storlek", ["60 × 100 cm", "40 × 150 cm", "40 × 100 cm"])).toEqual(["40 × 100 cm", "60 × 100 cm", "40 × 150 cm"]);
    // Mattorna: fyra fel för alla (ett större i varje led före ett mindre).
    expect(ordna("Storlek", [
      "355,6 x 609,6 mm", "609,6 x 2438,4 mm", "762 x 1524 mm", "914,4 x 1371,6 mm", "914,4 x 1219,2 mm",
      "406,4 x 812,8 mm", "1016 x 1524 mm", "1371,6 x 1371,6 mm", "1219,2 x 1219,2 mm",
    ])).toEqual([
      "355,6 x 609,6 mm", "406,4 x 812,8 mm", "609,6 x 2438,4 mm", "762 x 1524 mm", "914,4 x 1219,2 mm",
      "914,4 x 1371,6 mm", "1016 x 1524 mm", "1219,2 x 1219,2 mm", "1371,6 x 1371,6 mm",
    ]);
  });

  it("resultatet är stabilt: en sorterad option sorteras till samma ordning igen", () => {
    const v = ["2,44 x 3,05 m", "1,52 x 2,13 m", "2,74 x 3,66 m", "0,91 x 1,52 m", "1,52 x 3,05 m"];
    const en = ordna("Storlek", v);
    expect(ordna("Storlek", en)).toEqual(en);
    expect(iStorleksordning("Storlek", en)).toBe(true);
  });

  it("blandade enheter jämförs i mm: 30 cm, 14, 16 och 18 tum står rätt", () => {
    const v = ["30 cm", "14 tum", "16 tum", "18 tum"];
    expect(ordna("Stödplattans längd", v)).toEqual(v);
  });

  it("tum och mm i samma värde: 100, 130 och 150 mm står rätt", () => {
    const v = ["100 mm", "5 tum / 130 mm", "150 mm"];
    expect(iStorleksordning("Storlek på biffar", v)).toBe(true);
    const w = ["920 x 700 x 185 mm", "52 x 34,3 x 7,3 tum / 1320 x 870 x 185 mm", "65,8 x 37,4 x 7,3 tum / 1670 x 950 x 185 mm"];
    expect(iStorleksordning("Storlek", w)).toBe(true);
  });

  it("lika storlek behåller sin inbördes ordning", () => {
    expect(ordna("Längd", ["2 m", "200 cm", "1 m"])).toEqual(["1 m", "2 m", "200 cm"]);
  });
});

describe("ordnaEfterStorlek: optioner som inte rörs", () => {
  it("färg- och mönsteraxlar sorteras aldrig", () => {
    expect(ordnadeIndex("Färg", ["100 st", "50 st"])).toBeNull();
    expect(ordnadeIndex("Color", ["2 m", "1 m"])).toBeNull();
    expect(ordnadeIndex("Mönster", ["2 m", "1 m"])).toBeNull();
  });

  it("ett enda oläsbart värde lämnar hela optionen orörd", () => {
    const v = ["61 cm", "15 och 30 cm"];
    expect(ordna("Storlek", v)).toEqual(v);
    const k = ["25, 32 och 58 mm, 300 delar", "32 och 58 mm, 200 delar"];
    expect(ordna("Förpackning", k)).toEqual(k);
    const m = ["Metall 50 tum", "Metall 40 tum"];
    expect(ordna("Modell", m)).toEqual(m);
  });

  it("mått och antal i samma option, eller olika många led, lämnas orörda", () => {
    expect(ordnadeIndex("Storlek", ["2 m", "4 st"])).toBeNull();
    expect(ordnadeIndex("Storlek", ["2 x 3 m", "1 m"])).toBeNull();
    expect(ordnadeIndex("Storlek", ["2 x 3 x 1 m", "1 x 2 m"])).toBeNull();
  });

  it("färre än två val lämnas orörda", () => {
    expect(ordnadeIndex("Storlek", ["2 m"])).toBeNull();
    expect(ordnadeIndex("Storlek", [])).toBeNull();
  });

  it("hela objekt sorteras utan att något i dem ändras", () => {
    const val = [
      { name: "800 mm", linkedMedia: [{ id: "a" }], choiceId: "x1" },
      { name: "600 mm", linkedMedia: [{ id: "b" }], choiceId: "x2" },
    ];
    const ut = ordnaEfterStorlek("Längd", val, (c) => c.name);
    expect(ut).toEqual([val[1], val[0]]);
    expect(ut[0]).toBe(val[1]);
    expect(val[0].name).toBe("800 mm");
  });
});

describe("ordnadeIndex: egenskaper på slumpade mått", () => {
  // Ett fast frö: samma tusen listor varje körning.
  let fro = 20261209;
  const slump = (n: number) => {
    fro = (fro * 1103515245 + 12345) % 2147483648;
    return fro % n;
  };
  const stor = (namn: string) => storleksnyckel(namn)!.matt;
  const mindre = (a: number[], b: number[]) => a.every((x, i) => x <= b[i]) && a.some((x, i) => x < b[i]);

  it("samma val i ny ordning, aldrig ett större före ett mindre, och stabilt", () => {
    for (let varv = 0; varv < 1000; varv++) {
      const led = 1 + slump(3);
      const antal = 2 + slump(7);
      const namn = [...new Set(Array.from({ length: antal }, () =>
        `${Array.from({ length: led }, () => 10 * (1 + slump(6))).join(" x ")} cm`))];
      if (namn.length < 2) continue;
      const idx = ordnadeIndex("Storlek", namn)!;
      expect([...idx].sort((a, b) => a - b)).toEqual(namn.map((_, i) => i));
      const ut = idx.map((i) => namn[i]);
      for (let i = 0; i < ut.length; i++) {
        for (let j = i + 1; j < ut.length; j++) expect(mindre(stor(ut[j]), stor(ut[i]))).toBe(false);
      }
      expect(ordnadeIndex("Storlek", ut)).toEqual(ut.map((_, i) => i));
    }
  });
});
