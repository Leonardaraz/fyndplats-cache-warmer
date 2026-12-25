import { test } from "node:test";
import assert from "node:assert/strict";
import { byggKatalog, medFoerpris, raknaKurv, startsidansVaror, variantPris, visasForGoogle, type Kategorirad, type Prisrad, type Vararad } from "./katalog.ts";

const vara = (id: string, over: Partial<Vararad> = {}): Vararad => ({
  _id: id, namn: `Vare ${id}`, adress: `vare-${id}`, svenskAdress: `vara-${id}`, aktiv: true, kategori: "borde", ordning: 1,
  titel: "T", beskrivning: "B", text: { intro: "I", punkter: [], mal: [], fragor: [], sakerhet: [] },
  val: [], varianter: [{ id: `${id}-1`, val: [] }], bilder: [{ id: `${id}.jpg`, b: 100, h: 100 }, { id: `${id}-2.jpg`, b: 100, h: 100 }], ...over,
});
const medFarg = (id: string) =>
  vara(id, {
    val: [{ namn: "Farve", varden: [{ namn: "Sort", bilder: [0] }, { namn: "Hvid", bilder: [1] }] }],
    varianter: [{ id: "v1", val: ["Sort"], bild: 0 }, { id: "v2", val: ["Hvid"], bild: 1 }],
  });
const pris = (over: Partial<Prisrad> = {}): Prisrad => ({ varianter: [{ pris: 100, lager: 3 }], pris: 100, saljbar: true, skal: [], ...over });
const kat = (adress: string, varor: string[], over: Partial<Kategorirad> = {}): Kategorirad => ({
  _id: adress, namn: adress, avdelning: "moebler", ordning: 1, titel: "t", beskrivning: "b", varor, ...over,
});
const katalog = (varor: Vararad[], priser: Record<string, Prisrad>, kategorier: Kategorirad[] = []) =>
  byggKatalog(varor, new Map(Object.entries(priser)), kategorier);

test("en vara med pris och lager får ett kort", () => {
  const k = katalog([vara("a")], { a: pris() });
  assert.deepEqual(k.kort.get("a"), {
    id: "a", adress: "vare-a", namn: "Vare a", kategori: "borde", bild: { id: "a.jpg", b: 100, h: 100 }, bild2: { id: "a-2.jpg", b: 100, h: 100 },
    pris: 100, fran: false, iLager: true, kvar: 3,
  });
});

test("☠️ slut hos leverantören: kortet finns kvar som utsålt och går inte att köpa", () => {
  const k = katalog([vara("a")], { a: pris({ varianter: [{ pris: 100, lager: 0 }], saljbar: false }) });
  assert.equal(k.kort.get("a")!.iLager, false);
  assert.equal(raknaKurv([{ v: "a", t: "a-1", n: 1 }], k).rader[0].status, "udsolgt");
});

test("☠️ en vara utan pris, stoppad eller avstängd visas inte i någon lista", () => {
  const stoppad = pris({ varianter: [{ lager: 0 }], pris: undefined, saljbar: false, skal: ["el_eller_batteri"] });
  const k = katalog([vara("a"), vara("b"), vara("c", { aktiv: false })], { b: stoppad, c: pris() }, [kat("borde", ["a", "b", "c"])]);
  assert.deepEqual([...k.kort.keys()], []);
  assert.deepEqual(k.listor.get("borde"), []);
  // Avstängd: sidan finns inte alls. De två andra finns, utan köpknapp.
  assert.deepEqual([...k.adresser.keys()], ["vare-a", "vare-b"]);
});

test("en temasida samlar flera kategorier, en vara i taget ur var och en, och är ingen avdelning", () => {
  const v = (id: string, kategori: string, ordning: number) => vara(id, { kategori, ordning });
  const alla = [v("bur1", "bure", 1), v("bur2", "bure", 2), v("seng1", "senge", 1), v("bord1", "borde", 1)];
  const tema = kat("til-dig-med-hund", ["seng1"], { avdelning: "tema", samler: ["bure", "senge", "findes-ikke"] });
  const k = katalog(alla, Object.fromEntries(alla.map((x) => [x._id, pris()])), [kat("moebler", [], { avdelning: null }), kat("bure", []), kat("senge", []), kat("borde", []), tema]);
  assert.deepEqual(k.listor.get("til-dig-med-hund")!.map((x) => x.id), ["seng1", "bur1", "bur2"]);
  assert.deepEqual(k.avdelningar.map((a) => a._id), ["moebler"]);
  assert.equal(k.listor.get("moebler")!.length, 4);
});

