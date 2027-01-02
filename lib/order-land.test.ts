// Vilket land en Wix-order hör till (lib/order-land.ts), och att varje ställe som
// läser ordrar har tagit ställning.
// Run: node --test --experimental-strip-types lib/order-land.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { arAnnatLands, arVarOrder, orderLand } from "./order-land.ts";
import { arKop } from "./order-raknas.ts";
import { aggregateSoldUnits } from "./popularity.ts";

test("valutan säger vilket land ordern hör till", () => {
  assert.equal(orderLand({ currency: "SEK" }), "SE");
  assert.equal(orderLand({ currency: "dkk" }), "DK");
  assert.equal(orderLand({ currency: "EUR" }), null);
  for (const o of [{}, { currency: "" }, { currency: 7 }, null, undefined]) assert.equal(orderLand(o), "SE", "utan valuta: svensk, som förut");
});

test("bygget ser bara sina egna ordrar", () => {
  assert.equal(arVarOrder({ currency: "SEK" }), true);
  assert.equal(arVarOrder({}), true);
  assert.equal(arVarOrder({ currency: "DKK" }), false);
  assert.equal(arVarOrder({ currency: "EUR" }), false, "en okänd valuta är ingens order");
});

test("ett larm om en okänd valuta tystnar aldrig, bara ett annat lands", () => {
  assert.equal(arAnnatLands({ currency: "dkk" }), true);
  assert.equal(arAnnatLands({ currency: "sek" }), false);
  assert.equal(arAnnatLands({ currency: "eur" }), false);
});

test("☠️ en dansk order är inget köp i den svenska statistiken", () => {
  assert.equal(arKop({ status: "APPROVED", paymentStatus: "PAID", currency: "DKK" }), false);
  assert.equal(arKop({ status: "APPROVED", paymentStatus: "PAID", currency: "SEK" }), true);
  const sald = aggregateSoldUnits([
    { status: "APPROVED", currency: "SEK", lineItems: [{ quantity: 1, catalogReference: { catalogItemId: "a" } }] },
    { status: "APPROVED", currency: "DKK", lineItems: [{ quantity: 5, catalogReference: { catalogItemId: "a" } }] },
  ]);
  assert.equal(sald.get("a"), 1);
});

// ☠️ Varje fil som anropar Wix ordrar står här, med det som håller andra länders
// ordrar borta. En ny fil fäller provet: läs lib/order-land.ts och ta ställning.
const LASARE: Record<string, { sparr: RegExp } | { alla: string }> = {
  "app/api/admin/resend-order-confirmation/route.ts": { sparr: /await fetchWixOrder\(/ },
  "app/api/wix-webhook/route.ts": { sparr: /!arVarOrder\(/ },
  "lib/dashboard.ts": { sparr: /if \(arKop\(o\)\)/ },
  "lib/dk/kasse/deps.ts": { alla: "skapar och läser bara sina egna ordrar, och laesWixOrdre nekar allt utom danska kronor" },
  "lib/gls-source.ts": { alla: "läser bara postnumret till GLS egen sökning, för ett paket kunden själv har slagit upp" },
  "lib/kassa/wix-kassa.ts": { sparr: /arVarOrder\(/ },
  "lib/medlem/medlemspris.ts": { alla: "skapar och avbryter bara sina egna ordrar" },
  "lib/medlem/wix-ordrar.ts": { alla: "läses bara av liggaren, som prövar med arKop" },
  "lib/order-sync.ts": { sparr: /if \(!arKop\(order\)\)/ },
  "lib/popularity.ts": { sparr: /!arVarOrder\(/ },
  "lib/produktsidor-uppdatera.ts": { alla: "tömmer sidor vars lager ändrats: ett köp i ett annat land drar från samma hylla" },
  "lib/returadress-order.ts": { sparr: /await fetchWixOrder\(/ },
  "lib/trustpilot.ts": { sparr: /arVarOrder\(/ },
  "lib/wix-order-lookup.ts": { alla: "översätter bara ett ordernummer till Wix id" },
  "lib/wix-orders.ts": { sparr: /!arVarOrder\(/ },
};

const kod = (s: string) => s.split("\n").filter((r) => !/^\s*(\/\/|\*|\/\*)/.test(r)).join("\n");
const filer = (katalog: string): string[] =>
  readdirSync(katalog, { withFileTypes: true }).flatMap((d) => {
    const vag = join(katalog, d.name);
    if (d.isDirectory()) return filer(vag);
    return /\.tsx?$/.test(d.name) && !d.name.includes(".test.") ? [vag] : [];
  });

test("☠️ varje ställe som läser Wix ordrar har tagit ställning till landet", () => {
  const traffar = [...filer("lib"), ...filer("app"), ...filer("components")].filter((f) =>
    /ecom\/v1\/orders|ecom\/v1\/fulfillments\/orders|"\/orders\/search"/.test(kod(readFileSync(f, "utf8"))),
  );
  assert.deepEqual(traffar.sort(), Object.keys(LASARE).sort());
  for (const [fil, l] of Object.entries(LASARE)) {
    if ("sparr" in l) assert.match(kod(readFileSync(fil, "utf8")), l.sparr, fil);
  }
});
