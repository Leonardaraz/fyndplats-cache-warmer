// Ej uthämtade paket: hanteringsavgift 199 kr plus faktisk returfrakt, och bara
// returfrakten när kunden har ångrat köpet (Leonard 2026-12-08). Samma text på
// köpvillkoren, Vanliga frågor och Spåra paket.
// Run: node --test --experimental-strip-types lib/ej-uthamtat.test.ts
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { COMMON, EJ_UTHAMTAT_AVGIFT_KR, EJ_UTHAMTAT_KORT, EJ_UTHAMTAT_SVAR } from "./retur-policy.ts";

const las = (...delar: string[]) => readFileSync(join(import.meta.dirname, "..", ...delar), "utf8");

describe("ej uthämtade paket", () => {
  it("199 kr i hanteringsavgift plus den faktiska returfrakten", () => {
    assert.equal(EJ_UTHAMTAT_AVGIFT_KR, 199);
    for (const t of [EJ_UTHAMTAT_SVAR, EJ_UTHAMTAT_KORT]) {
      assert.match(t, /faktiska returfrakten/);
      assert.match(t, /hanteringsavgift på 199 kr/);
    }
  });

  it("☠️ har kunden ångrat köpet dras bara returfrakten av, aldrig hanteringsavgiften", () => {
    // Konsumentverket: vid ångerrätt får företaget inte ta ut administrativa
    // avgifter eller hantering, bara returfrakt som stått i villkoren.
    assert.match(EJ_UTHAMTAT_SVAR, /ångrar köpet innan dess drar vi bara av returfrakten, utan hanteringsavgift/);
    assert.match(EJ_UTHAMTAT_KORT, /ångrat köpet dras bara returfrakten av/);
    const villkor = las("app", "kopvillkor", "villkorstext.tsx");
    assert.match(villkor, /gäller ångerrätten: då drar vi bara av returfrakten och tar <strong>ingen<\/strong> hanteringsavgift/);
  });

  it("köpvillkoren, Vanliga frågor och Spåra paket använder samma text, och 160 kr finns inte kvar", () => {
    const villkor = las("app", "kopvillkor", "villkorstext.tsx");
    assert.match(las("app", "kopvillkor", "page.tsx"), /text: EJ_UTHAMTAT_KORT,/);
    assert.match(villkor, /hanteringsavgift på \{EJ_UTHAMTAT_AVGIFT_KR\} kr/);
    assert.match(las("app", "vanliga-fragor", "page.tsx"), /a: EJ_UTHAMTAT_SVAR \}/);
    assert.match(las("app", "sparning", "page.tsx"), /a: EJ_UTHAMTAT_SVAR,/);
    for (const fil of [villkor, las("app", "vanliga-fragor", "page.tsx"), las("app", "sparning", "page.tsx")]) {
      assert.doesNotMatch(fil, /160 kr|upp till <strong>160/);
    }
  });

  it("Returer och Ångra köp säger samma regel i punkten om att ta emot paketet (2026-12-09)", () => {
    // Leonard: "så att alla sidor har samma regler". Punkten stod förut bara
    // som "blir dyrare att hantera", utan vad det kostar.
    const punkt = COMMON.find((p) => p.startsWith("Ta emot paketet"));
    assert.ok(punkt, "punkten om att ta emot paketet saknas i COMMON");
    assert.match(punkt, /Har du inte meddelat att du ångrar köpet drar vi då av den faktiska returfrakten och en hanteringsavgift på 199 kr/);
    assert.doesNotMatch(punkt, /blir dyrare att hantera/);
    assert.match(las("app", "returer", "page.tsx"), /COMMON\.map/);
    assert.match(las("app", "angra-kop", "page.tsx"), /COMMON\.map/);
  });

  it("köpvillkorens datum följer den senaste ändringen", () => {
    assert.match(las("app", "kopvillkor", "villkorstext.tsx"), /VILLKOR_DATUM = "23 december 2026"/);
    assert.match(las("app", "kopvillkor", "page.tsx"), /Senast uppdaterad: \{VILLKOR_DATUM\}/);
  });
});