test("varje variant har sitt eget pris och lager, och kortet visar lägsta köpbara", () => {
  const p = pris({ varianter: [{ variant: "v1", pris: 100, lager: 0 }, { variant: "v2", pris: 150, lager: 2 }], pris: 150 });
  const k = katalog([medFarg("a")], { a: p });
  assert.deepEqual(variantPris(p, "v2"), { pris: 150, lager: 2 });
  assert.deepEqual(variantPris(p, "okänd"), { pris: null, lager: 0 });
  assert.deepEqual(variantPris(pris(), "vad som helst"), { pris: 100, lager: 3 });
  const kort = k.kort.get("a")!;
  assert.equal(kort.pris, 150);
  assert.equal(kort.fran, false, "bara en går att köpa: inget Fra");
  const bada = katalog([medFarg("a")], { a: pris({ varianter: [{ variant: "v1", pris: 100, lager: 1 }, { variant: "v2", pris: 150, lager: 2 }] }) });
  assert.equal(bada.kort.get("a")!.fran, true);
});

test("en vara som inte står i kategorins lista kommer efter den, i sin egen ordning", () => {
  const varor = [vara("d", { ordning: 9 }), vara("a", { ordning: 5 }), vara("b", { ordning: 1 }), vara("c", { ordning: 2, kategori: "stole" })];
  const k = katalog(varor, { a: pris(), b: pris(), c: pris(), d: pris() }, [kat("borde", ["d"]), kat("stole", []), kat("moebler", [], { avdelning: null })]);
  assert.deepEqual(k.listor.get("borde")!.map((x) => x.id), ["d", "b", "a"]);
  assert.deepEqual(k.listor.get("stole")!.map((x) => x.id), ["c"]);
  assert.deepEqual(k.listor.get("moebler")!.map((x) => x.id), ["d", "b", "a", "c"]);
});

test("efter de håndplukkede kommer de varer, flest købere er glade for, og resten i deres egen orden", () => {
  const varor = [
    vara("a", { ordning: 1 }),
    vara("b", { ordning: 2, karakter: { antal: 40, snit: 2.1 } }),
    vara("c", { ordning: 3, karakter: { antal: 3, snit: 4.7 } }),
    vara("d", { ordning: 4, karakter: { antal: 12, snit: 4.4 } }),
    vara("e", { ordning: 5, karakter: { antal: 99, snit: 5 } }),
  ];
  const priser = Object.fromEntries(varor.map((v) => [v._id, pris()]));
  const k = katalog(varor, priser, [kat("moebler", [], { avdelning: null }), kat("borde", ["a"])]);
  assert.deepEqual(k.listor.get("borde")!.map((x) => x.id), ["a", "e", "d", "c", "b"]);
  assert.deepEqual(k.kort.get("d")!.omt, { antal: 12, snit: 4.4 });
  assert.equal(k.kort.get("a")!.omt, undefined);
});

test("kategorin följer listans ordning, med de utsålda sist, och avdelningen samlar sina kategorier", () => {
  const slut = pris({ varianter: [{ pris: 100, lager: 0 }], saljbar: false });
  const k = katalog(
    [vara("a"), vara("b"), vara("c", { kategori: "stole" })],
    { a: slut, b: pris(), c: pris() },
    [kat("moebler", [], { avdelning: null }), kat("borde", ["a", "b"], { ordning: 1 }), kat("stole", ["c"], { ordning: 2 })],
  );
  assert.deepEqual(k.listor.get("borde")!.map((x) => x.id), ["b", "a"]);
  assert.deepEqual(k.listor.get("moebler")!.map((x) => x.id), ["b", "c", "a"]);
  assert.deepEqual(k.avdelningar.map((a) => [a._id, a.kategorier.map((x) => x._id)]), [["moebler", ["borde", "stole"]]]);
});

