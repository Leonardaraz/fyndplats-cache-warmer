import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./client", () => ({ WIX_BASE: "https://wix.test", wixHeaders: () => ({}) }));

import { executePrune, planCustomizationPrune, type WixCustomization } from "./prune-customizations";

// Två listor med ett oanvänt val var och en tom lista: tre skrivningar om inget stoppar.
function lista(id: string, name: string, val: string[]): WixCustomization {
  return {
    id,
    name,
    renderType: "TEXT_CHOICES",
    customizationType: "PRODUCT_OPTION",
    choiceCount: val.length,
    revision: "1",
    choices: val.map((n) => ({ choiceId: `${id}:${n}`, name: n })),
  };
}
const plan = planCustomizationPrune(
  [lista("a", "Storlek", ["S", "M"]), lista("b", "Färg", ["Röd", "Blå"]), lista("t", "Tom", [])],
  new Map([
    ["a", new Set(["a:S"])],
    ["b", new Set(["b:Röd"])],
  ]),
);

afterEach(() => vi.restoreAllMocks());

describe("executePrune — stannar före en skrivning när ett synkfönster öppnar", () => {
  it("☠️ ett skäl före första skrivningen: ingenting skrivs", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    const r = await executePrune(plan, { dryRun: false, avbryt: () => "Aosoms synkfönster är öppet" });
    expect(fetch).not.toHaveBeenCalled();
    expect(r).toMatchObject({ dryRun: false, choicesRemoved: 0, emptyDeleted: 0, stoppad: "Aosoms synkfönster är öppet" });
  });

  it("ett fönster som öppnar mitt i körningen stoppar resten, det gjorda står kvar", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(JSON.stringify({ customization: { revision: "2" } }), { status: 200 }));
    let fragor = 0;
    const r = await executePrune(plan, { dryRun: false, avbryt: () => (++fragor > 1 ? "VEVOR:s synkfönster är öppet" : null) });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(r).toMatchObject({ choicesRemoved: 1, emptyDeleted: 0, stoppad: "VEVOR:s synkfönster är öppet" });
  });

  it("utan skäl skrivs allt som förut", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(JSON.stringify({ customization: { revision: "2" } }), { status: 200 }));
    const r = await executePrune(plan, { dryRun: false, avbryt: () => null });
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(r.stoppad).toBeUndefined();
    expect(r).toMatchObject({ choicesRemoved: 2, emptyDeleted: 1, unusedDeleted: 0, failures: [] });
  });
});

describe("executePrune — oanvända listor raderas hela (Wix nekar att tömma dem, 2026-12-12)", () => {
  // "Kontakt": inget av dess val används → raderas hel med DELETE, aldrig remove-choices.
  const medOanvand = planCustomizationPrune(
    [lista("a", "Storlek", ["S", "M"]), lista("k", "Kontakt", ["EU", "UK"])],
    new Map([["a", new Set(["a:S"])]]),
  );

  it("en DELETE på listan, efter val-borttagningen", async () => {
    const anrop: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      anrop.push(`${init?.method} ${String(url).replace("https://wix.test/stores/v3/customizations/", "")}`);
      return new Response(JSON.stringify({ customization: { revision: "2" } }), { status: 200 });
    });
    const r = await executePrune(medOanvand, { dryRun: false, avbryt: () => null });
    expect(anrop).toEqual(["POST a/remove-choices", "DELETE k"]);
    expect(r).toMatchObject({ choicesRemoved: 1, emptyDeleted: 0, unusedDeleted: 1, failures: [] });
  });

  it("Wix nej (listan har hunnit tilldelas en produkt) blir ett fel, inget mer", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) =>
      init?.method === "DELETE"
        ? new Response('{"message":"customization is assigned to products"}', { status: 400 })
        : new Response(JSON.stringify({ customization: { revision: "2" } }), { status: 200 }),
    );
    const r = await executePrune(medOanvand, { dryRun: false, avbryt: () => null });
    expect(r.unusedDeleted).toBe(0);
    expect(r.failures).toEqual(['delete Kontakt: 400: {"message":"customization is assigned to products"}']);
  });

  it("☠️ ett synkfönster före raderingen stoppar den", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(JSON.stringify({ customization: { revision: "2" } }), { status: 200 }));
    let fragor = 0;
    const r = await executePrune(medOanvand, { dryRun: false, avbryt: () => (++fragor > 1 ? "Aosoms synkfönster är öppet" : null) });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(r).toMatchObject({ choicesRemoved: 1, unusedDeleted: 0, stoppad: "Aosoms synkfönster är öppet" });
  });
});
