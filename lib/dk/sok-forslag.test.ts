// Det som visas i sökrutan bredvid varorna: sökförslag, kategorier och priset i frågan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { byggSokindex, prisI, sokMed, type Sokpost } from "./sok.ts";
import { exempelord, sokkategorier, sokord } from "./sok-forslag.ts";

const KAT = [
  { id: "moebler", namn: "Møbler", sokord: [], avdelning: null },
  { id: "kontorstole", namn: "Kontorstole", sokord: ["kontorstol", "skrivebordsstol"], avdelning: "moebler" },
  { id: "laenestole", namn: "Lænestole", sokord: ["lænestol", "øreklapstol"], avdelning: "moebler" },
  { id: "sofaborde", namn: "Sofaborde og indskudsborde", sokord: ["sofabord"], avdelning: "moebler" },
  { id: "sofaer", namn: "Sofaer", sokord: ["sofa", "2-personers sofa"], avdelning: "moebler" },
  { id: "hynder", namn: "Hynder til havestole", sokord: ["stolehynde"], avdelning: "have" },
  { id: "tom", namn: "Stoleben", sokord: ["stoleben"], avdelning: "moebler" },
];
let n = 0;
const v = (namn: string, kategori: string, pris: number, antal = 1): Sokpost[] => Array.from({ length: antal }, () => ({ id: `v${n++}`, namn, kategori, val: [], iLager: true, omtalt: 0, pris }));
const index = byggSokindex(
  [
    ...v("Kontorstol i net", "kontorstole", 899, 6),
    ...v("Kontorstole, 2 stk.", "kontorstole", 1499, 2),
    ...v("Lænestol i fløjl", "laenestole", 1899, 4),
    ...v("Sofabord i eg", "sofaborde", 799, 4),
    ...v("Grå sofa til to", "sofaer", 2499, 5),
    ...v("Hynde til havestol", "hynder", 199, 3),
    ...v("Stol i træ", "laenestole", 399, 3),
    ...v("Pude til kontor, læne og have", "hynder", 99),
  ],
  KAT,
);

test("sökförslagen är orden som börjar så eller slutar med ordet, vanligast först och i en form", () => {
  assert.deepEqual(sokord(index, "stol", 3), ["kontorstol", "lænestol"], "havestolen nämns bara");
  assert.deepEqual(sokord(index, "sof", 3), ["sofa", "sofabord"]);
  assert.deepEqual(sokord(index, "sofa", 3), ["sofabord"], "ordet självt är inget förslag");
  assert.deepEqual(sokord(index, "laen", 3), ["lænestol"], "utan æ");
});

test("kategorierna för ett brett ord är de som slutar med det, störst först", () => {
  assert.deepEqual(sokkategorier(index, "stol", 2), ["kontorstole", "laenestole"], "inte hynder til havestole");
});

test("inget förslag efter ett pris, och inget som upprepar ordet före", () => {
  assert.deepEqual(sokord(index, "under 200 kr", 3), []);
  assert.deepEqual(sokord(index, "stol til so", 3), [], "bara färg och mått får stå före");
});

test("med ett ord före föreslås bara det som ger varor", () => {
  assert.deepEqual(sokord(index, "grå so", 3), ["grå sofa"]);
  assert.deepEqual(sokord(index, "s", 3), []);
  assert.deepEqual(sokord(index, "xyzzy", 3), []);
});

test("kategorierna: ordets egen först, aldrig en tom, och en fras ger sin", () => {
  assert.deepEqual(sokkategorier(index, "kontorstol", 3), ["kontorstole"]);
  assert.deepEqual(sokkategorier(index, "sofa", 3), ["sofaer", "sofaborde"]);
  assert.deepEqual(sokkategorier(index, "2-personers sofa", 3)[0], "sofaer");
  assert.deepEqual(sokkategorier(index, "møbler", 3), ["moebler"]);
  assert.ok(!sokkategorier(index, "stoleben", 3).includes("tom"));
  assert.deepEqual(sokkategorier(index, "øreklapstol", 3), ["laenestole"], "ett sökord");
  assert.deepEqual(sokkategorier(index, "k", 3), []);
});

test("den tomma rutans exempel är den största kategorin på varje avdelning", () => {
  assert.deepEqual(exempelord(index, 3), ["kontorstol", "stolehynde"]);
});

test("priset i frågan", () => {
  assert.deepEqual(prisI("sofa under 3000"), { fraga: "sofa", max: 3000 });
  assert.deepEqual(prisI("sofa under 3.000 kr."), { fraga: "sofa", max: 3000 });
  assert.deepEqual(prisI("lænestol max 1500 kroner"), { fraga: "lænestol", max: 1500 });
  assert.deepEqual(prisI("sofa over 2000 kr"), { fraga: "sofa", min: 2000 });
  assert.deepEqual(prisI("sofa 1000-3000 kr"), { fraga: "sofa", min: 1000, max: 3000 });
  for (const q of ["skab under 60 cm", "spisebord 120 cm", "gåbånd til under skrivebordet", "sofa", "trailer 750 kg", "stol op til 150 kg", "bord 100-200 cm", "Skærmarm op til 32\", bordklemme", "Akvariefilter 1000 l/t, under 38 dB", "stol op til 150"]) assert.deepEqual(prisI(q), { fraga: q }, q);
});

test("sökningen håller sig till priset, och säger när inget finns för det", () => {
  const s = sokMed(index, "stol under 1000");
  assert.ok(s.ids.length > 0);
  assert.deepEqual(s.pris, { max: 1000 });
  assert.ok(s.ids.every((id) => !["v8", "v9", "v10", "v11"].includes(id)), "lænestolen för 1 899 kr är inte med");
  const ingen = sokMed(index, "sofa under 100");
  assert.deepEqual(ingen.ids, []);
  assert.ok((ingen.utenPris ?? 0) > 0, "så många finns utan priset");
});