test("en kategori med färre än fem köpbara varor visas inte för Google", () => {
  const varor = ["a", "b", "c", "d", "e"].map((id) => vara(id));
  const alla = Object.fromEntries(varor.map((v) => [v._id, pris()]));
  assert.equal(visasForGoogle(katalog(varor, alla, [kat("borde", varor.map((v) => v._id))]).listor.get("borde")!), true);
  alla.a = pris({ varianter: [{ pris: 1, lager: 0 }], saljbar: false });
  assert.equal(visasForGoogle(katalog(varor, alla, [kat("borde", varor.map((v) => v._id))]).listor.get("borde")!), false);
});

test("☠️ korgens summa räknas ur prislistan, aldrig ur begäran", () => {
  const k = katalog([vara("a"), medFarg("b")], {
    a: pris({ varianter: [{ pris: 199, lager: 5 }], pris: 199 }),
    b: pris({ varianter: [{ variant: "v1", pris: 100, lager: 1 }, { variant: "v2", pris: 150, lager: 9 }] }),
  });
  const r = raknaKurv([{ v: "a", t: "a-1", n: 2, pris: 1 } as never, { v: "b", t: "v2", n: 1 }], k);
  assert.equal(r.sumOre, 54800);
  assert.equal(r.antal, 3);
  assert.equal(r.ok, true);
  assert.deepEqual(r.rader.map((x) => [x.namn, x.val, x.prisOre, x.antal, x.status]), [["Vare a", [], 19900, 2, "ok"], ["Vare b", ["Hvid"], 15000, 1, "ok"]]);
});

test("korgen säger vad som ändrats: färre kvar, utsålt, borta", () => {
  const k = katalog([vara("a"), vara("b")], { a: pris(), b: pris({ varianter: [{ pris: 5, lager: 0 }], saljbar: false }) });
  const r = raknaKurv([{ v: "a", t: "a-1", n: 9 }, { v: "b", t: "b-1", n: 1 }, { v: "x", t: null, n: 1 }], k);
  assert.deepEqual(r.rader.map((x) => [x.status, x.antal]), [["faerre", 3], ["udsolgt", 0], ["vaek", 0]]);
  assert.equal(r.sumOre, 30000);
  assert.equal(r.ok, false, "kunden ska få se ändringen före betalningen");
});

test("samma vara på två rader delar på lagret, och skräp blir ingenting", () => {
  const k = katalog([vara("a")], { a: pris() });
  const r = raknaKurv([{ v: "a", t: "a-1", n: 2 }, { v: "a", t: "a-1", n: 2 }], k);
  assert.deepEqual(r.rader.map((x) => x.antal), [3]);
  for (const skrap of [null, "x", {}, [{ v: 1 }], [{ v: "a", t: "a-1", n: -1 }], [{ v: "a", t: "a-1", n: 1.5 }], [{ v: "a", t: "a-1", n: "2" }]]) {
    assert.deepEqual(raknaKurv(skrap as never, k), { rader: [], sumOre: 0, antal: 0, ok: false });
  }
  assert.equal(raknaKurv(Array.from({ length: 60 }, () => ({ v: "a", t: "a-1", n: 1 })), k).rader.length, 1);
});

test("en vara med val kräver en variant som finns", () => {
  const k = katalog([medFarg("a")], { a: pris({ varianter: [{ variant: "v1", pris: 1, lager: 1 }, { variant: "v2", pris: 1, lager: 1 }] }) });
  assert.deepEqual(raknaKurv([{ v: "a", t: null, n: 1 }, { v: "a", t: "nej", n: 1 }], k).rader.map((x) => x.status), ["vaek", "vaek"]);
});

test("en vara som är för stor för posten säger det i korgen, så att returkostnaden står före köpet", () => {
  const k = katalog([vara("a", { paket: { kg: 5, cm: 60 } }), vara("b", { paket: { kg: 40, cm: 60 } }), vara("c")], { a: pris(), b: pris(), c: pris() });
  assert.deepEqual(raknaKurv(["a", "b", "c"].map((v) => ({ v, t: `${v}-1`, n: 1 })), k).rader.map((r) => r.retur), [undefined, "stor", "ukendt"]);
});

