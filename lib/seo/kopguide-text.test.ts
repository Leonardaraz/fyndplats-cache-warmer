// Köpguidernas och prissidornas texter: årtalet och svenskan.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as mallar from "./programmatic-templates.ts";

const { arNu, productParagraph } = mallar;

test("☠️ årtalet är årets, inte ett tal i koden", () => {
  // `const YEAR = 2026` stod kvar efter nyår: "Kattleksaker 2026 — vår stora jämförelse"
  // på varje köpguide den 1 januari 2027.
  assert.equal(arNu(new Date("2026-12-31T22:30:00Z")), 2026);
  assert.equal(arNu(new Date("2026-12-31T23:30:00Z")), 2027, "svensk tid, inte UTC");
  const kod = readFileSync(join(import.meta.dirname, "programmatic-templates.ts"), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
  assert.doesNotMatch(kod, /\b20[2-9]\d\b/, "ett årtal är hårdkodat i texterna");
});

test("varans omdöme är en riktig mening, vilken roll den än har", () => {
  for (const role of ["Budget-val", "Bra köp", "Mest för pengarna", "Premium-val"]) {
    for (let seed = 1; seed < 60; seed++) {
      const text = productParagraph({ name: "Kattunneln", blurb: "En tunnel för katten med två grottor.", role, price: "599 kr", label: "kattleksaker", seed });
      assert.doesNotMatch(text, /vårt (bra köp|mest för pengarna)|(till|som|kategorin|gäller) (bra köp|mest för pengarna)/, text);
      assert.match(text, /Kattunneln/);
      assert.match(text, role === "Budget-val" ? /budget-val/ : role === "Premium-val" ? /premium-val/ : role === "Bra köp" ? /bra köp/i : /mest för pengarna/i);
    }
  }
});
