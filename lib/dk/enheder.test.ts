// Amerikanske enheder regnes om til dem, en dansk kunde kender (gennemgangen 2027-01-02).
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { metrisk, tommer, tusinder } from "./enheder.ts";

const ens = (fn: (s: string) => string, par: [string, string][]) => par.forEach(([a, b]) => assert.equal(fn(a), b, a));

describe("metrisk", () => {
  it("regner om, når tallet kun står i den amerikanske enhed", () =>
    ens(metrisk, [
      ["Stor brændstoftank på hjul, 35 gallon", "Stor brændstoftank på hjul, 132 liter"],
      ["12 GPM", "45 l/min"],
      ["Op til 264 GPM", "Op til 999 l/min"],
      ["2,2 GPM", "8,3 l/min"],
      ["425 CFM", "722 m³/t"],
      ["4–10 CFM", "113–283 l/min"],
      ["6,35 CFM", "180 l/min"],
      ["500 psi", "34 bar"],
      ["90 PSI", "6,2 bar"],
      ["10–40 psi", "0,7–2,8 bar"],
      ["0 til 100 psi", "0 til 6,9 bar"],
      ["184 mph", "296 km/t"],
      ["200 PSI (73 °F)", "14 bar (23 °C)"],
      ["32 til 104 °F", "0 til 40 °C"],
      ["−4 til 140 °F", "−20 til 60 °C"],
      ["Motor: 12 V DC, 1,3 HP", "Motor: 12 V DC, 1,3 hk"],
      ["4000 lbs", "1814 kg"],
      ["vanddunke på 3 og 5 gallon", "vanddunke på 11 og 19 liter"],
      ["affaldsspande på 20, 32, 44 og 55 gallon", "affaldsspande på 76, 121, 167 og 208 liter"],
    ]));
  it("fjerner den amerikanske, når den metriske står ved siden af", () =>
    ens(metrisk, [
      ["34 bar (500 psi)", "34 bar"],
      ["120 psi (8 bar)", "8 bar"],
      ["6–8 bar (87 til 116 PSI, 0,6 til 0,8 MPa)", "6–8 bar (0,6 til 0,8 MPa)"],
      ["87 til 116 PSI, 0,6 til 0,8 MPa", "0,6 til 0,8 MPa"],
      ["145 PSI, 1 MPa", "1 MPa"],
      ["6,6 GPM (25 l/min)", "25 l/min"],
      ["598 liter pr. minut, 158 GPM", "598 liter pr. minut"],
      ["4,72 l/min (1,25 GPM) ved 80 PSI (5,5 bar)", "4,72 l/min ved 5,5 bar"],
      ["170–250 l/min (6,0–8,8 CFM)", "170–250 l/min"],
      ["683 m³/h (402 CFM)", "683 m³/h"],
      ["95 liter / 25 gallon", "95 liter"],
      ["79,2 gallon (300 liter)", "300 liter"],
      ["36000 lbs (16329 kg)", "16329 kg"],
      ["10 til 150 ft.lb / 14 til 204 Nm", "14 til 204 Nm"],
      ["Arbejdsmoment: 4100 ft-lb (5559 Nm)", "Arbejdsmoment: 5559 Nm"],
      ["To D-ringssjækler på 3/4 tommer, brudlast 41887 lbs (19000 kg)", "To D-ringssjækler på 3/4 tommer, brudlast 19000 kg"],
      ["0 til 100 bar, 0 til 1420 psi", "0 til 100 bar"],
      ["Op til 116 psi.", "Op til 8 bar."],
      ["132 liter pr. minut (35 gallon pr. minut)", "132 liter pr. minut"],
      ["11 liter pr. minut (3 gallon)", "11 liter pr. minut"],
      ["7 t (15432 lbs)", "7 t"],
      ["−20 til 75 °C (minus 4 til 167 °F)", "−20 til 75 °C"],
      ["±3,6 °F (±2 °C)", "±2 °C"],
      ["Minus 292 til 392 °F (minus 180 til 200 °C)", "Minus 180 til 200 °C"],
      ["−40 °F til 185 °F (−40 °C til 85 °C)", "−40 °C til 85 °C"],
      ["0–70 bar og 0–1000 psi", "0–70 bar"],
      ["100 g eller 0,22 lb", "100 g"],
      ["0,02 lbs / 10 g", "10 g"],
      ["3300 lbs / 1,5 T", "1,5 T"],
      ["25 kg ±3 % (18,18 lbs)", "25 kg ±3 %"],
      ["Mindst 112 kg (mindst 246,9 lb) og mindst 14 kg pr. etage (mindst 30,9 lb)", "Mindst 112 kg og mindst 14 kg pr. etage"],
      ["10,5 kN (2 360 lb)", "10,5 kN (1070 kg)"],
    ]));
  it("lader navne på enheder, danske tal og rørmål være", () =>
    ens(metrisk, ["Målerne viser bar og psi", "6: m/s, km/t, ft/min, mph", "Skala: Nm og in-lb", "1/2 og 3/4\" NPT", "Motor: 7 hk, benzin", "12 liter og 5 bar", "9000 til 24000 BTU", "Sprog: DM/PL og HP/GL"].map((s) => [s, s])));
  it("to forskellige tal ved siden af hinanden er ikke en omregning", () => {
    assert.equal(metrisk("10 bar, 300 psi"), "10 bar, 21 bar");
  });
});

