import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { arSvenskOrder, orderLand } from "./order-land";

describe("orderLand", () => {
  it("valutan säger vilket land ordern hör till", () => {
    expect(orderLand({ currency: "SEK" })).toBe("SE");
    expect(orderLand({ currency: "DKK" })).toBe("DK");
    expect(orderLand({ currency: " dkk " })).toBe("DK");
  });

  it("en order utan valuta är svensk, som före 2026-12-24", () => {
    for (const o of [{}, { currency: "" }, { currency: null }, null, undefined]) {
      expect(orderLand(o)).toBe("SE");
    }
  });

  it("☠️ en okänd valuta är inget land, så ingen butik tar ordern som sin", () => {
    expect(orderLand({ currency: "EUR" })).toBeNull();
    expect(arSvenskOrder({ currency: "EUR" })).toBe(false);
  });

  it("arSvenskOrder", () => {
    expect(arSvenskOrder({ currency: "SEK" })).toBe(true);
    expect(arSvenskOrder({})).toBe(true);
    expect(arSvenskOrder({ currency: "DKK" })).toBe(false);
  });
});

// ☠️ En spärr man måste komma ihåg glöms bort. Den som läser ordrar får bara de
// svenska om inget annat sägs, och de som läser alla länder står här.
describe("vem som läser ordrar från alla länder", () => {
  const ROT = join(__dirname, "..", "..");
  const kod = (katalog: string): string[] =>
    readdirSync(join(ROT, katalog)).flatMap((namn) => {
      const full = join(ROT, katalog, namn);
      if (statSync(full).isDirectory()) return kod(relative(ROT, full));
      return /\.tsx?$/.test(namn) && !namn.includes(".test.") ? [relative(ROT, full)] : [];
    });
  const filer = [...kod("lib"), ...kod("app")].map((f) => ({ f, s: readFileSync(join(ROT, f), "utf8") }));

  it("bara vakten, återhämtningen och bildskyddet", () => {
    expect(filer.filter(({ s }) => /land: "alla"/.test(s)).map(({ f }) => f).sort()).toEqual([
      "app/api/cron/order-backfill/route.ts",
      "app/api/cron/order-guard/route.ts",
      "lib/aosom/media-cleanup.ts",
    ]);
  });

  it("ingen läser Wix ordrar vid sidan av lib/wix/orders.ts", () => {
    const direkt = filer.filter(({ s }) => /\$\{\w+\}\/ecom\/v1\/orders|wixapis\.com\/ecom\/v1\/orders/.test(s)).map(({ f }) => f);
    expect(direkt).toEqual(["lib/wix/orders.ts"]);
  });
});
