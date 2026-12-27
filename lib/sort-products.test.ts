// Sorteringsdesignen (Leonard 2026-08-08: tre sorteringsval gav samma ordning).
import test from "node:test";
import assert from "node:assert/strict";
import { compareByPopularity, compareByRecommended, createdAtMs, recommendedScore } from "./sort-products.ts";
import { aggregateSoldUnits } from "./popularity.ts";

const NOW = Date.UTC(2026, 7, 8); // fast "idag" — testerna är deterministiska
const DAY = 86_400_000;
// createdAt i µs precis som Wix numericId (lib/products härleder den så).
const prod = (id: string, daysOld: number, popularity: number, onSale = false) => ({
  id,
  createdAt: (NOW - daysOld * DAY) * 1000,
  popularity,
  onSale,
});

test("createdAtMs normaliserar µs (Wix numericId) och lämnar ms orörda", () => {
  assert.equal(createdAtMs({ createdAt: NOW * 1000 }), NOW); // µs → ms
  assert.equal(createdAtMs({ createdAt: NOW }), NOW); // redan ms
  assert.equal(createdAtMs({}), 0);
});

test("Populärast: sålda enheter fallande, nollsäljare ordnas som nyast", () => {
  const list = [prod("gammal-storsäljare", 200, 12), prod("ny-nollare", 1, 0), prod("gammal-nollare", 300, 0), prod("mellansäljare", 50, 3)];
  const sorted = [...list].sort(compareByPopularity).map((p) => p.id);
  assert.deepEqual(sorted, ["gammal-storsäljare", "mellansäljare", "ny-nollare", "gammal-nollare"]);
});

test("Rekommenderat: bästsäljare toppar, men färska nyheter slår gamla nollsäljare", () => {
  const list = [prod("gammal-nollare", 120, 0), prod("nyhet-idag", 0, 0), prod("bästsäljare", 90, 10)];
  const sorted = [...list].sort(compareByRecommended(NOW)).map((p) => p.id);
  // 10 sålda (≈7.2p) > färsk nyhet (2p) > gammal nollare (≈0p)
  assert.deepEqual(sorted, ["bästsäljare", "nyhet-idag", "gammal-nollare"]);
});

test("Rekommenderat: färskhets-skjutsen klingar av och REA ger bara en knuff", () => {
  // Nyhet (0 sålda, idag) slår en månadsgammal en-säljare knappt inte —
  // 1 såld ≈ 2.08p > 2.0p färsk. Försäljning ska vinna över ren färskhet.
  assert.ok(recommendedScore(prod("en-såld", 30, 1), NOW) > recommendedScore(prod("nyhet", 0, 0), NOW));
  // REA bryter lika mellan två annars identiska produkter…
  assert.ok(recommendedScore(prod("rea", 60, 2, true), NOW) > recommendedScore(prod("ej-rea", 60, 2), NOW));
  // …men slår ALDRIG en riktig försäljningsskillnad.
  assert.ok(recommendedScore(prod("säljer-mer", 60, 4), NOW) > recommendedScore(prod("rea-lite", 60, 2, true), NOW));
});

// Varför app/alla-produkter skickar sitt dagMs vidare till ShopBrowser
// (components/shopbrowser.tsx): sidan är ISR-cachad, så dess HTML kan bära
// gårdagens dag i upp till en timme efter midnatt. Räknar klienten ut sin EGEN
// dag sorteras rutnätet om vid hydrering.
//
// Ordningen är dagskänslig av en icke-uppenbar anledning: färskhets-poängen
// (2·e^(−ålder/14)) krymper med tiden medan REA- och omdömespoängen står stilla,
// så deras inbördes förhållande skiftar. Varierar BARA åldern händer ingenting —
// alla produkter åldras lika mycket. Testet pinnar båda halvorna, så en framtida
// omskrivning av recommendedScore inte tyst gör propen onödig eller nödvändig
// utan att någon märker det.
test("Rekommenderat är dagskänsligt när REA möter färskhet — men inte av ålder ensam", () => {
  const bara_alder = [prod("a", 1, 0), prod("b", 20, 0), prod("c", 60, 0)];
  const idag = [...bara_alder].sort(compareByRecommended(NOW)).map((p) => p.id);
  const imorgon = [...bara_alder].sort(compareByRecommended(NOW + DAY)).map((p) => p.id);
  assert.deepEqual(idag, imorgon, "bara ålder varierar → ordningen står still");

  // Färsk utan rea vs något äldre MED rea: rea-knuffen (0,4p) är konstant medan
  // färskhets-försprånget klingar av, så paret byter plats när dagen går.
  const rea = [prod("fersk-utan-rea", 8, 0, false), prod("aldre-med-rea", 20, 0, true)];
  const f0 = recommendedScore(rea[0]!, NOW) - recommendedScore(rea[1]!, NOW);
  const f1 = recommendedScore(rea[0]!, NOW + 30 * DAY) - recommendedScore(rea[1]!, NOW + 30 * DAY);
  assert.ok(f0 > 0, "idag leder den färska");
  assert.ok(f1 < 0, "senare leder rea-produkten — försprånget har klingat av");
  assert.ok(Math.abs(f1) < Math.abs(f0) || f1 < 0, "avståndet krymper över tid");
});

