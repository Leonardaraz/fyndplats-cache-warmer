import { describe, expect, it } from "vitest";
import { planeraStorlekTillMatt, type PlanKoppling, type PlanProdukt } from "./storlek-till-matt";

const STORLEK_ID = "lista-storlek";
const MATT_ID = "lista-matt";
const FARG_ID = "lista-farg";

function produkt(
  id: string,
  storlek: string[],
  opts: { synlig?: boolean; farg?: string[]; matt?: string[]; bilder?: number[] } = {},
): PlanProdukt {
  const axlar: PlanProdukt["axlar"] = [];
  if (opts.farg) axlar.push({ listId: FARG_ID, namn: "Färg", val: opts.farg.map((namn) => ({ namn, bilder: 0 })) });
  axlar.push({
    listId: STORLEK_ID,
    namn: "Storlek",
    val: storlek.map((namn, i) => ({ namn, bilder: opts.bilder?.[i] ?? 0 })),
  });
  if (opts.matt) axlar.push({ listId: MATT_ID, namn: "Mått", val: opts.matt.map((namn) => ({ namn, bilder: 0 })) });
  return { id, synlig: opts.synlig ?? true, axlar };
}

function koppling(varianter: number, opts: Partial<PlanKoppling> = {}): PlanKoppling {
  return { leverantor: "vevor", varianter, storlekSomFinns: varianter, medMatt: 0, ...opts };
}

function plan(produkter: PlanProdukt[], kopplingar: Record<string, PlanKoppling>, mattNamn: string[] = []) {
  return planeraStorlekTillMatt({
    storlekListId: STORLEK_ID,
    mattNamn,
    produkter,
    kopplingar: new Map(Object.entries(kopplingar)),
  });
}