describe("tusinder", () => {
  it("skriver tusinder med punktum og aldrig med mellemrum", () =>
    ens(tusinder, [
      ["Antal blade: 1 640", "Antal blade: 1.640"],
      ["30 000 timer", "30.000 timer"],
      ["3 220 kg", "3.220 kg"],
      ["8 000–20 000 omdrejninger", "8.000–20.000 omdrejninger"],
      ["2200 kg", "2.200 kg"],
      ["16329 kg", "16.329 kg"],
      ["10 400 mAh", "10.400 mAh"],
      ["17000 W", "17.000 W"],
    ]));
  it("fire cifre foran mm, W, K og omdrejninger står uden punktum, som i varenavnene", () =>
    ens(tusinder, [
      ["2 180 mm høj, 1 400 mm bred", "2180 mm høj, 1400 mm bred"],
      ["1.400 mm", "1400 mm"],
      ["3 000 K / 4 500 K / 6 500 K", "3000 K / 4500 K / 6500 K"],
      ["1 560–1 860 W (brødrister)", "1560–1860 W (brødrister)"],
      ["500, 1 200, 1 650 og 2 000 W", "500, 1200, 1650 og 2000 W"],
      ["1200 W", "1200 W"],
    ]));
  it("rører ikke årstal, modelnumre, kroner og decimaler", () =>
    ens(tusinder, ["Chevrolet Silverado 1500 V8 5.3 L, 2007 til 2013", "+46 73 663 09 90", "EN 12221", "1.500 kr.", "12,345 kg", "ISO 9001", "2027", "3.072 varer"].map((s) => [s, s])));
});

describe("tommer", () => {
  it("fjernes, når målet også står i mm eller cm", () =>
    ens(tommer, [
      ["62,2 × 44,3 × 15,4 tommer / 1580 × 1125 × 390 mm", "1580 × 1125 × 390 mm"],
      ["47,2 × 2,8 × 4,3 tommer/120 × 7,2 × 11 cm", "120 × 7,2 × 11 cm"],
      ["279 × 279 × 50 mm / 11,0 × 11,0 × 2,0 tommer", "279 × 279 × 50 mm"],
      ["26x5,8x4 tommer ± 0,4 tommer / 660x147x102 mm ±10 mm", "660x147x102 mm ±10 mm"],
      ["21,6–29,5 tommer / 550–750 mm", "550–750 mm"],
      ["36 × 72 tommer (91 × 183 cm)", "91 × 183 cm"],
      ["47,2 tommer / 1200 mm", "1200 mm"],
      ["380 til 1000 mm (15 til 39,4 tommer)", "380 til 1000 mm"],
      ["400 × 400 × 1600 mm (40 × 40 × 160 cm)", "400 × 400 × 1600 mm (40 × 40 × 160 cm)"],
      ["Bundplade (22,2 tommer / 56,4 cm)", "Bundplade (56,4 cm)"],
    ]));
  it("bliver til cm, når en flade eller en kasse kun er målt i tommer", () =>
    ens(tommer, [
      ["51x36 tommer", "130 × 91 cm"],
      ["73x37x61 tommer", "185 × 94 × 155 cm"],
      ["24 × 48 tommer", "61 × 122 cm"],
      ["fra 22 × 30 til 36 × 72 tommer.", "fra 56 × 76 cm til 91 × 183 cm."],
      ["2 stk. - H60 x B15 tommer", "2 stk. - H152 × B38 cm"],
    ]));
  it("bliver stående, hvor en dansk kunde selv siger tommer", () =>
    ens(tommer, ["Skærm på 65 tommer", "3/4 tomme", "4x4 tommer", "Gevind 1/2 × 3/4 tomme", "Klinge, 14 tommer", "8 fod 10 tommer x 22 fod", "10 cm / 5 tommer", "Luftdæk på 8,5 tommer (ca. 216 mm)", "8–16 tommer (203–406 mm)", "221 × 125 cm (100 tommer)"].map((s) => [s, s])));
});
