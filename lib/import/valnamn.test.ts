import { describe, expect, it } from "vitest";
import { arDiameter, arMattMedFleraLed, arVikt, arVolym, valnamnEfterSort, valnamnFor } from "./valnamn";

describe("arMattMedFleraLed", () => {
  it.each([
    "120 × 60 cm",
    "120x60cm",
    "80 x 30 x 1,38 tum / 2035 x 765 x 35 mm",
    "1220 × 915 mm",
    "Ø38 × 90 cm",
    '47" x 23"',
    "2,5 x 3 m",
  ])("%s är ett mått med flera led", (v) => {
    expect(arMattMedFleraLed(v)).toBe(true);
  });

  it.each([
    "75 mm",
    "120 × 60",
    "S (120 × 60 cm)",
    "XL (120 × 60 cm)",
    "M/L",
    "4 st x 50 cm",
    "5 in 1",
    "KM-6631",
    // Bokstäver mellan talen känns inte igen. Värdet heter Storlek som förut.
    "L 120 × B 60 cm",
    "",
  ])("%s är inget mått med flera led", (v) => {
    expect(arMattMedFleraLed(v)).toBe(false);
  });
});

describe("volym, vikt och diameter", () => {
  it("känner igen hela värden", () => {
    expect(["500 ml", "1,5 l", "5 L", "2 liter"].every(arVolym)).toBe(true);
    expect(["5 kg", "500 g", "2 kilo"].every(arVikt)).toBe(true);
    expect(["Ø 60 cm", "Ø60 cm", "diameter 30 cm", "dia. 30 mm"].every(arDiameter)).toBe(true);
  });

  it("tar inte ett värde med mer text", () => {
    expect(arVolym("500 ml flaska")).toBe(false);
    expect(arVikt("5 kg/st")).toBe(false);
    expect(arDiameter("Ø 60 cm, svart")).toBe(false);
    expect(arVolym("5 kW")).toBe(false);
  });
});

describe("valnamnEfterSort", () => {
  it("Storlek med mått i flera led blir Mått", () => {
    expect(valnamnEfterSort("Storlek", ["120 × 60 cm", "140 × 70 cm"])).toBe("Mått");
  });

  it("Storlek med volymer, vikter eller diametrar får sortens namn", () => {
    expect(valnamnEfterSort("Storlek", ["500 ml", "1 l"])).toBe("Volym");
    expect(valnamnEfterSort("Storlek", ["5 kg", "10 kg"])).toBe("Vikt");
    expect(valnamnEfterSort("Storlek", ["Ø 60 cm", "Ø 80 cm"])).toBe("Diameter");
  });

  it("☠️ ett ensamt mått heter Storlek som förut", () => {
    expect(valnamnEfterSort("Storlek", ["75 mm", "100 mm"])).toBe("Storlek");
  });

  it("☠️ blandade sorter heter Storlek som förut", () => {
    expect(valnamnEfterSort("Storlek", ["120 × 60 cm", "Ø 80 cm"])).toBe("Storlek");
    expect(valnamnEfterSort("Storlek", ["S", "M", "L"])).toBe("Storlek");
    expect(valnamnEfterSort("Storlek", ["S (120 × 60 cm)", "M (140 × 70 cm)"])).toBe("Storlek");
  });

  it("andra axlar behåller sitt namn", () => {
    expect(valnamnEfterSort("Färg", ["120 × 60 cm"])).toBe("Färg");
    expect(valnamnEfterSort("Längd", ["120 × 60 cm"])).toBe("Längd");
    expect(valnamnEfterSort("storlek", ["120 × 60 cm"])).toBe("storlek");
  });

  it("utan värden heter axeln som förut", () => {
    expect(valnamnEfterSort("Storlek", [])).toBe("Storlek");
    expect(valnamnEfterSort("Storlek", ["", "  "])).toBe("Storlek");
  });
});

describe("valnamnFor", () => {
  const varden: Record<string, string[]> = {
    Storlek: ["120 × 60 cm", "140 × 70 cm"],
    Färg: ["Svart", "Vit"],
  };

  it("döper om Storlek och lämnar de andra", () => {
    const m = valnamnFor(["Färg", "Storlek"], (a) => varden[a] ?? []);
    expect(m.get("Storlek")).toBe("Mått");
    expect(m.get("Färg")).toBe("Färg");
  });

  it("☠️ tar inte ett namn som en annan axel redan har", () => {
    const m = valnamnFor(["Storlek", "Mått"], (a) => (a === "Storlek" ? varden.Storlek : ["Liten", "Stor"]));
    expect(m.get("Storlek")).toBe("Storlek");
    expect(m.get("Mått")).toBe("Mått");
  });

  it("☠️ ett namn som regeln nekar tas inte: axeln heter som förut (VEVOR: familjeregeln)", () => {
    const vikter = () => ["5 kg", "10 kg"];
    expect(valnamnFor(["Storlek"], vikter).get("Storlek")).toBe("Vikt");
    const fraga: Array<[string, readonly string[]]> = [];
    const m = valnamnFor(["Storlek"], vikter, (namn, v) => {
      fraga.push([namn, v]);
      return namn !== "Vikt";
    });
    expect(m.get("Storlek")).toBe("Storlek");
    // Regeln får det nya namnet och axelns egna värden.
    expect(fraga).toEqual([["Vikt", ["5 kg", "10 kg"]]]);
  });
});
