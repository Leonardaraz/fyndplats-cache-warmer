import { describe, expect, it } from "vitest";
import { MemoryStore } from "./memory";
import type { FulfillmentTask } from "../orders/types";
import type { ProductMappingRecord } from "./index";

function task(id: string): FulfillmentTask {
  return {
    taskId: id,
    orderId: "o1",
    orderNumber: "100",
    lineItemId: id,
    productName: "X",
    variantChoices: {},
    quantity: 1,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
}

describe("MemoryStore", () => {
  it("listMappingsMedPrefix tar bara raderna med prefixet, exakt", async () => {
    const s = new MemoryStore();
    const rad = (wixProductId: string, supplierProductId: string) =>
      ({ wixProductId, supplierProductId, variants: [] }) as never;
    await s.saveMappings([rad("w1", "aosom:TEST-1"), rad("w2", "vevor:TEST2"), rad("w3", "100500"), rad("w4", "VEVOR:TEST4")]);
    expect((await s.listMappingsMedPrefix("vevor:")).map((m) => m.wixProductId)).toEqual(["w2"]);
    expect((await s.listMappingsMedPrefix("aosom:")).map((m) => m.wixProductId)).toEqual(["w1"]);
  });

  it("listMappingFalt: bara fälten och wixProductId, i samma ordning som listMappings", async () => {
    const s = new MemoryStore();
    const rad = (wixProductId: string, seoTitle?: string) =>
      ({ wixProductId, supplierProductId: `p-${wixProductId}`, seoTitle, draftStatus: "published", variants: [] }) as never;
    await s.saveMappings([rad("w1", "Ett"), rad("w2"), rad("w3", "Tre")]);

    const alla = await s.listMappingFalt(["seoTitle", "variants"]);
    expect(alla).toEqual([
      { wixProductId: "w1", seoTitle: "Ett", variants: [] },
      { wixProductId: "w2", variants: [] },
      { wixProductId: "w3", seoTitle: "Tre", variants: [] },
    ]);
    expect(alla.map((m) => m.wixProductId)).toEqual((await s.listMappings()).map((m) => m.wixProductId));
    expect((await s.listMappingFalt(["seoTitle"], { forsta: 2 })).map((m) => m.wixProductId)).toEqual(["w1", "w2"]);
    expect(await s.listMappingFalt(["seoTitle"], { forsta: 0 })).toEqual([]);
  });

  it("mappningarMedSku: hela SKU:n, stora och små bokstäver lika, på vilken variant som helst", async () => {
    const s = new MemoryStore();
    const rad = (wixProductId: string, ...skus: string[]) =>
      ({ wixProductId, supplierProductId: wixProductId, variants: skus.map((sku) => ({ sku })) }) as never;
    await s.saveMappings([rad("a", "PROV-1"), rad("b", "prov-10"), rad("c", "X", "Prov-1"), rad("d")]);

    expect((await s.mappningarMedSku("prov-1")).map((m) => m.wixProductId)).toEqual(["a", "c"]);
    expect(await s.mappningarMedSku("")).toEqual([]);
  });

  it("countPendingReview räknar bara uttryckliga utkast, som granskningskön", async () => {
    const s = new MemoryStore();
    const rad = (wixProductId: string, draftStatus?: string) =>
      ({ wixProductId, supplierProductId: `aosom:${wixProductId}`, variants: [], draftStatus }) as never;
    await s.saveMappings([rad("w1", "pending_review"), rad("w2", "published"), rad("w3"), rad("w4", "pending_review"), rad("w5", "rejected")]);
    expect(await s.countPendingReview()).toBe(2);
  });

  // Granskningskön (2026-12-15): samma urval och ordning som Wix-vägen
  // (lib/store/granskningsko.test.ts jämför de två formerna rad för rad).
  it("granskningskön: filter, ordning och gräns som kösidan", async () => {
    const s = new MemoryStore();
    const rad = (wixProductId: string, falt: Partial<ProductMappingRecord>) =>
      ({
        wixProductId,
        supplierProductId: `vevor:prov-${wixProductId}`,
        variants: [],
        draftStatus: "pending_review",
        ...falt,
      }) as ProductMappingRecord;
    await s.saveMappings([
      rad("gammal-eu", { createdAt: "2026-12-01T00:00:00.000Z", hasEuWarehouse: true, supplier: "vevor" }),
      rad("ny", { createdAt: "2026-12-03T00:00:00.000Z", supplier: "aosom", needsAiPolish: true }),
      // Utan `supplier`: prefixet avgör, som i mappingSupplier.
      rad("mellan-eu", { createdAt: "2026-12-02T00:00:00.000Z", hasEuWarehouse: true, priceUnverified: "Prov" }),
      rad("publicerad", { draftStatus: "published", createdAt: "2026-12-04T00:00:00.000Z" }),
      rad("avvisad", { draftStatus: "rejected", createdAt: "2026-11-30T00:00:00.000Z" }),
    ]);
    const id = (rader: ProductMappingRecord[]) => rader.map((m) => m.wixProductId);

    expect(await s.countPendingReview()).toBe(3);
    expect(await s.countPendingReview({ euOnly: true })).toBe(2);
    expect(await s.countPendingReview({ polishOnly: true })).toBe(1);
    expect(await s.countPendingReview({ priceOnly: true })).toBe(1);
    expect(await s.countPendingReview({ leverantor: "vevor" })).toBe(2);
    expect(await s.countPendingReview({ leverantor: "aliexpress" })).toBe(0);
    expect(await s.countPendingReview({ euOnly: true, leverantor: "aosom" })).toBe(0);

    expect(id(await s.listPendingReview({}))).toEqual(["ny", "mellan-eu", "gammal-eu"]);
    expect(id(await s.listPendingReview({ sort: "eu" }))).toEqual(["mellan-eu", "gammal-eu", "ny"]);
    expect(id(await s.listPendingReview({ sort: "eu", limit: 1 }))).toEqual(["mellan-eu"]);
    expect(id(await s.listPendingReview({ filter: { polishOnly: true } }))).toEqual(["ny"]);
    expect(id(await s.listPendingReview({ limit: 0 }))).toEqual([]);

    expect(id(await s.listReviewedNewestFirst(10))).toEqual(["publicerad", "avvisad"]);
    expect(id(await s.listReviewedNewestFirst(1))).toEqual(["publicerad"]);
  });

  it("dedupes webhook events", async () => {
    const s = new MemoryStore();
    expect(await s.hasSeenEvent("e1")).toBe(false);
    await s.markEventSeen("e1");
    expect(await s.hasSeenEvent("e1")).toBe(true);
  });

  it("creates a task only once (idempotent per order line)", async () => {
    const s = new MemoryStore();
    expect(await s.createTaskIfAbsent(task("t1"))).toBe(true);
    expect(await s.createTaskIfAbsent(task("t1"))).toBe(false);
    expect(await s.listTasks()).toHaveLength(1);
  });

  it("filters tasks by status", async () => {
    const s = new MemoryStore();
    await s.upsertTask(task("t1"));
    await s.setTaskStatus("t1", "shipped");
    expect(await s.listTasks("shipped")).toHaveLength(1);
    expect(await s.listTasks("pending")).toHaveLength(0);
  });

  it("returns audit entries newest-first", async () => {
    const s = new MemoryStore();
    await s.appendAudit({ at: "2026-01-01T00:00:00Z", kind: "import", ref: "p1" });
    await s.appendAudit({ at: "2026-01-02T00:00:00Z", kind: "order", ref: "o1" });
    const log = await s.listAudit();
    expect(log[0].kind).toBe("order");
    expect(log[1].kind).toBe("import");
  });

  // Audit-loggen glömdes när synk-loggen fick retention i #332 och hade vuxit
  // till 4 723 rader. Gränsfallen här är de som faktiskt kan förlora data.
  describe("pruneAuditOlderThan", () => {
    const NOW = Date.parse("2026-07-31T12:00:00Z");
    const daysAgo = (d: number) => new Date(NOW - d * 24 * 60 * 60 * 1000).toISOString();

    it("raderar bara rader äldre än fönstret", async () => {
      const s = new MemoryStore();
      await s.appendAudit({ at: daysAgo(120), kind: "gammal" });
      await s.appendAudit({ at: daysAgo(91), kind: "precis-for-gammal" });
      await s.appendAudit({ at: daysAgo(89), kind: "behalls" });
      await s.appendAudit({ at: daysAgo(1), kind: "farsk" });

      await s.pruneAuditOlderThan(90, NOW);

      const kvar = (await s.listAudit()).map((e) => e.kind).sort();
      expect(kvar).toEqual(["behalls", "farsk"]);
    });

    it("behåller rader med oparsbart datum hellre än att gissa", async () => {
      const s = new MemoryStore();
      await s.appendAudit({ at: "inte-ett-datum", kind: "trasig" });
      await s.appendAudit({ at: daysAgo(200), kind: "gammal" });

      await s.pruneAuditOlderThan(90, NOW);

      expect((await s.listAudit()).map((e) => e.kind)).toEqual(["trasig"]);
    });

    it("rapporterar antal raderade och är idempotent", async () => {
      const s = new MemoryStore();
      await s.appendAudit({ at: daysAgo(200), kind: "gammal" });
      await s.appendAudit({ at: daysAgo(2), kind: "farsk" });

      expect(await s.pruneAuditOlderThan(90, NOW)).toBe("1 rader");
      expect(await s.pruneAuditOlderThan(90, NOW)).toBe("0 rader");
      expect(await s.listAudit()).toHaveLength(1);
    });

    it("rör ingenting när allt ryms i fönstret", async () => {
      const s = new MemoryStore();
      await s.appendAudit({ at: daysAgo(3), kind: "a" });
      await s.appendAudit({ at: daysAgo(4), kind: "b" });

      expect(await s.pruneAuditOlderThan(90, NOW)).toBe("0 rader");
      expect(await s.listAudit()).toHaveLength(2);
    });
  });

  it("returns null AliExpress tokens before any save", async () => {
    const s = new MemoryStore();
    expect(await s.getAliExpressTokens()).toBeNull();
  });

  it("round-trips AliExpress tokens (last-write-wins)", async () => {
    const s = new MemoryStore();
    const expiresAt = new Date("2026-06-01T12:00:00Z");
    await s.saveAliExpressTokens({
      accessToken: "test-access-1",
      refreshToken: "test-refresh-1",
      expiresAt,
    });
    expect(await s.getAliExpressTokens()).toEqual({
      accessToken: "test-access-1",
      refreshToken: "test-refresh-1",
      expiresAt,
    });

    // Overwrite-semantik (Task B kommer skriva nya tokens efter refresh).
    const newExpiry = new Date("2026-06-02T12:00:00Z");
    await s.saveAliExpressTokens({
      accessToken: "test-access-2",
      refreshToken: "test-refresh-2",
      expiresAt: newExpiry,
    });
    const got = await s.getAliExpressTokens();
    expect(got?.accessToken).toBe("test-access-2");
    expect(got?.expiresAt).toEqual(newExpiry);
  });
});
