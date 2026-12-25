import { describe, expect, it, vi } from "vitest";
import type { ProductMappingRecord } from "@/lib/store";
import { ostamplade, stamplaSynliga } from "./stampla-synliga";

const m = (wixProductId: string, draftStatus?: string) => ({ wixProductId, draftStatus }) as unknown as ProductMappingRecord;

describe("ostamplade", () => {
  it("är de synliga som registret kallar ogranskade, och ingen annan", () => {
    const synliga = [m("p1", "pending_review"), m("p2", "published"), m("p3"), m("p4", "rejected"), m("p5", "pending_review")];
    expect(ostamplade(synliga, new Set())).toEqual(["p1", "p5"]);
  });
  it("☠️ stämplar aldrig en vara som inte får vara publicerad: den ska larma, inte bli godkänd", () => {
    expect(ostamplade([m("p1", "pending_review"), m("p2", "pending_review")], new Set(["p1"]))).toEqual(["p2"]);
  });
});

describe("stamplaSynliga", () => {
  it("stämplar varje rad en gång och räknar dem som ändrades", async () => {
    const stampla = vi.fn(async (id: string) => (id === "p2" ? ("condition-failed" as const) : ("applied" as const)));
    expect(await stamplaSynliga(["p1", "p2", "p3"], stampla)).toEqual({ stamplade: 2, fel: 0 });
    expect(stampla.mock.calls.map((c) => c[0]).sort()).toEqual(["p1", "p2", "p3"]);
  });
  it("en rad som faller stoppar inte de andra", async () => {
    const svar = await stamplaSynliga(["p1", "p2"], async (id) => {
      if (id === "p1") throw new Error("Wix svarade 503");
      return "applied";
    });
    expect(svar).toEqual({ stamplade: 1, fel: 1 });
  });
  it("har högst tio skrivningar i luften åt gången", async () => {
    let nu = 0;
    let flest = 0;
    await stamplaSynliga(Array.from({ length: 35 }, (_, i) => `p${i}`), async () => {
      flest = Math.max(flest, ++nu);
      await new Promise((r) => setTimeout(r, 1));
      nu--;
      return "applied";
    });
    expect(flest).toBe(10);
  });
});
