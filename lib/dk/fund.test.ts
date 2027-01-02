import { test } from "node:test";
import assert from "node:assert/strict";
import { dagensFund, FRIST_MS, fundTider, medFund, skiftede, tillFund, trinNu, type Fund } from "./fund.ts";
import type { Prisrad, Vararad } from "./katalog.ts";

const FRA = Date.parse("2027-05-10T05:00:00Z");
const T = 3_600_000;
const stige = [999, 989, 979, 969, 959, 949, 939, 919, 909, 889, 879, 859];
const f = (over: Partial<Fund> = {}): Fund => ({ id: "2027-05-10-aaaaaaaa", vare: "aaaaaaaa-1", dag: "2027-05-10", plads: 1, fra: FRA, til: FRA + 12 * T, varianter: [{ variant: null, stige }], solgt: false, ...over });
const p = (over: Partial<Prisrad["varianter"][number]> = {}): Prisrad => ({ varianter: [{ pris: 999, lager: 5, golv: 700, ...over }], pris: 999, saljbar: true, skal: [] });

test("prisen falder en gang i timen, og sidste time står den på det laveste", () => {
  assert.equal(trinNu(f(), FRA - 1), null);
  assert.equal(trinNu(f(), FRA), 0);
  assert.equal(trinNu(f(), FRA + T - 1), 0);
  assert.equal(trinNu(f(), FRA + T), 1);
  assert.equal(trinNu(f(), FRA + 11 * T), 11);
  assert.equal(trinNu(f(), FRA + 12 * T - 1), 11);
  assert.equal(trinNu(f(), FRA + 12 * T), null);
  assert.equal(trinNu(f({ solgt: true }), FRA + T), null);
});

test("varen koster det, klokken siger, og startprisen er den overstregede", () => {
  const nu = medFund(p(), f(), FRA + 3 * T);
  assert.deepEqual(nu.varianter, [{ pris: 969, lager: 5, golv: 700, foer: 999 }]);
  assert.deepEqual(nu.fund, { id: "2027-05-10-aaaaaaaa", trin: 3, til: FRA + 12 * T, naeste: FRA + 4 * T });
  // Den første time er prisen den normale. Så er der intet at strege over.
  assert.deepEqual(medFund(p(), f(), FRA).varianter, [{ pris: 999, lager: 5, golv: 700 }]);
  // Sidste time falder den ikke mere.
  assert.deepEqual(medFund(p(), f(), FRA + 11 * T).fund, { id: "2027-05-10-aaaaaaaa", trin: 11, til: FRA + 12 * T });
});

test("før, efter og uden fund er prisen den normale", () => {
  const n = p();
  assert.equal(medFund(n, f(), FRA - 1), n);
  assert.equal(medFund(n, f(), FRA + 12 * T), n);
  assert.equal(medFund(n, f({ solgt: true }), FRA + 2 * T), n);
  assert.equal(medFund(n, undefined, FRA + 2 * T), n);
});

test("☠️ kassen holder prisen lidt længere end siden, så ingen møder en højere pris undervejs", () => {
  const slut = FRA + 12 * T;
  assert.equal(medFund(p(), f(), slut + FRIST_MS - 1, FRIST_MS).varianter[0].pris, 859);
  assert.equal(medFund(p(), f(), slut + FRIST_MS, FRIST_MS).varianter[0].pris, 999);
});

test("☠️ aldrig dyrere end den normale pris, og aldrig en overstreget pris over den", () => {
  // Leverandøren har sat varen ned i dag: den normale pris er nu lavere end trinnet.
  assert.deepEqual(medFund(p({ pris: 899 }), f(), FRA + 2 * T).varianter[0], { pris: 899, lager: 5, golv: 700 });
  assert.deepEqual(medFund(p({ pris: 899 }), f(), FRA + 9 * T).varianter[0], { pris: 889, lager: 5, golv: 700, foer: 899 });
  assert.deepEqual(medFund(p({ pris: 1099 }), f(), FRA + 2 * T).varianter[0], { pris: 979, lager: 5, golv: 700, foer: 999 });
});