test("startsidans varor: de valda först, slutsålda och okända hoppas över, och raden fylls på", () => {
  const slut = pris({ varianter: [{ pris: 100, lager: 0 }], saljbar: false });
  const k = katalog([vara("a"), vara("b"), vara("c"), vara("d")], { a: pris(), b: slut, c: pris(), d: pris() }, [kat("borde", ["a", "b", "c", "d"])]);
  const reserv = [k.kort.get("a")!, k.kort.get("d")!];
  assert.deepEqual(startsidansVaror(k, ["vare-b", "findes-ikke", "vare-c", "vare-c"], reserv, 3).map((x) => x.id), ["c", "a", "d"]);
  assert.deepEqual(startsidansVaror(k, [], reserv, 1).map((x) => x.id), ["a"]);
});

test("medlemsprisen gælder i kurven, og den almindelige pris følger med", () => {
  const k = katalog([vara("a"), vara("b")], { a: pris({ varianter: [{ pris: 1000, lager: 9, golv: 700 }] }), b: pris({ varianter: [{ pris: 500, lager: 9 }] }) });
  const r = raknaKurv([{ v: "a", t: "a-1", n: 2 }, { v: "b", t: "b-1", n: 1 }], k, 3);
  assert.deepEqual(r.rader.map((x) => [x.prisOre, x.foerOre]), [[97_000, 100_000], [50_000, undefined]]);
  assert.equal(r.sumOre, 2 * 97_000 + 50_000);
  assert.equal(raknaKurv([{ v: "a", t: "a-1", n: 1 }], k).rader[0].prisOre, 100_000);
});

test("☠️ gulvet kommer aldrig med ud: det viser, hvad varen koster os", () => {
  const p = pris({ varianter: [{ pris: 1000, lager: 9, golv: 700 }] });
  const k = katalog([vara("a")], { a: p });
  assert.ok(!/golv|700/.test(JSON.stringify([variantPris(p, "a-1"), k.kort.get("a"), raknaKurv([{ v: "a", t: "a-1", n: 1 }], k, 5)])));
});

test("et tilbud viser førprisen på kortet og varen, og medlemsrabatten lægges ikke oveni", () => {
  const p = medFoerpris(pris({ varianter: [{ pris: 1000, lager: 9, golv: 700, hist: [["2027-03-01", 1200], ["2027-04-20", 1000]] }] }), Date.parse("2027-04-21T10:00:00Z"), "2027-03-15");
  const k = katalog([vara("a")], { a: p });
  assert.deepEqual(variantPris(p, "a-1"), { pris: 1000, lager: 9, foer: 1200 });
  assert.equal(k.kort.get("a")?.foer, 1200);
  assert.equal(raknaKurv([{ v: "a", t: "a-1", n: 1 }], k, 5).rader[0].prisOre, 100_000);
  assert.ok(!JSON.stringify(p).includes("hist"));
});

test("har varianterna forskellige priser, står førprisen kun ved den billigste", () => {
  const k = katalog([medFarg("a")], { a: pris({ varianter: [{ variant: "v1", pris: 1000, lager: 3 }, { variant: "v2", pris: 1500, lager: 3, foer: 1900 }] }) });
  assert.equal(k.kort.get("a")?.foer, undefined);
});

test("dagens fund følger med i kurven, uden medlemsrabat oveni", () => {
  const p: Prisrad = { ...pris({ varianter: [{ pris: 90, lager: 3, golv: 50, foer: 100 }] }), fund: { id: "f1", trin: 2, til: 0 } };
  const k = katalog([vara("a")], { a: p });
  assert.deepEqual([raknaKurv([{ v: "a", t: "a-1", n: 1 }], k, 5).rader[0]].map((r) => [r.prisOre, r.foerOre, r.fund, r.fundTrin]), [[9000, undefined, "f1", 2]]);
  // Den første time er prisen den almindelige, men varen er stadig dagens fund.
  const foerst = katalog([vara("a")], { a: { ...p, varianter: [{ pris: 100, lager: 3, golv: 50 }], fund: { id: "f1", trin: 0, til: 0 } } });
  assert.deepEqual([raknaKurv([{ v: "a", t: "a-1", n: 1 }], foerst, 5).rader[0]].map((r) => [r.prisOre, r.foerOre]), [[10000, undefined]]);
});