test("stabil ordning: identiska poäng bryts deterministiskt (aldrig hopp mellan renderingar)", () => {
  const a = prod("a", 10, 0);
  const b = { ...prod("b", 10, 0), createdAt: a.createdAt };
  const s1 = [a, b].sort(compareByRecommended(NOW)).map((p) => p.id);
  const s2 = [b, a].sort(compareByRecommended(NOW)).map((p) => p.id);
  assert.deepEqual(s1, s2);
});

test("aggregateSoldUnits: summerar per catalogItemId, hoppar annullerade och katalog-lösa rader", () => {
  const sold = aggregateSoldUnits([
    { lineItems: [{ quantity: 2, catalogReference: { catalogItemId: "p1" } }] },
    { lineItems: [{ quantity: 1, catalogReference: { catalogItemId: "p1" } }, { quantity: 3, catalogReference: { catalogItemId: "p2" } }] },
    { status: "CANCELED", lineItems: [{ quantity: 9, catalogReference: { catalogItemId: "p1" } }] },
    { lineItems: [{ quantity: 5 }] }, // ingen katalogkoppling → hoppa
    { lineItems: [{ catalogReference: { catalogItemId: "p3" } }] }, // qty saknas → 1
  ]);
  assert.equal(sold.get("p1"), 3);
  assert.equal(sold.get("p2"), 3);
  assert.equal(sold.get("p3"), 1);
});

// ── Kategoriblandning (2026-08-16) ─────────────────────────────────────────
// Leonard: "Nyast", "Rekommenderat" och "Populärast" visade samma lista.
// Uppmätt orsak: bara createdAt varierar (popularity 0 för 711 av 716,
// imageScore 60 för alla 716). Blandningen ger de två senare egen karaktär.
import { interleaveByGroup, groupKeyForMix } from "./sort-products.ts";

test("interleaveByGroup – turas om mellan grupper", () => {
  const items = [
    { g: "a", n: 1 }, { g: "a", n: 2 }, { g: "a", n: 3 },
    { g: "b", n: 4 }, { g: "b", n: 5 },
    { g: "c", n: 6 },
  ];
  assert.deepEqual(
    interleaveByGroup(items, (x) => x.g).map((x) => x.n),
    [1, 4, 6, 2, 5, 3],
  );
});

test("interleaveByGroup – tappar aldrig element", () => {
  const items = Array.from({ length: 97 }, (_, i) => ({ g: `g${i % 7}`, n: i }));
  const ut = interleaveByGroup(items, (x) => x.g);
  assert.equal(ut.length, 97);
  assert.deepEqual(new Set(ut.map((x) => x.n)).size, 97);
});

test("interleaveByGroup – behåller ordningen inom en grupp", () => {
  const items = [{ g: "a", n: 1 }, { g: "b", n: 9 }, { g: "a", n: 2 }, { g: "a", n: 3 }];
  const a = interleaveByGroup(items, (x) => x.g).filter((x) => x.g === "a").map((x) => x.n);
  assert.deepEqual(a, [1, 2, 3]);
});

test("interleaveByGroup – deterministisk och tål tom lista", () => {
  const items = [{ g: "b", n: 1 }, { g: "a", n: 2 }];
  assert.deepEqual(interleaveByGroup(items, (x) => x.g), interleaveByGroup(items, (x) => x.g));
  assert.deepEqual(interleaveByGroup([], () => "x"), []);
});