test("hver variant har sine egne trin, og en variant uden trin beholder sin pris", () => {
  const to: Prisrad = { ...p(), varianter: [{ variant: "a", pris: 999, lager: 1 }, { variant: "b", pris: 1299, lager: 2 }, { variant: "c", pris: 500, lager: 2 }] };
  const nu = medFund(to, f({ varianter: [{ variant: "a", stige }, { variant: "b", stige: stige.map((x) => x + 300) }] }), FRA + T);
  assert.deepEqual(nu.varianter.map((v) => [v.pris, v.foer]), [[989, 999], [1289, 1299], [500, undefined]]);
});

test("trin med samme pris tæller ikke som et fald", () => {
  const flad = [999, 989, 989, 989, 969, 969, 969, 969, 969, 969, 969, 969];
  assert.equal(medFund(p(), f({ varianter: [{ variant: null, stige: flad }] }), FRA + T).fund?.naeste, FRA + 4 * T);
  assert.equal(medFund(p(), f({ varianter: [{ variant: null, stige: flad }] }), FRA + 4 * T).fund?.naeste, undefined);
});

test("rækken fra Wix", () => {
  const r = { _id: "2027-05-10-aaaaaaaa", vare: "aaaaaaaa-1", dag: "2027-05-10", plads: 1, fra: new Date(FRA).toISOString(), til: new Date(FRA + 12 * T).toISOString(), varianter: [{ stige }] };
  assert.deepEqual(tillFund(r), f());
  assert.deepEqual(tillFund({ ...r, solgt: "2027-05-10T08:00:00Z", solgtTrin: 3 }), f({ solgt: true, solgtTrin: 3 }));
  for (const fejl of [{ ...r, fra: "i morgen" }, { ...r, varianter: [] }, { ...r, varianter: [{ stige: [999, "x"] }] }, { ...r, varianter: [{ stige: [900, 999] }] }, null]) assert.equal(tillFund(fejl as never), null);
});

test("tiderne på dansk, sommer og vinter", () => {
  assert.deepEqual(fundTider(FRA + 4 * T), "11.00");
  assert.deepEqual(fundTider(Date.parse("2027-01-10T06:00:00Z")), "7.00");
});

const vara = (id: string): Vararad => ({
  _id: id, namn: id, adress: id, svenskAdress: id, aktiv: true, kategori: "x", ordning: 1, titel: id, beskrivning: "", text: { intro: "", punkter: [], mal: [], fragor: [], sakerhet: [] },
  val: [], varianter: [{ id: "1", val: [] }], bilder: [],
});

test("siden viser dem, der er i gang, og de sidst solgte", () => {
  const k = { varor: new Map(["a", "b", "c"].map((x) => [x, vara(x)])), priser: new Map(["a", "b", "c"].map((x) => [x, p({ lager: x === "c" ? 0 : 5 })])) };
  const alle = [f({ id: "1", vare: "a" }), f({ id: "2", vare: "b", solgt: true, solgtTrin: 4 }), f({ id: "3", vare: "c" }), f({ id: "4", vare: "vaek" })];
  const nu = dagensFund(k, alle, FRA + 2 * T);
  assert.deepEqual(nu.aktive.map((x) => [x.kort.id, x.kort.pris, x.kort.foer, x.naeste]), [["a", 979, 999, FRA + 3 * T]]);
  assert.deepEqual(nu.solgte.map((x) => [x.kort.id, x.pris, x.kort.pris]), [["b", 959, 999]]);
  assert.deepEqual(dagensFund(k, alle, FRA + 13 * T).aktive, []);
});

test("siderne bygges om, lige efter prisen er faldet, og når dagen er slut", () => {
  const alle = [f({ vare: "a" }), f({ id: "2", vare: "b", solgt: true })];
  const min = 60_000;
  assert.deepEqual(skiftede(alle, FRA + 2 * min), ["a"]);
  assert.deepEqual(skiftede(alle, FRA + 3 * T + 2 * min), ["a"]);
  // Jobbet går var femtonde minut. Två körningar till ser samma skifte, så en som uteblir gör inget.
  assert.deepEqual(skiftede(alle, FRA + 3 * T + 32 * min), ["a"]);
  assert.deepEqual(skiftede(alle, FRA + 3 * T + 47 * min), []);
  assert.deepEqual(skiftede(alle, FRA + 12 * T + 2 * min), ["a", "b"]);
  assert.deepEqual(skiftede(alle, FRA + 12 * T + 32 * min), ["a", "b"]);
  assert.deepEqual(skiftede(alle, FRA + 13 * T + 2 * min), []);
  assert.deepEqual(skiftede(alle, FRA - 5 * min), []);
});
