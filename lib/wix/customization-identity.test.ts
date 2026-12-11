import { describe, it, expect } from "vitest";
import {
  customizationIdentityKey,
  sameCustomizationBucket,
  customizationHeadroom,
  isCustomizationNearLimit,
} from "./customization-identity";

describe("customizationIdentityKey", () => {
  it("samma namn + samma renderType → samma nyckel", () => {
    expect(customizationIdentityKey({ name: "Färg", renderType: "TEXT_CHOICES" }))
      .toBe(customizationIdentityKey({ name: "Färg", renderType: "TEXT_CHOICES" }));
  });

  // Empiriskt verifierat mot live-butiken (2026-06-30): butiken har TVÅ "Färg"-hinkar,
  // en SWATCH_CHOICES (22 val) och en TEXT_CHOICES (24 val). Render-typen MÅSTE ingå
  // i nyckeln annars slår vi ihop två oberoende Wix-hinkar.
  it("samma namn men olika renderType → OLIKA nyckel (Färg SWATCH ≠ Färg TEXT)", () => {
    const swatch = customizationIdentityKey({ name: "Färg", renderType: "SWATCH_CHOICES" });
    const text = customizationIdentityKey({ name: "Färg", renderType: "TEXT_CHOICES" });
    expect(swatch).not.toBe(text);
    expect(sameCustomizationBucket(
      { name: "Färg", renderType: "SWATCH_CHOICES" },
      { name: "Färg", renderType: "TEXT_CHOICES" },
    )).toBe(false);
  });

  it("trimmar namnet men rör inte skiftläge (Wix matchar exakt)", () => {
    expect(customizationIdentityKey({ name: "  Storlek  ", renderType: "TEXT_CHOICES" }))
      .toBe(customizationIdentityKey({ name: "Storlek", renderType: "TEXT_CHOICES" }));
    expect(customizationIdentityKey({ name: "Pro", renderType: "TEXT_CHOICES" }))
      .not.toBe(customizationIdentityKey({ name: "PRO", renderType: "TEXT_CHOICES" }));
  });

  it("kollisionssäker mellan namn med mellanslag och render-typ", () => {
    // "Färg TEXT_CHOICES" som namn får inte kollidera med name="Färg" + renderType="TEXT_CHOICES".
    const a = customizationIdentityKey({ name: "Färg TEXT_CHOICES", renderType: "X" });
    const b = customizationIdentityKey({ name: "Färg", renderType: "TEXT_CHOICES X" });
    expect(a).not.toBe(b);
  });
});

describe("customizationHeadroom / isCustomizationNearLimit", () => {
  // Wix tak är 1 000 val per delad lista sedan hösten 2026 (var 100 i juni).
  // Uppmätt 2026-12-11: "Storlek" nekades på 999 med "more then 1000 choices".
  it("headroom = 1 000 - antal, aldrig negativt", () => {
    expect(customizationHeadroom(24)).toBe(976);
    expect(customizationHeadroom(913)).toBe(87);
    expect(customizationHeadroom(999)).toBe(1);
    expect(customizationHeadroom(1000)).toBe(0);
    expect(customizationHeadroom(1200)).toBe(0);
  });
  it("nära taket vid default 900 – 100 är inte längre nära", () => {
    expect(isCustomizationNearLimit(100)).toBe(false);
    expect(isCustomizationNearLimit(899)).toBe(false);
    expect(isCustomizationNearLimit(900)).toBe(true);
    expect(isCustomizationNearLimit(999)).toBe(true);
  });
  it("en egen larmnivå går fortfarande att ange", () => {
    expect(isCustomizationNearLimit(85, 85)).toBe(true);
    expect(isCustomizationNearLimit(84, 85)).toBe(false);
  });
});
