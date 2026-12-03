// Run: node --test --experimental-strip-types lib/katalog-kopia.test.ts
//
// Katalogens kopia (lib/katalog-kopia.ts). Mätt 2026-12-02: en ny instans
// hämtade hela katalogen från Wix (93 anrop, 33 s) innan den kunde rita en
// listsida, och efter en deploy gjorde många instanser det samtidigt.
import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  HAMTNING_MS,
  KOPIA_BIT_BYTE,
  KOPIA_MAX_ALDER_MS,
  lasKatalogKopia,
  markeraHamtning,
  pagaendeHamtning,
  slappHamtning,
  sparaKatalogKopia,
  vantaPaKatalogKopia,
  type Lager,
} from "./katalog-kopia.ts";

/** Ett lager i minnet. `tappa` låter de n första skrivningarna försvinna, som när paketet ger upp efter 500 ms. */
function minneslager(o: { tappa?: number } = {}): Lager & { data: Map<string, unknown>; skrivningar: number } {
  const data = new Map<string, unknown>();
  let tappa = o.tappa ?? 0;
  return {
    data,
    skrivningar: 0,
    async get(k) {
      return data.has(k) ? structuredClone(data.get(k)) : undefined;
    },
    async set(k, v) {
      this.skrivningar++;
      if (tappa > 0) {
        tappa--;
        return;
      }
      data.set(k, structuredClone(v));
    },
  };
}

const NU = Date.UTC(2026, 11, 2, 21, 0, 0);
const varor = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `id-${i}`, slug: `vara-${i}`, name: `Vara ${i}`, priceNum: 100 + i }));

test("en sparad kopia läses tillbaka lika, med sin ålder", async () => {
  const lager = minneslager();
  const lista = varor(50);
  const s = await sparaKatalogKopia(lista, NU - 60_000, { lager, deploy: "dpl_a" });
  assert.equal(s?.status, "sparad");
  const k = await lasKatalogKopia({ lager, deploy: "dpl_a", nu: () => NU });
  assert.ok(k);
  assert.deepEqual(k.lista, lista);
  assert.equal(k.byggd, NU - 60_000);
});

test("en stor katalog sparas i flera bitar och sätts ihop rätt", async () => {
  const lager = minneslager();
  // Slumpad text går inte att packa: över 1,5 MB gzip blir minst tre bitar.
  const lista = Array.from({ length: 300 }, (_, i) => ({ id: `id-${i}`, text: randomBytes(4000).toString("hex") }));
  const s = await sparaKatalogKopia(lista, NU, { lager, deploy: "dpl_a" });
  assert.equal(s?.status, "sparad");
  assert.ok(s && s.status === "sparad" && s.delar >= 3, `delar: ${s && s.status === "sparad" ? s.delar : "-"}`);
  assert.ok(s && s.status === "sparad" && s.gzByte > 2 * KOPIA_BIT_BYTE);
  const k = await lasKatalogKopia({ lager, deploy: "dpl_a", nu: () => NU });
  assert.deepEqual(k?.lista, lista);
});

test("en kopia äldre än gränsen läses inte, och en från framtiden inte heller", async () => {
  const lager = minneslager();
  await sparaKatalogKopia(varor(5), NU - KOPIA_MAX_ALDER_MS - 1, { lager, deploy: "dpl_a" });
  assert.equal(await lasKatalogKopia({ lager, deploy: "dpl_a", nu: () => NU }), null);
  const lager2 = minneslager();
  await sparaKatalogKopia(varor(5), NU + 60_000, { lager: lager2, deploy: "dpl_a" });
  assert.equal(await lasKatalogKopia({ lager: lager2, deploy: "dpl_a", nu: () => NU }), null);
});

test("en annan deploys kopia läses aldrig", async () => {
  const lager = minneslager();
  await sparaKatalogKopia(varor(5), NU, { lager, deploy: "dpl_gammal" });
  assert.equal(await lasKatalogKopia({ lager, deploy: "dpl_ny", nu: () => NU }), null);
});

