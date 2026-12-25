import { describe, expect, it } from "vitest";
import { paketAv } from "./paket";

describe("paketets vikt och längsta sida", () => {
  it("paketets egna mått går först och ändras inte", () => {
    expect(paketAv([["Vægt", "4 kg"], ["Mål", "60 × 40 × 30 cm"], ["Pakkens vægt", "5 kg"], ["Pakkens mål", "6,36 × 28,8 × 18,4 cm"]])).toEqual({ kg: 5, cm: 28.8 });
    expect(paketAv([["Pakkens mål", "110 × 50 × 20"], ["Vægt med pakke", "5,1 kg"]])).toEqual({ kg: 5.1, cm: 110 });
    expect(paketAv([["Pakkestørrelse", "300 × 280 × 210 mm"]])).toEqual({ cm: 30 });
  });
  it("utan paketmått räknas de ur varans egna, med marginal för kartongen", () => {
    expect(paketAv([["Nettovægt", "10 kg (22 lb)"], ["Mål", "600 × 300 × 300 mm"]])).toEqual({ kg: 11.5, cm: 70 });
    expect(paketAv([["Produktets vægt", "800 g"], ["Produktmål (L × B × H)", "1,2 m × 30 cm"]])).toEqual({ kg: 0.9, cm: 130 });
    expect(paketAv([["Nettovægt med alle tilbehør", "20 kg"], ["Længde", "1 092 mm (43 tommer)"]])).toEqual({ kg: 23, cm: 119.2 });
  });
  it("måttet hopfälld går före måttet utfälld", () => {
    expect(paketAv([["Mål", "200 × 80 × 75 cm"], ["Mål foldet sammen", "460 × 400 × 75 mm"]])).toEqual({ cm: 56 });
  });
  it("vikt per styck, maxlast och tygvikt är inte varans vikt", () => {
    expect(paketAv([["Vægt pr. stk.", "0,22 kg"], ["Maks. belastning", "300 kg"], ["Stofvægt", "250 g pr. kvadratmeter"], ["Maks. vægt til kæledyr", "68 kg"], ["Lastvægt", "680 kg"]])).toEqual({});
  });
  it("storlekar i raden ger den största vikten", () => {
    expect(paketAv([["Vægt", "1,47 kg eller 2,2 kg"]])).toEqual({ kg: 2.5 });
  });
  it("☠️ ett mått som inte går att läsa utelämnas, så att butiken säger vad som gäller", () => {
    expect(paketAv([["Størrelse", "6 × 8 fod"], ["Vægt", "efter størrelse"]])).toEqual({});
    expect(paketAv([["Størrelse", "50,8 mm × 6,1 m (2 tommer × 20 fod)"]])).toEqual({});
    expect(paketAv([])).toEqual({});
  });
  it("saknas måtten i tabellen läses de ur varans korta text", () => {
    expect(paketAv([], "Sort værktøjskasse i stål. Den er 21,84 × 11,8 × 12 cm og vejer 1,53 kg.")).toEqual({ kg: 1.8, cm: 31.8 });
    expect(paketAv([["Nettovægt", "10 kg"]], "Bænk i træ på 120 × 40 cm. Den vejer 3 kg og bærer 300 kg.")).toEqual({ kg: 11.5, cm: 130 });
  });
  it("bæreevne och vikt per styck i texten är inte varans vikt, och en lång slang säger inget om paketet", () => {
    expect(paketAv([], "Fire klodser, der vejer 2 kg hver. De bærer 500 kg.")).toEqual({});
    expect(paketAv([], "Slange på 15 m med tang. Den vejer 4 kg i alt.")).toEqual({ kg: 4.6 });
  });
  it("ett rep, en rem eller en duk rullas ihop, så längden säger inget om paketet", () => {
    const mal: [string, string][] = [["Nettovægt", "1,2 kg"], ["Længde", "2,4 m"]];
    expect(paketAv(mal, "", "Bjærgningsstrop, kort, 76,2 mm × 2,4 m")).toEqual({ kg: 1.4 });
    expect(paketAv(mal, "", "Gelænder til trappe med reb")).toEqual({ kg: 1.4, cm: 250 });
    expect(paketAv([...mal, ["Pakkens mål", "40 × 30 × 20 cm"]], "", "Overtræk til grill")).toEqual({ kg: 1.4, cm: 40 });
  });
});
