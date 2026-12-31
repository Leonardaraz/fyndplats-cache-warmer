// Avdelningarnas rutnät har inget hål i sista raden (2026-12-31).
//
// /butik fick en sista ruta, "Hela sortimentet", när avdelningarna var elva: 4 + 4 + 4.
// Med tretton avdelningar blev den fjortonde rutan, och halva sista raden stod tom på
// datorn i sex veckor. Därför räknar stilen, inte vi: sista rutan tar så många spalter
// som är kvar, hur många avdelningarna än är.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const las = (...p: string[]) => readFileSync(join(import.meta.dirname, "..", ...p), "utf8");

/** Hur många spalter den sista av `antal` rutor tar i ett rutnät med `spalter` spalter. */
function sistaSpann(css: string, ruta: string, spalter: number, antal: number): number {
  for (let rest = 1; rest < spalter; rest++) {
    if (antal % spalter !== rest) continue;
    const m = new RegExp(`${ruta}:nth-child\\(${spalter}n\\+${rest}\\)\\{--s:(\\d)\\}`).exec(css);
    return m ? Number(m[1]) : 1;
  }
  return 1;
}

describe("avdelningarnas rutnät", () => {
  for (const [sida, css, ruta, rutnat] of [
    ["/butik", las("app", "butik", "butik.css"), "\\.b2-avd-alla", [4, 3, 2]],
    ["/omoss", las("app", "globals.css"), "\\.om-kat-alla", [5, 3, 2]],
  ] as const) {
    it(`${sida}: sista raden är full med 8 till 20 avdelningar`, () => {
      for (const spalter of rutnat) {
        assert.match(css, new RegExp(`repeat\\(${spalter},`), `${spalter} spalter`);
        for (let avdelningar = 8; avdelningar <= 20; avdelningar++) {
          const rutor = avdelningar + 1;
          const upptaget = rutor - 1 + sistaSpann(css, ruta, spalter, rutor);
          assert.equal(upptaget % spalter, 0, `${avdelningar} avdelningar i ${spalter} spalter`);
        }
      }
    });
  }

  it("båda sidorna har rutan, sist", () => {
    for (const [fil, klass] of [["butik", "b2-avd-alla"], ["omoss", "om-kat-alla"]]) {
      const sida = las("app", fil, "page.tsx");
      assert.match(sida, new RegExp(`\\)\\}\\s*(?:\\{/\\*[\\s\\S]*?\\*/\\}\\s*)?<(?:PrefetchLink|a) className="[a-z0-9- ]*${klass}" href="/alla-produkter">`), fil);
    }
  });
});