test("interleaveByGroup – en enda grupp lämnas orörd", () => {
  const items = [{ g: "a", n: 1 }, { g: "a", n: 2 }, { g: "a", n: 3 }];
  assert.deepEqual(interleaveByGroup(items, (x) => x.g).map((x) => x.n), [1, 2, 3]);
});

test("groupKeyForMix – hoppar över universella kategorier", () => {
  const uni = new Set(["ALL"]);
  assert.equal(groupKeyForMix({ id: "p1", collectionIds: ["ALL", "husdjur"] }, uni), "husdjur");
});

test("groupKeyForMix – produkt utan meningsfull kategori får en EGEN grupp", () => {
  const uni = new Set(["ALL"]);
  const a = groupKeyForMix({ id: "p1", collectionIds: ["ALL"] }, uni);
  const b = groupKeyForMix({ id: "p2", collectionIds: [] }, uni);
  assert.notEqual(a, b, "okategoriserade får inte klumpas ihop till en enda grupp");
});

test("interleaveByGroup – gruppvikt lyfter tunga grupper först", () => {
  const items = [
    { g: "tom", n: 1 }, { g: "tom", n: 2 },
    { g: "saljer", n: 3 }, { g: "saljer", n: 4 },
  ];
  const vikt = (g: string) => (g === "saljer" ? 5 : 0);
  assert.deepEqual(
    interleaveByGroup(items, (x) => x.g, vikt).map((x) => x.n),
    [3, 1, 4, 2],
    "gruppen med vikt ska öppna listan",
  );
});

test("interleaveByGroup – lika vikt behåller ursprunglig gruppordning", () => {
  const items = [{ g: "a", n: 1 }, { g: "b", n: 2 }, { g: "a", n: 3 }, { g: "b", n: 4 }];
  assert.deepEqual(
    interleaveByGroup(items, (x) => x.g, () => 0).map((x) => x.n),
    interleaveByGroup(items, (x) => x.g).map((x) => x.n),
  );
});

// Beviset som den lokala miljön inte kan ge: utan Wix-nyckel är popularity 0
// för allt, och då ÄR de två listorna identiska. Med verklig säljdata — fem
// produkter med en såld var, precis som i butiken — måste de skilja sig.
import { orderRecommended, orderPopular } from "./sort-products.ts";

function katalog() {
  const p: { id: string; createdAt: number; popularity: number; collectionIds: string[] }[] = [];
  const kategorier = ["kok", "husdjur", "tradgard", "verktyg"];
  for (let i = 0; i < 40; i++) {
    p.push({
      id: `p${i}`,
      createdAt: 1_000_000 - i,               // fallande = p0 nyast
      popularity: 0,
      collectionIds: ["ALL", kategorier[i % 4]],
    });
  }
  // Fem säljare, alla i "verktyg" — en kategori som annars ligger sist.
  for (const i of [7, 11, 15, 19, 23]) p[i].popularity = 1;
  return p;
}

test("orderPopular skiljer sig från orderRecommended när det FINNS försäljning", () => {
  const alla = katalog();
  const uni = new Set(["ALL"]);
  const rek = orderRecommended(alla, uni, 1_000_000).map((x) => x.id);
  const pop = orderPopular(alla, uni).map((x) => x.id);
  assert.notDeepEqual(rek, pop, "listorna måste skilja sig när säljdata finns");
  assert.equal(rek.length, pop.length);
  assert.equal(new Set(pop).size, alla.length, "ingen produkt får tappas");
});

test("orderPopular sätter faktiska säljare först", () => {
  const alla = katalog();
  const pop = orderPopular(alla, new Set(["ALL"]));
  const forst5 = pop.slice(0, 5).map((x) => x.id).sort();
  assert.deepEqual(forst5, ["p11", "p15", "p19", "p23", "p7"]);
});

test("orderPopular lyfter kategorier där det sålts före kategorier utan", () => {
  const alla = katalog();
  const pop = orderPopular(alla, new Set(["ALL"]));
  // Direkt efter de fem säljarna ska en verktygsprodukt komma — dess kategori
  // bär all försäljning och ska därför öppna blandningen.
  const efterSaljarna = pop[5];
  assert.equal(efterSaljarna.collectionIds[1], "verktyg");
});