describe("planeraStorlekTillMatt", () => {
  it("flyttar en sida där varje värde är ett mått med flera led och kopplingen följer", () => {
    const p = plan([produkt("a", ["120 × 60 cm", "140 × 70 cm"])], { a: koppling(2) });
    expect(p.perStatus.flyttas).toBe(1);
    expect(p.rader[0]).toMatchObject({ id: "a", status: "flyttas", leverantor: "vevor", andraAxlar: [] });
    expect(p.storlek).toEqual({ fore: 2, efter: 0, frigjorda: 2 });
    expect(p.matt).toEqual({ fore: 0, efter: 2, nya: 2 });
  });

  it("låter en axel med ett värde som inte är ett rent mått heta Storlek", () => {
    const p = plan(
      [
        produkt("blandad", ["S", "120 × 60 cm"]),
        produkt("taktalt", ["3 sidoväggar för 3,05x3,05 m taktält", "4 sidoväggar för 3,05x3,05 m taktält"]),
        produkt("ensamt", ["75 mm", "90 mm"]),
      ],
      { blandad: koppling(2), taktalt: koppling(2), ensamt: koppling(2) },
    );
    expect(p.perStatus.inte_matt).toBe(3);
    expect(p.perStatus.flyttas).toBe(0);
    expect(p.storlek.frigjorda).toBe(0);
    expect(p.matt.nya).toBe(0);
  });

  it("flyttar inte en sida som redan har en axel som heter Mått", () => {
    const p = plan([produkt("a", ["120 × 60 cm"], { matt: ["50 × 50 cm"] })], { a: koppling(1) }, ["50 × 50 cm"]);
    expect(p.rader[0].status).toBe("har_matt");
    expect(p.storlek.frigjorda).toBe(0);
    expect(p.matt.nya).toBe(0);
  });

  it("räknar volym, vikt och diameter som en annan sort", () => {
    const p = plan(
      [produkt("v", ["500 ml", "1 l"]), produkt("k", ["5 kg", "10 kg"]), produkt("d", ["Ø 60 cm", "Ø 80 cm"])],
      { v: koppling(2), k: koppling(2), d: koppling(2) },
    );
    expect(p.perStatus.annan_sort).toBe(3);
    expect(p.matt.nya).toBe(0);
  });

  it("flyttar inte en sida utan rad i FyndplatsMappings", () => {
    const p = plan([produkt("a", ["120 × 60 cm"])], {});
    expect(p.rader[0]).toMatchObject({ status: "ingen_koppling", leverantor: "ingen" });
    expect(p.storlek.frigjorda).toBe(0);
  });

  it("flyttar inte en sida vars koppling saknar sidans värde på någon variant", () => {
    const p = plan([produkt("a", ["120 × 60 cm", "140 × 70 cm"]), produkt("b", ["80 × 40 cm"])], {
      a: koppling(2, { storlekSomFinns: 1 }),
      b: koppling(0, { storlekSomFinns: 0 }),
    });
    expect(p.rader.map((r) => r.status)).toEqual(["kopplingen_avviker", "kopplingen_avviker"]);
  });

  it("flyttar inte en sida vars koppling redan har nyckeln Mått", () => {
    const p = plan([produkt("a", ["120 × 60 cm"])], { a: koppling(1, { medMatt: 1 }) });
    expect(p.rader[0].status).toBe("kopplingen_avviker");
  });

  it("frigör inte ett namn i Storlek som en sida som står kvar också använder", () => {
    const p = plan([produkt("flytt", ["120 × 60 cm", "140 × 70 cm"]), produkt("kvar", ["S", "120 × 60 cm"])], {
      flytt: koppling(2),
      kvar: koppling(2),
    });
    expect(p.storlek).toEqual({ fore: 3, efter: 2, frigjorda: 1 });
    expect(p.matt).toEqual({ fore: 0, efter: 2, nya: 2 });
  });

  it("räknar inte ett namn som redan finns i Mått som nytt", () => {
    const p = plan([produkt("a", ["120 × 60 cm", "140 × 70 cm"])], { a: koppling(2) }, ["120 × 60 cm", "50 × 50 cm"]);
    expect(p.matt).toEqual({ fore: 2, efter: 3, nya: 1 });
  });

  it("delar upp sidorna som flyttas på synlighet, leverantör, axlar och bilder på valen", () => {
    const p = plan(
      [
        produkt("a", ["120 × 60 cm"], { synlig: true }),
        produkt("b", ["140 × 70 cm"], { synlig: false, farg: ["Grå"] }),
        produkt("c", ["160 × 80 cm", "180 × 90 cm"], { synlig: true, farg: ["Svart"], bilder: [0, 2] }),
      ],
      { a: koppling(1), b: koppling(1, { leverantor: "aosom" }), c: koppling(2, { leverantor: "aliexpress" }) },
    );
    expect(p.flyttas).toEqual({
      synliga: 2,
      dolda: 1,
      perLeverantor: { vevor: 1, aosom: 1, aliexpress: 1 },
      ensamAxel: 1,
      medAndraAxlar: 2,
      medBilderPaVal: 1,
    });
    expect(p.rader.find((r) => r.id === "c")).toMatchObject({ andraAxlar: ["Färg"], valMedBilder: 1 });
  });

  it("hoppar över sidor utan listan Storlek", () => {
    const utan: PlanProdukt = { id: "x", synlig: true, axlar: [{ listId: FARG_ID, namn: "Färg", val: [{ namn: "Grå", bilder: 0 }] }] };
    const p = plan([utan, produkt("a", ["120 × 60 cm"])], { a: koppling(1), x: koppling(1) });
    expect(p.produkter).toBe(1);
    expect(p.rader.map((r) => r.id)).toEqual(["a"]);
  });

  it("skriver ingenting och ändrar inte det den får", () => {
    const produkter = [produkt("a", ["120 × 60 cm"])];
    const kopia = JSON.parse(JSON.stringify(produkter));
    plan(produkter, { a: koppling(1) });
    expect(produkter).toEqual(kopia);
  });
});
