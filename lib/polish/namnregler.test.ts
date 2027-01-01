// De äldre kategoriernas regler (lib/polish/namnregler.ts). Ett riktigt varunamn per
// regel, och namnen där ordet finns med utan att varan hör dit.

import { describe, expect, it } from "vitest";
import type { KategoriNod } from "../wix/kategoritrad";
import { NAMNREGLER, namntraffar } from "./namnregler";
import { saknadeTypkategorier, typkategorier } from "./typkategori";
import { TYPREGLER } from "./typregler";

/** Kategori → ett varunamn ur butiken 2026-12-31. */
const EXEMPEL: Record<string, string> = {
  "Domkrafter & billyftar": "Garagedomkraft 2,5 ton – låg profil, hydraulisk",
  "Takräcken & lastbärare": "Utdragbar takkorg i metall för bilens tak",
  "Husbil & husvagn": "Manuellt hopfällbar husbilstrappa med 3 steg i aluminium",
  "Klädhängare & hallmöbler": "Paraplyställ med droppbricka – smalt 14 cm, fyra krokar, vitt",
  "Skoskåp & skobänkar": "Modulärt skoskåp med 12 fack och luckor",
  "Vattenkokare & brödrostar": "Vattenkokare 1,7 liter i svart med roséguldfärgade detaljer",
  "Högtryckstvättar & rengöring": "Batteridriven högtryckstvätt – suger vatten ur hink",
  "Hantlar & hantelset": "Justerbar hantel 6–20 kg med vagga och halkfritt grepp",
  "Pumpar": "Luftdriven dubbelmembranpump i aluminium, 132 l/min",
  "Boxningssäckar": "Speedball med väggfäste – boxningsboll och roterande stång",
  "Träningsbänkar": "Hopfällbar viktbänk med romersk stol, sju rygglägen",
  "Gunghästar & gungdjur": "Gungdjur svan med vaggvisa, säkerhetsbälte och trämedar, vit",
  "Sparkcyklar för barn": "Hopfällbar sparkcykel för barn från 8 år och vuxna, 8-tums hjul",
  "Skärmtak & entrétak": "Dörrmarkis i brun polykarbonat med aluminiumlister",
  "Blomställ & växthyllor": "Blomtrappa i trä med tre plan – 71 × 61 cm",
  "Köksmaskiner & Apparater": "Kaffeurna i aluminium för 30 koppar, 4,5 liter",
  "Glass-, is- & dessertmaskiner": "Sockervaddsmaskin för hemma – sockervadd på två minuter",
  "Lyft & transport": "Flyttfiltar i återvunnen bomull, 12 st",
  "Trall & räcken": "Trallplattor i akacia 10-pack – 31 × 31 cm",
  "Trädgårdsanläggning & konstgräs": "Konstgräsplattor 30 × 30 cm, 10-pack – klickas ihop",
  "Trädgårdsskötsel & Bevattning": "Snöskyffel bred 56 cm med stålskaft och D-handtag",
  "Verktygsvagnar & verktygslådor": "Hopfällbar verktygsvagn med tre hyllplan – 65,1 × 39,2 cm",
  "VVS & vatten": "Manuell rörbockare med spärrhandtag och 7 matriser",
  "El & installation": "Linjärt ställdon 12 V, slaglängd 150 mm, 1000 N, IP54",
  "Värme, ventilation & AC": "Golvfläkt med vattendimma – 90 W, jonisator",
  "Valphagar & hundhagar": "Hundgård för utomhusbruk med tak, 2 × 2 m",
  "Bildelar": "Drivkoppling för golfbil, aluminium, passar Yamaha G2 till G22",
  "Elbilsladdning & solenergi": "Vindturbin 500 W 12 V, tre blad, MPPT-regulator",
  "Friluftsliv & Resa": "Metalldetektor med 4 söklägen, vattentät IP68, hopfällbar",
  "Jakt & fiske": "Viltlyft för dragfäste 5,1 cm, 181 kg, med vinsch",
  "Köksöar & köksvagnar": "Grönsaksvagn med fyra vridbara korgar – 33 × 33 cm",
  "Hantverk & sömnad": "Vinylskärare med golvstativ, 28 tum, skärbredd 630 mm",
  "Terrassvärmare & Infravärmare": "Infravärmare 2000 W fristående med fjärrkontroll",
  "Träningskläder": "Träningsskor med bred passform, svarta och blå, storlek UK 11",
  "Pool & spa": "Poolräcken i rostfritt stål, 2 st, 1395 × 810 × 100 mm",
  "Tält": "Uppblåsbart campingtält för 4 personer med uppladdningsbar pump",
  "Bollsport": "Badminton- och volleybollnät 400 cm med bärväska",
};