test("utan försäljning OCH utan omdömen är listorna identiska — och det är korrekt", () => {
  const alla = katalog().map((p) => ({ ...p, popularity: 0 }));
  const uni = new Set(["ALL"]);
  assert.deepEqual(
    orderRecommended(alla, uni, 1_000_000).map((x) => x.id),
    orderPopular(alla, uni).map((x) => x.id),
    "utan data finns inget att skilja dem åt med",
  );
});

// ── Omdömessignalen (Leonard 2026-08-18: "de med flest recensioner och bäst
// betyg är blandat i rekommenderat och populärast") ────────────────────────
//
// Kåren är censurerad (minst 3★ importeras, 87 % femmor, katalogsnitt 4,8) så
// RÅTT snitt rankar brus. Antalet bär bevisvärdet; snittet räknas bara som
// krympt avvikelse från katalogsnittet. Vikterna nedan är designbeslut och
// låses här — ändra dem medvetet eller inte alls.
import { reviewSignal, popularScore } from "./sort-products.ts";

const medOmdomen = (id: string, daysOld: number, popularity: number, count: number, exact = 4.8) => ({
  ...prod(id, daysOld, popularity),
  rating: { count, exact, stars: Math.round(exact), value: "x" },
});

test("reviewSignal: 0 utan omdömen, växer med antalet, aldrig av snittet ensamt", () => {
  assert.equal(reviewSignal(prod("utan", 10, 0)), 0);
  assert.ok(reviewSignal(medOmdomen("fa", 10, 0, 3)) < reviewSignal(medOmdomen("manga", 10, 0, 15)));
  // Många lite-sämre omdömen slår få perfekta: 15×4,0 ska vinna över 2×5,0 —
  // antalet är bevis, snittet i en censurerad kår är det inte.
  assert.ok(reviewSignal(medOmdomen("manga-40", 10, 0, 15, 4.0)) > reviewSignal(medOmdomen("fa-50", 10, 0, 2, 5.0)));
});

test("reviewSignal: belagd avvikelse nedåt sänker, krympningen dämpar små underlag", () => {
  const bra = reviewSignal(medOmdomen("bra", 10, 0, 15, 4.8));
  const samre = reviewSignal(medOmdomen("samre", 10, 0, 15, 4.0));
  assert.ok(samre < bra, "15 st 4,0:or ska ligga under 15 st katalogsnitt");
  // Samma avvikelse på 2 omdömen ska straffas MINDRE än på 15 (krympningen).
  const straff15 = bra - samre;
  const straff2 = reviewSignal(medOmdomen("b2", 10, 0, 2, 4.8)) - reviewSignal(medOmdomen("s2", 10, 0, 2, 4.0));
  assert.ok(straff2 < straff15, "litet underlag → mindre utslag");
});

test("Populärast: egna sälj väger tyngst men omdömen är ombudet", () => {
  // 2 egna sålda (≈3.3p) slår 15 omdömen (≈2.8p) — riktiga kundordrar vinner.
  assert.ok(popularScore(prod("tva-salda", 10, 2)) > popularScore(medOmdomen("omdomesrik", 10, 0, 15)));
  // MEN 15 belagda köp hos leverantören slår 1 egen såld enhet (≈2.1p) —
  // medvetet: ett ensamt sälj på 90 dagar är svagare bevis än 15 omdömen.
  assert.ok(popularScore(medOmdomen("omdomesrik", 10, 0, 15)) > popularScore(prod("en-sald", 10, 1)));
});

test("orderPopular: omdömesrik nollsäljare går i signal-skiktet, före blandningen", () => {
  const alla = katalog();
  // p26 (kategori "tradgard", inga sälj) får 12 omdömen.
  const medRating = alla.map((p) => (p.id === "p26" ? { ...p, rating: { count: 12, exact: 4.9 } } : p));
  const pop = orderPopular(medRating, new Set(["ALL"])).map((x) => x.id);
  // Signal-skiktet: fem säljare (2.08p) + p26 (log1p(12)≈2.56p) — p26 FÖRST.
  assert.deepEqual(pop.slice(0, 6).sort(), ["p11", "p15", "p19", "p23", "p26", "p7"].sort());
  assert.equal(pop[0], "p26");
});