test("en bit som saknas eller är ändrad gör att kopian inte används", async () => {
  const lager = minneslager();
  const lista = Array.from({ length: 300 }, (_, i) => ({ id: `id-${i}`, text: randomBytes(4000).toString("hex") }));
  await sparaKatalogKopia(lista, NU, { lager, deploy: "dpl_a" });
  const bitar = [...lager.data.keys()].filter((k) => /:\d+$/.test(k));
  assert.ok(bitar.length >= 3);
  const forsta = lager.data.get(bitar[0]) as string;
  lager.data.set(bitar[0], `${forsta.slice(0, -4)}AAAA`);
  assert.equal(await lasKatalogKopia({ lager, deploy: "dpl_a", nu: () => NU }), null);
  lager.data.delete(bitar[0]);
  assert.equal(await lasKatalogKopia({ lager, deploy: "dpl_a", nu: () => NU }), null);
});

test("en skrivning som tappas skrivs om, och pekaren skrivs först när bitarna finns", async () => {
  const lager = minneslager({ tappa: 1 });
  const s = await sparaKatalogKopia(varor(20), NU, { lager, deploy: "dpl_a" });
  assert.equal(s?.status, "sparad");
  assert.deepEqual((await lasKatalogKopia({ lager, deploy: "dpl_a", nu: () => NU }))?.lista, varor(20));
  // Tappas allt blir det ingen kopia, och ingen pekare.
  const tappar = minneslager({ tappa: 1000 });
  assert.equal(await sparaKatalogKopia(varor(20), NU, { lager: tappar, deploy: "dpl_a" }), null);
  assert.equal(await lasKatalogKopia({ lager: tappar, deploy: "dpl_a", nu: () => NU }), null);
});

test("en äldre hämtning skriver inte över en nyare kopia", async () => {
  const lager = minneslager();
  await sparaKatalogKopia(varor(10), NU, { lager, deploy: "dpl_a" });
  assert.deepEqual(await sparaKatalogKopia(varor(3), NU - 5_000, { lager, deploy: "dpl_a" }), { status: "nyare" });
  assert.equal((await lasKatalogKopia({ lager, deploy: "dpl_a", nu: () => NU }))?.lista.length, 10);
  // En tom lista sparas aldrig.
  assert.equal(await sparaKatalogKopia([], NU + 1, { lager, deploy: "dpl_a" }), null);
});

test("låset gäller i HAMTNING_MS och kan släppas", async () => {
  const lager = minneslager();
  assert.equal(await pagaendeHamtning({ lager, deploy: "dpl_a", nu: () => NU }), null);
  await markeraHamtning({ lager, deploy: "dpl_a", nu: () => NU });
  assert.equal(await pagaendeHamtning({ lager, deploy: "dpl_a", nu: () => NU + 10_000 }), NU);
  assert.equal(await pagaendeHamtning({ lager, deploy: "dpl_a", nu: () => NU + HAMTNING_MS }), null);
  await slappHamtning({ lager, deploy: "dpl_a" });
  assert.equal(await pagaendeHamtning({ lager, deploy: "dpl_a", nu: () => NU + 10_000 }), null);
  // Låset hör till sin deploy.
  await markeraHamtning({ lager, deploy: "dpl_a", nu: () => NU });
  assert.equal(await pagaendeHamtning({ lager, deploy: "dpl_b", nu: () => NU }), null);
});

test("den som väntar får kopian när den andra instansen sparat den", async () => {
  const lager = minneslager();
  let klocka = NU;
  await markeraHamtning({ lager, deploy: "dpl_a", nu: () => klocka });
  let varv = 0;
  const k = await vantaPaKatalogKopia(NU, {
    lager,
    deploy: "dpl_a",
    nu: () => klocka,
    sov: async (ms) => {
      klocka += ms;
      if (++varv === 3) await sparaKatalogKopia(varor(7), NU, { lager, deploy: "dpl_a" });
    },
  });
  assert.equal(k?.lista.length, 7);
  assert.equal(varv, 3);
});

