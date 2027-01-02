// Sökfilen: varorna i kolumner med bilderna sist, och samma svar i webbläsaren som på servern.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lasBilder, lasSoegefil, soegefilText } from "./soegefil.ts";
import { byggSokindex } from "./sok.ts";
import { forslagFor, soegeposter, type Soegebutik } from "./soegesvar.ts";
import type { Kategorirad, Kort } from "./katalog.ts";

const bild = (n: number, slut = "~mv2.jpg") => ({ id: `b379ce_${n.toString(16).padStart(32, "0")}${slut}`, b: 2000, h: 2000 });
const kort = (id: string, namn: string, mer: Partial<Kort> = {}): Kort => ({ id, namn, adress: id, kategori: "stole", pris: 100, fran: false, iLager: true, ...mer });
const kat = (_id: string, namn: string, avdelning: string | null, sokord: string[] = []): Kategorirad => ({ _id, namn, avdelning, ordning: 1, titel: "", beskrivning: "", varor: [], sokord }) as unknown as Kategorirad;

const alla = [
  kort("a", "Kontorstol i net", { adress: "kontorstol-i-net", pris: 899, bild: bild(1), omt: { antal: 3, snit: 4.5 } }),
  kort("b", "Lænestol, grå", { adress: "laenestol-graa", pris: 1899, fran: true, bild: bild(2, "~mv2.png"), omt: { antal: 90, snit: 4.8 }, farver: ["grå", "sort"] }),
  kort("c", "Stol m² ”speciel”", { adress: "egen-adress", pris: 399, iLager: false }),
  kort("d", "Barstole, 2 stk.", { adress: "barstole-2-stk", pris: 1200, bild: { id: "andet-format.jpg", b: 1, h: 1 } }),
];
const butik: Soegebutik = {
  kort: new Map(alla.map((k) => [k.id, k])),
  varor: new Map(alla.map((k) => [k.id, { val: k.id === "a" ? [{ namn: "Farve", varden: [{ namn: "Hvid" }, { namn: "Sort" }] }] : [], farver: k.farver }])) as never,
  kategorier: new Map([kat("moebler", "Møbler", null), kat("stole", "Stole", "moebler", ["stol"]), kat("tema", "Til kontoret", "tema"), kat("tom", "Tomme", "moebler")].map((k) => [k._id, k])),
};

test("filen ger tillbaka samma varor, det mest omtyckta först", () => {
  const [forsta, andra] = soegefilText(butik, 2).split("\n");
  const fil = lasSoegefil(forsta)!;
  assert.deepEqual(fil.poster.map((p) => p.namn), ["Lænestol, grå", "Kontorstol i net", "Stol m² ”speciel”", "Barstole, 2 stk."]);
  assert.deepEqual(fil.poster.map((p) => p.pris), [1899, 899, 399, 1200]);
  assert.deepEqual(fil.poster[0].val, ["grå", "sort"]);
  assert.deepEqual(fil.poster[1].val, ["Hvid", "Sort"]);
  assert.equal(fil.poster[2].iLager, false);
  assert.deepEqual(fil.kategorier.map((k) => k.id), ["moebler", "stole", "tom"], "temasidorna är inte med");
  assert.equal(fil.vare(2)!.href, "/produkt/egen-adress");
  assert.equal(fil.vare(0)!.href, "/produkt/laenestol-graa");
  assert.equal(fil.vare(0)!.fran, true);
  assert.equal(fil.vare(0)!.bild, bild(2, "~mv2.png").id, "de första bär sin bild direkt");
  assert.equal(fil.vare(3)!.bild, undefined, "de andra får den efteråt");
  assert.ok(lasBilder(fil, andra));
  assert.equal(fil.vare(3)!.bild, "andet-format.jpg");
  assert.equal(fil.vare(2)!.bild, undefined, "ingen bild är ingen bild");
});

test("webbläsarens svar är serverns", () => {
  const [forsta, andra] = soegefilText(butik).split("\n");
  const fil = lasSoegefil(forsta)!;
  lasBilder(fil, andra);
  const har = { index: byggSokindex(fil.poster, fil.kategorier), vare: (id: string) => fil.vare(Number(id)) };
  const { poster, kategorier, vare } = soegeposter(butik);
  const dar = { index: byggSokindex(poster, kategorier), vare };
  for (const q of ["stol", "sto", "grå stol", "hvid stol", "lænestol", "laenestol", "stol under 1000", "xyzzy", "møbler", ""]) assert.deepEqual(forslagFor(har, q, 8), forslagFor(dar, q, 8), q);
});

test("en trasig fil är ingen fil", () => {
  for (const t of ["", "{}", "null", '{"v":2}', '{"v":1,"n":["a"],"p":[]}', "<html>"]) assert.equal(lasSoegefil(t), null, t);
  const fil = lasSoegefil(soegefilText(butik).split("\n")[0])!;
  assert.equal(lasBilder(fil, "[1,2"), false);
  assert.equal(lasBilder(fil, '["a"]'), false);
});