test("Rekommenderat: belagt socialt bevis slår ren färskhet — men inte en bästsäljare", () => {
  // Gammal produkt med 15 omdömen (≈3.3p) > dagsfärsk utan (2p).
  assert.ok(
    recommendedScore(medOmdomen("omdomesrik-gammal", 90, 0, 15), NOW) > recommendedScore(prod("nyhet-idag", 0, 0), NOW),
  );
  // 5 egna sålda (≈5.4p) > 15 omdömen (≈3.3p): egen kassa vinner.
  assert.ok(
    recommendedScore(prod("bastsaljare", 90, 5), NOW) > recommendedScore(medOmdomen("omdomesrik-gammal", 90, 0, 15), NOW),
  );
});

// ── Kategori-id:n är identiteter, inte värden ───────────────────────────────
//
// lib/products.ts:forClient skickar kategori-id:n till klienten som korta
// tokens ("0", "1", …) i stället för 36 tecken långa GUID:er — 165 kB mindre på
// /alla-produkter. Det vilar helt på att ordningsfunktionerna bara jämför
// nycklar för LIKHET, aldrig som text.
//
// Det får inte glida: /alla-produkter förberäknar orderRecommended på servern
// med de riktiga GUID:erna och låter klienten räkna om den ur tokens. Blev de
// två oense skulle rutnätet kastas om vid hydrering. Testet nedan är det som
// upptäcker det, inte kunden.
import { universalCollectionIds } from "./related-pick.ts";

/** Samma omdöpning som forClient: första förekomsten får "0", nästa "1", … */
function iOrdning(ids: readonly string[]): (id: string) => string {
  const karta = new Map<string, string>();
  for (const id of ids) if (!karta.has(id)) karta.set(id, String(karta.size));
  return (id) => karta.get(id) ?? id;
}

/** Motsatt textordning mot originalet — fångar en sortering på nyckelsträngen. */
function baklanges(ids: readonly string[]): (id: string) => string {
  const unika = [...new Set(ids)].sort();
  const karta = new Map(unika.map((id, i) => [id, `z${unika.length - i}`]));
  return (id) => karta.get(id) ?? id;
}

for (const [namn, byggOmdopning] of [
  ["forClients egen numrering", iOrdning],
  ["omvänd textordning", baklanges],
] as const) {
  test(`kategori-id:n är bara identiteter — ${namn} ändrar ingen ordning`, () => {
    const alla = katalog();
    const dop = byggOmdopning(alla.flatMap((p) => p.collectionIds));
    const omdopt = alla.map((p) => ({ ...p, collectionIds: p.collectionIds.map(dop) }));

    // Klienten räknar om "universella kategorier" ur det den fått — frekvensen
    // är oförändrad under en bijektion, så mängden ska ha samma storlek.
    const uniFore = universalCollectionIds(alla);
    const uniEfter = universalCollectionIds(omdopt);
    assert.equal(uniEfter.size, uniFore.size, "lika många universella kategorier");
    assert.ok(uniFore.size > 0, "testkatalogen måste ha en universell kategori");

    assert.deepEqual(
      orderRecommended(omdopt, uniEfter, 1_000_000).map((x) => x.id),
      orderRecommended(alla, uniFore, 1_000_000).map((x) => x.id),
      "Rekommenderat ska ge identisk ordning",
    );
    assert.deepEqual(
      orderPopular(omdopt, uniEfter).map((x) => x.id),
      orderPopular(alla, uniFore).map((x) => x.id),
      "Populärast ska ge identisk ordning",
    );
  });
}

// ── Sorteringsvalen och topparna som listsidan bär (2026-10-14) ─────────────
//
// Leonards rapport: "Nyast" laddade länge. Rutnätet väntade på hela listan
// (/api/lista, 409 kB komprimerad). Nu bär sidan de första korten i varje
// sortering, räknade med samma sorteraLista som webbläsaren.
import { SORTERINGAR, sorteraLista, topparPerSortering, kortForSlugs } from "./sort-products.ts";

function varor() {
  // Samma createdAt för c och d: Nyast avgörs då av id, som förut.
  return [
    { slug: "a", id: "a", name: "Örngott", priceNum: 300, createdAt: 10, collectionIds: ["ALL", "hem"] },
    { slug: "b", id: "b", name: "Bord", priceNum: 100, createdAt: 30, collectionIds: ["ALL", "mobler"] },
    { slug: "c", id: "c", name: "Ask", priceNum: 200, createdAt: 20, collectionIds: ["ALL", "hem"] },
    { slug: "d", id: "d", name: "Ägg", priceNum: 100, createdAt: 20, collectionIds: ["ALL", "kok"] },
  ];
}

