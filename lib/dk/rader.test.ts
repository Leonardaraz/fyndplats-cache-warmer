import { test } from "node:test";
import assert from "node:assert/strict";
import { tillKategori, tillPris, tillVara } from "./rader.ts";

const hel = {
  _id: "p1", namn: "Bord", adress: "bord", svenskAdress: "bord-se", aktiv: true, kategori: "borde", ordning: 2, titel: "Bord", beskrivning: "Et bord",
  text: { intro: "Et bord.", punkter: ["a"], mal: [["Mål", "1 cm"]], fragor: [["Q", "A"]], sakerhet: [] },
  val: [{ namn: "Farve", varden: [{ namn: "Sort", bilder: [0] }] }], varianter: [{ id: "v1", val: ["Sort"], bild: 0 }], bilder: [{ id: "x.jpg", b: 10, h: 20 }],
};

test("en hel rad läses som den är", () => {
  const v = tillVara(hel)!;
  assert.equal(v.adress, "bord");
  assert.deepEqual(v.text.mal, [["Mål", "1 cm"]]);
  assert.deepEqual(v.varianter, [{ id: "v1", val: ["Sort"], bild: 0 }]);
});

test("☠️ en trasig rad blir ingen vara, i stället för att fälla sidan", () => {
  for (const over of [{ _id: "" }, { adress: "" }, { namn: null }, { varianter: [] }, { varianter: "x" }, { bilder: null }, { adress: "Bord med mellanslag" }]) {
    assert.equal(tillVara({ ...hel, ...over } as never), null, JSON.stringify(over));
  }
  assert.equal(tillVara(null as never), null);
});

test("producentens karakter: antal og snit med én decimal, og et umuligt tal vises ikke", () => {
  assert.deepEqual(tillVara({ ...hel, karakter: { snit: 4.66, antal: 212 } })!.karakter, { antal: 212, snit: 4.7 });
  for (const k of [undefined, null, {}, { snit: 5, antal: 0 }, { snit: 7, antal: 3 }, { snit: 4, antal: 2.5 }, { antal: 3 }]) assert.equal("karakter" in tillVara({ ...hel, karakter: k })!, false, JSON.stringify(k));
});

test("varans film följer med, och en trasig film gör inget", () => {
  const film = { id: "x_film", b: 1280, h: 720, sek: 18, filer: [{ url: "https://video.wixstatic.com/video/x_film/720p/mp4/file.mp4", b: 1280, h: 720 }] };
  assert.deepEqual(tillVara({ ...hel, video: film })!.film, film);
  for (const video of [undefined, {}, { ...film, filer: [] }]) assert.equal("film" in tillVara({ ...hel, video })!, false);
});

test("listans rad bär bara kortets bilder, och en hel rad har alla", () => {
  const { bilder, ...utan } = hel;
  const kort = [{ id: "x.jpg", b: 10, h: 20 }, { id: "y.jpg", b: 10, h: 20 }];
  assert.deepEqual(tillVara({ ...utan, kortbilder: kort })!.bilder, kort);
  assert.deepEqual(tillVara({ ...hel, kortbilder: kort })!.bilder, bilder);
});

test("fält som saknas får ett tomt värde, och varan är av tills någon slår på den", () => {
  const v = tillVara({ ...hel, text: undefined, val: undefined, aktiv: undefined })!;
  assert.deepEqual(v.text, { intro: "", punkter: [], mal: [], fragor: [], sakerhet: [] });
  assert.deepEqual(v.val, []);
  assert.equal(v.aktiv, false);
});

test("prisraden: motorns rad, och allt annat är stoppat", () => {
  assert.deepEqual(tillPris({ _id: "p1", pris: 100, saljbar: true, skal: [], varianter: [{ pris: 100, lager: 2 }] }), { pris: 100, saljbar: true, skal: [], varianter: [{ pris: 100, lager: 2 }] });
  assert.deepEqual(tillPris({ _id: "p1" }), { saljbar: false, skal: [], varianter: [] });
  // Ett pris som inte är ett positivt tal är inget pris.
  assert.deepEqual(tillPris({ varianter: [{ variant: "a", pris: "100", lager: 2 }, { variant: "b", pris: 0, lager: 2 }, { variant: "c", pris: 5, lager: -3 }] } as never).varianter, [
    { variant: "a", lager: 2 }, { variant: "b", lager: 2 }, { variant: "c", pris: 5, lager: 0 },
  ]);
});

test("kategorin: avdelningen är tom på en avdelning", () => {
  const k = { _id: "borde", namn: "Borde", avdelning: "moebler", ordning: 1, titel: "Borde", beskrivning: "b", varor: ["p1", 3] };
  assert.deepEqual(tillKategori(k)!.varor, ["p1"]);
  assert.equal(tillKategori({ ...k, avdelning: "" })!.avdelning, null);
  assert.equal(tillKategori({ ...k, _id: "Fel adress" }), null);
});

test("kategorins egen bild följer med, och en trasig bild gör inget", () => {
  const k = { _id: "borde", namn: "Borde", varor: ["p1"] };
  assert.deepEqual(tillKategori({ ...k, bild: { id: "a.jpg", b: 10, h: 20 } })!.bild, { id: "a.jpg", b: 10, h: 20 });
  assert.equal(tillKategori({ ...k, bild: { id: "a.jpg" } })!.bild, undefined);
  assert.equal(tillKategori(k)!.bild, undefined);
});

test("et tomt valg beholder sin plads, så størrelsen ikke bliver til farven", () => {
  const med = (val: unknown) => tillVara({ ...hel, varianter: [{ id: "v1", val }] })?.varianter[0].val;
  assert.deepEqual(med(["", "205 cm"]), ["", "205 cm"]);
  assert.deepEqual(med([""]), [], "ingen valg er ingen valg");
  assert.deepEqual(med(undefined), []);
});
