import { test } from "node:test";
import assert from "node:assert/strict";
import { byggSokindex } from "./sok.ts";
import { besked, forslagFor, markeret, soegeposter, soegeside, soegKategorier, type Soegebutik } from "./soegesvar.ts";
import type { Kategorirad, Kort } from "./katalog.ts";

const kort = (id: string, namn: string, mer: Partial<Kort> = {}): Kort => ({ id, namn, adress: id, kategori: "hojbede", pris: 100, fran: false, iLager: true, ...mer });
const kat = (_id: string, namn: string, sokord: string[] = []): Kategorirad => ({ _id, namn, avdelning: "have", ordning: 1, titel: "", beskrivning: "", varor: [], sokord });
const alla = [kort("a", "Højbed i zink"), kort("b", "Højbed i træ"), kort("c", "Drivhus", { kategori: "drivhuse" })];
const butik = (kort: Kort[]): Soegebutik & { index: ReturnType<typeof byggSokindex> } => {
  const b: Soegebutik = {
    kort: new Map(kort.map((k) => [k.id, k] as const)),
    varor: new Map(kort.map((k) => [k.id, { val: [] }] as const)) as never,
    kategorier: new Map([kat("hojbede", "Højbede"), kat("drivhuse", "Drivhuse", ["havedrivhus", "højt drivhus"]), kat("tom", "Højstole")].map((k) => [k._id, k] as const)),
  };
  const { poster, kategorier } = soegeposter(b);
  return { ...b, index: byggSokindex(poster, kategorier) };
};
const b = butik(alla);
const kilde = { index: b.index, vare: soegeposter(b).vare };

test("forslagene har varor, antal och kategorier", () => {
  const f = forslagFor(kilde, "hoejbed", 1);
  assert.equal(f.antal, 2);
  assert.deepEqual(f.varer.map((v) => v.href), ["/produkt/a"]);
  assert.deepEqual(f.kategorier, [{ navn: "Højbede", href: "/kategori/hojbede" }]);
  assert.equal(f.populaer, undefined);
});

test("den tomma rutan visar det mest omtyckta som går att köpa, och ord att söka på", () => {
  const f = forslagFor({ ...kilde, index: butik([kort("slut", "Højbed udsolgt", { iLager: false, omt: { antal: 99, snit: 5 } }), ...alla]).index }, "", 2);
  assert.equal(f.populaer, true);
  assert.deepEqual(f.varer.map((v) => v.navn), ["Højbed i zink", "Drivhus"], "en vare fra hver kategori");
  assert.equal(forslagFor(kilde, "", 3).varer.length, 3, "er kategorierne for få, fyldes der op");
  assert.ok(f.ord.length > 0);
});

test("den tomma rutan tager en vare fra hver afdeling først", () => {
  const b: Soegebutik = {
    kort: new Map([kort("a", "Drivhus", { kategori: "drivhuse", omt: { antal: 90, snit: 5 } }), kort("b", "Højbed", { omt: { antal: 80, snit: 5 } }), kort("c", "Sofa", { kategori: "sofaer", omt: { antal: 2, snit: 5 } })].map((k) => [k.id, k])),
    varor: new Map(),
    kategorier: new Map([kat("hojbede", "Højbede"), kat("drivhuse", "Drivhuse"), { ...kat("sofaer", "Sofaer"), avdelning: "moebler" }].map((k) => [k._id, k])),
  };
  const { poster, kategorier, vare } = soegeposter(b);
  assert.deepEqual(forslagFor({ index: byggSokindex(poster, kategorier), vare }, "", 2).varer.map((v) => v.navn), ["Drivhus", "Sofa"]);
});

test("en kategori utan varor föreslås aldrig", () => {
  assert.deepEqual(soegKategorier(b.index, "høj").map((k) => k.navn), ["Højbede"]);
  assert.deepEqual(soegKategorier(b.index, "h"), []);
});

test("en bred søgning viser de bedste træffere og siger hvor mange der er i alt", () => {
  const stor = butik(Array.from({ length: 700 }, (_, i) => kort(`v${i}`, `Stol ${i}`)));
  const svar = soegeside(stor, "stol");
  assert.equal(svar.iAlt, 700);
  assert.equal(svar.varer.length, 240);
  assert.ok(soegeside(stor, "stol 12").varer.some((k) => k.id === "v12"));
});

test("ordet er fremhævet, også i en anden bøjning og sidst i et sammensat ord", () => {
  const i = butik(["Kontorstol i net", "Skrivebord til kontor", "Stole i træ", "Højbed i zink", "Skuffegreb og reb", "Skuffe med greb", "Reb i nylon"].map((n, k) => kort(`x${k}`, n))).index;
  assert.deepEqual(markeret(i, "Stole i træ", "stol"), ["", "Stole", " i træ"]);
  assert.deepEqual(markeret(i, "Højbed i zink", "hoejbed zink"), ["", "Højbed", " i ", "zink", ""]);
  assert.deepEqual(markeret(i, "Højbed i zink", "xyz"), ["Højbed i zink"]);
  assert.deepEqual(markeret(i, "Donkraft, 2.000 kg", "2000 kg"), ["Donkraft, ", "2.000", " ", "kg", ""], "punktummet i tallet");
  assert.deepEqual(markeret(i, "Skuffegreb og reb", "reb"), ["Skuffegreb og ", "reb", ""], "reb i greb er tilfældigt");
  assert.deepEqual(markeret(i, "Skuffegreb og reb", "greb"), ["Skuffe", "greb", " og reb"]);
  assert.deepEqual(markeret(i, "Skrivebord til kontor", "skriv"), ["", "Skriv", "ebord til kontor"], "halvskrivet");
});

test("beskeden siger hvad der blev rettet, udeladt eller ligger uden for prisen", () => {
  assert.equal(besked({}), null);
  assert.match(besked({ rettet: "gulvlampe" })!, /gulvlampe/);
  assert.match(besked({ strukket: ["stue"] })!, /stue/);
  assert.match(besked({ pris: { max: 100 }, utenPris: 12 })!, /12/);
});