test("sorteringsvalen är de sex i väljaren", () => {
  assert.deepEqual([...SORTERINGAR], ["img", "new", "pop", "price-asc", "price-desc", "name"]);
});

test("sorteraLista: samma ordningar som rutnätet räknade förut", () => {
  const v = varor();
  const uni = new Set(["ALL"]);
  const slugs = (s: string) => sorteraLista(v, s, uni, 1_000_000).map((p) => p.slug);
  // Nyast: createdAt fallande, lika datum på id.
  assert.deepEqual(slugs("new"), ["b", "c", "d", "a"]);
  // Lika pris behåller listans egen ordning (sorteringen är stabil).
  assert.deepEqual(slugs("price-asc"), ["b", "d", "c", "a"]);
  assert.deepEqual(slugs("price-desc"), ["a", "c", "b", "d"]);
  // Svensk ordning: å, ä och ö sist.
  assert.deepEqual(slugs("name"), ["c", "b", "d", "a"]);
  // Okänt val (söksidans "rel"): listans egen ordning, i en ny lista.
  const rel = sorteraLista(v, "rel", uni, 1_000_000);
  assert.deepEqual(rel.map((p) => p.slug), ["a", "b", "c", "d"]);
  assert.notEqual(rel, v);
  // Rekommenderat och Populärast är de vanliga ordningarna.
  assert.deepEqual(sorteraLista(v, "img", uni, 1_000_000), orderRecommended(v, uni, 1_000_000));
  assert.deepEqual(sorteraLista(v, "pop", uni, 1_000_000), orderPopular(v, uni));
});

test("topparna är de första korten i varje sortering utom sidans egen", () => {
  const v = varor();
  const uni = new Set(["ALL"]);
  const toppar = topparPerSortering(v, uni, 1_000_000, 2, "img");
  assert.deepEqual(Object.keys(toppar).sort(), ["name", "new", "pop", "price-asc", "price-desc"]);
  for (const s of ["new", "pop", "price-asc", "price-desc", "name"] as const) {
    assert.deepEqual(toppar[s], sorteraLista(v, s, uni, 1_000_000).slice(0, 2).map((p) => p.slug), s);
  }
});

test("korten för en topp tas ur sidans kort och de extra, och en lucka ger null", () => {
  const sidan = [{ slug: "a", n: 1 }, { slug: "b", n: 2 }];
  const extra = [{ slug: "c", n: 3 }];
  assert.deepEqual(kortForSlugs(["c", "a"], sidan, extra), [{ slug: "c", n: 3 }, { slug: "a", n: 1 }]);
  assert.equal(kortForSlugs(["a", "x"], sidan, extra), null);
  assert.deepEqual(kortForSlugs(["b"], sidan, undefined), [{ slug: "b", n: 2 }]);
});

// Pergolor började med beslag och takdukar (granskat 2026-12-27): de har flest
// omdömen. Den som söker på pergola vill se en pergola först.
test("delar kommer efter själva varorna i Rekommenderat, i samma inbördes ordning", () => {
  const varor = [
    { id: "fäste", collectionIds: ["a"], rating: { count: 40, exact: 5 }, sist: true },
    { id: "pergola", collectionIds: ["a"], createdAt: 1 },
    { id: "takduk", collectionIds: ["b"], rating: { count: 20, exact: 5 }, sist: true },
    { id: "pergola med tak", collectionIds: ["a"], rating: { count: 2, exact: 5 }, createdAt: 2 },
  ];
  const uni = new Set<string>();
  assert.deepEqual(orderRecommended(varor, uni, 1_000_000).map((x) => x.id), ["pergola med tak", "pergola", "fäste", "takduk"]);
  // Utan märkta varor är ordningen den som den alltid har varit.
  const utan = varor.map((v) => ({ ...v, sist: undefined }));
  assert.deepEqual(orderRecommended(utan, uni, 1_000_000).map((x) => x.id)[0], "fäste");
  // "Populärast" är ett rankat påstående och rörs inte.
  assert.deepEqual(orderPopular(varor, uni).map((x) => x.id), orderPopular(utan, uni).map((x) => x.id));
});