test("den som väntar slutar när låset släpps eller går ut, och hämtar då själv", async () => {
  const lager = minneslager();
  let klocka = NU;
  await markeraHamtning({ lager, deploy: "dpl_a", nu: () => klocka });
  let varv = 0;
  const slappt = await vantaPaKatalogKopia(NU, {
    lager,
    deploy: "dpl_a",
    nu: () => klocka,
    sov: async (ms) => {
      klocka += ms;
      if (++varv === 2) await slappHamtning({ lager, deploy: "dpl_a" });
    },
  });
  assert.equal(slappt, null);
  assert.equal(varv, 2);

  const lager2 = minneslager();
  klocka = NU;
  await markeraHamtning({ lager: lager2, deploy: "dpl_a", nu: () => klocka });
  let sovit = 0;
  const utgangen = await vantaPaKatalogKopia(NU, { lager: lager2, deploy: "dpl_a", nu: () => klocka, sov: async (ms) => { klocka += ms; sovit += ms; } });
  assert.equal(utgangen, null);
  assert.ok(sovit <= HAMTNING_MS, `väntade ${sovit} ms`);
});

test("ett lager som kastar ger ingen kopia, inget lås och inget fel uppåt", async () => {
  const trasigt: Lager = { get: async () => { throw new Error("nere"); }, set: async () => { throw new Error("nere"); } };
  assert.equal(await lasKatalogKopia({ lager: trasigt, deploy: "dpl_a", nu: () => NU }), null);
  assert.equal(await sparaKatalogKopia(varor(3), NU, { lager: trasigt, deploy: "dpl_a" }), null);
  assert.equal(await pagaendeHamtning({ lager: trasigt, deploy: "dpl_a" }), null);
  await markeraHamtning({ lager: trasigt, deploy: "dpl_a" });
  await slappHamtning({ lager: trasigt, deploy: "dpl_a" });
});

// --- Var kopian används (lib/products.ts) -----------------------------------

const products = readFileSync(join(import.meta.dirname, "products.ts"), "utf8");

test("en ny instans läser kopian först, väntar på en pågående hämtning, och hämtar sist själv", () => {
  assert.match(products, /productsPromise = hamtaKatalog\(\);/);
  const hamta = products.slice(products.indexOf("async function hamtaKatalog()"), products.indexOf("// Promise-cached so concurrent callers"));
  const ordning = ["lasKatalogKopia()", "pagaendeHamtning()", "vantaPaKatalogKopia(startad)", "markeraHamtning()", "fetchProducts()"].map((s) => hamta.indexOf(s));
  assert.ok(ordning.every((i) => i > 0), `saknas: ${ordning}`);
  assert.deepEqual([...ordning].sort((a, b) => a - b), ordning, "fel ordning i hamtaKatalog");
  assert.match(hamta, /if \(DEGRADERADE\.has\(lista\)\) await slappHamtning\(\);/);
});

test("kopian sätter katalogens ålder, och förnyelsen går alltid till Wix", () => {
  assert.match(products, /function franKopian[\s\S]*?katalogHamtad = k\.byggd;/);
  const fornya = products.slice(products.indexOf("async function farskEllerBehallen"), products.indexOf("export async function getProductsFarska"));
  assert.match(fornya, /const ny = await fetchProducts\(\);/);
  assert.doesNotMatch(fornya, /hamtaKatalog\(|lasKatalogKopia\(/);
});

test("bara en hel hämtning sparas: inte kapad, inte reservlistan, och med försäljning och färger", () => {
  assert.match(products, /if \(unique\.length && !DEGRADERADE\.has\(unique\) && sidovagnarHela\) sparaKopianIBakgrunden\(unique, start\);/);
  assert.match(products, /const sold = await sidovagnar\.salda;\s*if \(!sold\) sidovagnarHela = false;/);
  assert.match(products, /const farger = await sidovagnar\.farger;\s*if \(!farger\) sidovagnarHela = false;/);
  // Sparningen hålls vid liv efter svaret.
  assert.match(products, /waitUntil\(sparning\);/);
});
