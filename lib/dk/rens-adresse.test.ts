import { test } from "node:test";
import assert from "node:assert/strict";
import { utanSrsltid } from "../srsltid.ts";
import { RENS_ADRESSE_SKRIPT } from "./rens-adresse.ts";

const koer = (soeg: string) => {
  const location = { search: soeg, pathname: "/produkt/stol", hash: "#omtaler" };
  let ny: string | null = null;
  const history = { state: { a: 1 }, replaceState: (_s: unknown, _t: string, url: string) => void (ny = url) };
  new Function("location", "history", RENS_ADRESSE_SKRIPT)(location, history);
  return ny;
};

test("Googles srsltid fjernes, og resten af adressen står tegn for tegn som før", () => {
  for (const soeg of ["?srsltid=Afm1", "?variant=a&srsltid=Afm1", "?srsltid=Afm1&variant=a,b+c&x=%20", "?a=1&srsltid=x&b=2&srsltid=y"]) {
    assert.equal(koer(soeg), `/produkt/stol${utanSrsltid(soeg)}#omtaler`, soeg);
  }
});

test("uden srsltid røres intet", () => {
  for (const soeg of ["", "?variant=a", "?xsrsltid=1", "?q=srsltid"]) assert.equal(koer(soeg), null, soeg);
});
