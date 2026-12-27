import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  RestockStore,
  isValidEmail,
  normalizeEmail,
  subscriberId,
  countByProduct,
  type RestockSubscriber,
} from "./store";

describe("isValidEmail", () => {
  it("godkänner normala adresser", () => {
    expect(isValidEmail("kund@example.com")).toBe(true);
    expect(isValidEmail("a.b+tag@sub.fyndplats.se")).toBe(true);
  });
  it("avvisar skräp", () => {
    expect(isValidEmail("")).toBe(false);
    expect(isValidEmail("ingen-snabel-a")).toBe(false);
    expect(isValidEmail("a@b")).toBe(false);
    expect(isValidEmail("a@@b.com")).toBe(false);
    expect(isValidEmail("a b@c.com")).toBe(false);
  });
});

describe("subscriberId", () => {
  it("är stabilt och case-/whitespace-okänsligt på e-posten", () => {
    expect(subscriberId("p1", "Kund@Example.com")).toBe(subscriberId("p1", "  kund@example.com "));
  });
  it("skiljer på produkt", () => {
    expect(subscriberId("p1", "k@e.com")).not.toBe(subscriberId("p2", "k@e.com"));
  });
});

describe("normalizeEmail", () => {
  it("trimmar och gör gemener", () => {
    expect(normalizeEmail("  Foo@Bar.COM ")).toBe("foo@bar.com");
  });
});

describe("countByProduct", () => {
  const subs: RestockSubscriber[] = [
    { id: "p1:a", productId: "p1", email: "a@e.com", subscribedAt: "2026-05-01", notifiedAt: null },
    { id: "p1:b", productId: "p1", email: "b@e.com", subscribedAt: "2026-05-10", notifiedAt: "2026-05-12" },
    { id: "p2:c", productId: "p2", email: "c@e.com", subscribedAt: "2026-05-03", notifiedAt: null },
  ];

  it("aggregerar pending/notified/total per produkt", () => {
    const counts = countByProduct(subs);
    const p1 = counts.find((c) => c.productId === "p1")!;
    expect(p1.pending).toBe(1);
    expect(p1.notified).toBe(1);
    expect(p1.total).toBe(2);
    expect(p1.latestSubscribedAt).toBe("2026-05-10");
  });

  it("sorterar med flest pending först", () => {
    const counts = countByProduct(subs);
    expect(counts[0].productId).toBe("p1"); // 1 pending vs p2 1 pending → tie-break total
  });
});

// ☠️ BEVAKAREN BOCKADES ALDRIG AV (hittat 2026-12-24). Wix rader bär `_id`, inte
// `id`. Läsningen lämnade raden som den var, så `markNotified` fick `undefined`,
// hittade ingen rad och gick vidare utan ett ord. Åtta mejl gick iväg 11–23
// december och ingen av de 60 bevakarna var stämplad: samma kund kunde få samma
// mejl varje gång varan kom tillbaka. Proven för mejlet använde en påhittad
// butik som redan hade `id`, därför syntes det inte. Här svarar Wix som Wix gör.
describe("RestockStore mot Wix egen form", () => {
  const rader = new Map<string, Record<string, unknown>>();
  const svar = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  beforeEach(() => {
    rader.clear();
    vi.stubEnv("WIX_API_TOKEN", "prov");
    vi.stubGlobal("fetch", vi.fn(async (url: string | URL, init?: RequestInit) => {
      const adress = String(url);
      if (adress.endsWith("/items/save")) {
        const { dataItem } = JSON.parse(String(init?.body)) as { dataItem: { id: string; data: Record<string, unknown> } };
        rader.set(dataItem.id, { ...dataItem.data, _id: dataItem.id, _createdDate: { $date: "2026-12-01T00:00:00Z" } });
        return svar({ dataItem });
      }
      if (adress.endsWith("/items/query")) {
        const { query } = JSON.parse(String(init?.body)) as { query: { filter?: { productId?: string } } };
        const alla = [...rader.values()].filter((d) => !query.filter?.productId || d.productId === query.filter.productId);
        return svar({ dataItems: alla.map((data) => ({ id: data._id, data })) });
      }
      const id = decodeURIComponent(adress.split("/items/")[1].split("?")[0]);
      const data = rader.get(id);
      return data ? svar({ dataItem: { id, data } }) : svar({ message: "not found" }, 404);
    }));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("en väntande bevakare bär sitt id", async () => {
    const store = new RestockStore();
    await store.subscribe("p1", "kund@example.com");
    const [rad] = await store.listPendingForProduct("p1");
    expect(rad.id).toBe(subscriberId("p1", "kund@example.com"));
  });

  it("en mejlad bevakare väntar inte längre, och raden är annars orörd", async () => {
    const store = new RestockStore();
    await store.subscribe("p1", "kund@example.com");
    await store.subscribe("p1", "annan@example.com");
    const [forsta] = (await store.listPendingForProduct("p1")).filter((r) => r.email === "kund@example.com");
    await store.markNotified([forsta.id], "2026-12-24T09:00:00.000Z");
    expect((await store.listPendingForProduct("p1")).map((r) => r.email)).toEqual(["annan@example.com"]);
    const alla = await store.listAll();
    expect(alla).toHaveLength(2);
    expect(alla.find((r) => r.email === "kund@example.com")).toMatchObject({ productId: "p1", notifiedAt: "2026-12-24T09:00:00.000Z", subscribedAt: forsta.subscribedAt });
  });

  it("ett id som inte finns sägs till om, i stället för att hoppas över tyst", async () => {
    const store = new RestockStore();
    await expect(store.markNotified([undefined as unknown as string])).rejects.toThrow(/saknar id/);
  });

  it("den som bevakar igen efter ett mejl väntar på nytt", async () => {
    const store = new RestockStore();
    await store.subscribe("p1", "kund@example.com");
    const [rad] = await store.listPendingForProduct("p1");
    await store.markNotified([rad.id]);
    expect(await store.subscribe("p1", "kund@example.com")).toBe("resubscribed");
    expect(await store.listPendingForProduct("p1")).toHaveLength(1);
  });
});