const sidor = (namn: string) => namntraffar(namn).map((t) => t.kategori);

describe("namnregler", () => {
  it("varje exempel hamnar i sin kategori, och bara där", () => {
    for (const [kategori, namn] of Object.entries(EXEMPEL)) expect(sidor(namn), namn).toEqual([kategori]);
  });

  it("en kategori har en regel, här eller i typregler.ts, aldrig i båda", () => {
    const har = NAMNREGLER.map((r) => r.kategori);
    expect(new Set(har).size).toBe(har.length);
    const sorter = new Set(TYPREGLER.map((r) => r.kategori));
    expect(har.filter((k) => sorter.has(k))).toEqual([]);
    for (const k of Object.keys(EXEMPEL)) expect(har, k).toContain(k);
  });

  it("ordet räknas bara i slutet av ett ord i huvudfrasen", () => {
    expect(sidor("Fäste för höglyftsdomkraft till Jeep Wrangler")).toEqual([]);
    expect(sidor("Skoskåpslås i metall")).toEqual([]);
    expect(sidor("Bänk med hantlar och skivstång")).toEqual([]);
  });

  it("undantagen: ordet finns i namnet men varan hör till något annat", () => {
    for (const namn of [
      "Domkraft för åkgräsklippare, 360 kg, lyfthöjd 0,6 m",
      "Justerbar golvdomkraft med skruv för trästolpe 10 × 10 cm",
      "Saxdomkrafter för husbil 4-pack, 2268 kg",
      "Sparkcykel för ungdomar och vuxna med justerbart styre",
      "Halloweenflicka på gunghäst 72 cm – gungar, lyser och sjunger",
      "Maceratorpump för husbil 12 V med 3 m lyfthöjd",
      "Konstgräs i kruka, 2 st, hästsvansgräs av PVC",
      "Aerial yoga-hängmatta av nylon, 10 × 2,8 m",
      "Transparent kupoltält i PVC, 4,5 m, geodesisk",
      "Blomställ i klar akryl 80 cm, 2-pack",
    ]) {
      expect(sidor(namn), namn).toEqual([]);
    }
  });
});

describe("spärren i poleringen", () => {
  const trad: KategoriNod[] = [
    { id: "b", namn: "Bil & Garage", foralder: null, synlig: true },
    { id: "d", namn: "Domkrafter & billyftar", foralder: "b", synlig: true },
    { id: "s", namn: "Bil & släp", foralder: "b", synlig: true },
    { id: "a", namn: "Arbetsbänkar", foralder: "b", synlig: true },
    { id: "g", namn: "Garageinredning", foralder: "b", synlig: true },
    { id: "m", namn: "MC-lyftar & mc-tillbehör", foralder: "b", synlig: true },
  ];
  const krav = (namn: string) => typkategorier(namn, trad).map((k) => k.kategori);

  // ☠️ De här låg fel i butiken i månader. Spärren kände bara igen kategorier med
  // ett ord i namnet och de 88 sorterna från runda S20.
  it("en domkraft kräver Domkrafter & billyftar", () => {
    const vara = { namn: "Garagedomkraft 2,5 ton – låg profil, hydraulisk", kat: ["Bil & Garage", "Bil & släp"] };
    expect(saknadeTypkategorier(vara, trad)).toEqual([{ kategori: "Domkrafter & billyftar", ord: "domkraft" }]);
    expect(saknadeTypkategorier({ ...vara, kat: [...vara.kat, "Domkrafter & billyftar"] }, trad)).toEqual([]);
  });

  it("en dold kategori kräver ingenting", () => {
    expect(typkategorier("Garagedomkraft 2,5 ton", trad.map((k) => (k.id === "d" ? { ...k, synlig: false } : k)))).toEqual([]);
  });

  // "Höj- och sänkbar arbetsbänk": huvudfrasen slutar vid "och", så ordet syntes aldrig.
  it("höj- och sänkbar arbetsbänk och paddockstöd hittar sina sorter", () => {
    expect(krav("Höj- och sänkbar arbetsbänk med eluttag och hjul, 155 x 51 cm")).toEqual(["Arbetsbänkar", "Garageinredning"]);
    expect(krav("Paddockstöd bakhjul – mc-bock i 35 mm stål")).toEqual(["MC-lyftar & mc-tillbehör"]);
    expect(krav("Depåstöd-set för MC 385 kg – fram- och bakhjulsstöd i stål")).toEqual(["MC-lyftar & mc-tillbehör"]);
  });
});
