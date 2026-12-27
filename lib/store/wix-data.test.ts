import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WixDataStore } from "./wix-data";
import { __sattVantaForTester } from "../db/wix-data-klient";
import { koFilterWix } from "./granskningsko";

// Klienten väntar 1, 3 och 8 sekunder mellan försöken. I testerna gör den det inte.
beforeEach(() => __sattVantaForTester(async () => {}));
afterEach(() => __sattVantaForTester(null));

// Etablerar fetch-mocking-convention för repot: mocka global.fetch via vi.fn(),
// stubba env-vars med vi.stubEnv för deterministisk auth-header, återställ
// båda efter varje test så vi inte läcker state mellan filer.

const ORIGINAL_FETCH = global.fetch;

function mockFetch(response: { status?: number; json: unknown }) {
  const fn = vi.fn().mockResolvedValue({
    ok: (response.status ?? 200) < 400,
    status: response.status ?? 200,
    json: async () => response.json,
    text: async () => JSON.stringify(response.json),
  } as Response);
  global.fetch = fn as unknown as typeof fetch;
  return fn;
}

describe("WixDataStore — AliExpress-tokens", () => {
  beforeEach(() => {
    vi.stubEnv("WIX_API_TOKEN", "test-wix-token");
    vi.stubEnv("WIX_SITE_ID", "test-site-id");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    global.fetch = ORIGINAL_FETCH;
    vi.restoreAllMocks();
  });

  it("returnerar null när Wix Data svarar 404 (collection tom)", async () => {
    mockFetch({ status: 404, json: {} });
    const s = new WixDataStore();
    expect(await s.getAliExpressTokens()).toBeNull();
  });

  it("returnerar null OCH varnar när dataItem saknar något kritiskt fält", async () => {
    mockFetch({
      json: { dataItem: { data: { accessToken: "x", expiresAt: "2026-01-01T00:00:00Z" } } },
    });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const s = new WixDataStore();
    expect(await s.getAliExpressTokens()).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringMatching(/partiell token-data/));
  });

  it("returnerar null OCH varnar när expiresAt är ogiltig", async () => {
    mockFetch({
      json: {
        dataItem: {
          data: { accessToken: "x", refreshToken: "y", expiresAt: "not-a-date" },
        },
      },
    });
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const s = new WixDataStore();
    expect(await s.getAliExpressTokens()).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringMatching(/ogiltig expiresAt/));
  });

  it("saveAliExpressTokens kastar om expiresAt är Invalid Date", async () => {
    mockFetch({ json: {} });
    const s = new WixDataStore();
    await expect(s.saveAliExpressTokens({
      accessToken: "x",
      refreshToken: "y",
      expiresAt: new Date("garbage"),
    })).rejects.toThrow(/ogiltig expiresAt/);
  });

  it("redactar response-body i error-meddelandet för token-collection", async () => {
    mockFetch({ status: 500, json: { details: "should-not-leak-token-payload-secret" } });
    const s = new WixDataStore();
    await expect(s.saveAliExpressTokens({
      accessToken: "real-token",
      refreshToken: "real-refresh",
      expiresAt: new Date("2026-06-01T00:00:00Z"),
    })).rejects.toThrow(/\[redacted\]/);
  });

  it("parsar Wix Data-svaret korrekt (ISO → Date vid boundary)", async () => {
    mockFetch({
      json: {
        dataItem: {
          data: {
            accessToken: "test-access",
            refreshToken: "test-refresh",
            expiresAt: "2026-06-01T12:00:00.000Z",
          },
        },
      },
    });
    const s = new WixDataStore();
    const got = await s.getAliExpressTokens();
    expect(got?.accessToken).toBe("test-access");
    expect(got?.refreshToken).toBe("test-refresh");
    expect(got?.expiresAt).toBeInstanceOf(Date);
    expect(got?.expiresAt.toISOString()).toBe("2026-06-01T12:00:00.000Z");
  });

  it("saveAliExpressTokens skickar korrekt payload till Wix Data /save", async () => {
    const fetchMock = mockFetch({ json: { dataItem: { data: {} } } });
    const s = new WixDataStore();
    await s.saveAliExpressTokens({
      accessToken: "test-access",
      refreshToken: "test-refresh",
      expiresAt: new Date("2026-06-01T12:00:00.000Z"),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://www.wixapis.com/data/v2/items/save");
    expect(init.method).toBe("POST");

    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("test-wix-token");
    expect(headers["wix-site-id"]).toBe("test-site-id");

    const body = JSON.parse(init.body as string);
    expect(body.dataCollectionId).toBe("FyndplatsAliExpressTokens");
    expect(body.dataItem.id).toBe("aliexpress-main");
    expect(body.dataItem.data.accessToken).toBe("test-access");
    expect(body.dataItem.data.refreshToken).toBe("test-refresh");
    // ISO-string vid Wix-boundary, inte Date-objekt.
    expect(body.dataItem.data.expiresAt).toBe("2026-06-01T12:00:00.000Z");
    expect(typeof body.dataItem.data.updatedAt).toBe("string");
  });

  it("respekterar WIX_DATA_COL_TOKENS env-override", async () => {
    vi.stubEnv("WIX_DATA_COL_TOKENS", "CustomTokensCollection");
    const fetchMock = mockFetch({ json: { dataItem: { data: {} } } });

    // OBS: WixDataStore läser COL-värdet vid modul-load. Vi måste re-importera
    // modulen efter stubEnv för att overriden ska gälla.
    vi.resetModules();
    const { WixDataStore: FreshStore } = await import("./wix-data");
    const s = new FreshStore();

    await s.saveAliExpressTokens({
      accessToken: "a",
      refreshToken: "r",
      expiresAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body.dataCollectionId).toBe("CustomTokensCollection");
  });
});

describe("WixDataStore — markör (listMappings/listTasks)", () => {
  beforeEach(() => {
    vi.stubEnv("WIX_API_TOKEN", "test-wix-token");
    vi.stubEnv("WIX_SITE_ID", "test-site-id");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    global.fetch = ORIGINAL_FETCH;
    vi.restoreAllMocks();
  });

  // Mocka /query sida-för-sida: varje element = en sidas data-rader och nästa markör.
  function mockQueryPages(pages: { rader: Record<string, unknown>[]; nasta?: string }[]) {
    const fn = vi.fn();
    for (const page of pages) {
      const kropp = {
        dataItems: page.rader.map((data) => ({ data })),
        pagingMetadata: { cursors: page.nasta ? { next: page.nasta } : {} },
      };
      fn.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => kropp,
        text: async () => JSON.stringify(kropp),
      } as Response);
    }
    global.fetch = fn as unknown as typeof fetch;
    return fn;
  }

  it("listMappings följer markören till slutet (500 + 30 = 530)", async () => {
    const page1 = Array.from({ length: 500 }, (_, i) => ({ _id: `m${i}`, wixProductId: `m${i}` }));
    const page2 = Array.from({ length: 30 }, (_, i) => ({ _id: `m${500 + i}`, wixProductId: `m${500 + i}` }));
    const fetchMock = mockQueryPages([{ rader: page1, nasta: "c1" }, { rader: page2 }]);

    const all = await new WixDataStore().listMappings();

    expect(all).toHaveLength(530);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Andra anropet bär BARA markören: Wix ignorerar filter och sortering på
    // följande sidor, och en offset hade sorterat om hela kollektionen.
    const body2 = JSON.parse((fetchMock.mock.calls[1] as [string, RequestInit])[1].body as string);
    expect(body2.query).toEqual({ cursorPaging: { limit: 500, cursor: "c1" } });
  });

  it("listMappings gör bara ETT anrop när Wix inte har någon nästa sida", async () => {
    const page1 = Array.from({ length: 12 }, (_, i) => ({ _id: `m${i}`, wixProductId: `m${i}` }));
    const fetchMock = mockQueryPages([{ rader: page1 }]);

    const all = await new WixDataStore().listMappings();

    expect(all).toHaveLength(12);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body0 = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body0.query.cursorPaging).toEqual({ limit: 500 });
  });

  it("☠️ listMappings KASTAR på 404 — en saknad kollektion är inte en tom katalog", async () => {
    // Före flytten tillbaka (2026-10-29) blev 404 en tom lista. Efter den finns
    // kollektionen, och en tom lista hade sett ut exakt som en katalog utan
    // produkter: synken hade inte synkat något och ingenting hade sagt till.
    const fn = vi.fn().mockResolvedValue({
      ok: false, status: 404, json: async () => ({}), text: async () => "{}",
    } as Response);
    global.fetch = fn as unknown as typeof fetch;

    await expect(new WixDataStore().listMappings()).rejects.toThrow(/Wix Data query FyndplatsMappings \(404/);
  });

  it("listTasks dedupar på _id om sidor överlappar vid samtidig skrivning", async () => {
    const page1 = Array.from({ length: 100 }, (_, i) => ({ _id: `t${i}`, taskId: `t${i}` }));
    const page2 = [
      { _id: "t99", taskId: "t99" },
      ...Array.from({ length: 59 }, (_, i) => ({ _id: `t${100 + i}`, taskId: `t${100 + i}` })),
    ];
    const fetchMock = mockQueryPages([{ rader: page1, nasta: "c1" }, { rader: page2 }]);

    const all = await new WixDataStore().listTasks();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(all).toHaveLength(159); // 100 + 59 unika; dubbletten t99 borttagen
    expect(new Set(all.map((t) => (t as { taskId: string }).taskId)).size).toBe(159);
  });

  it("☠️ getTaskByTrackingNumber hittar numret oavsett versaler, som Postgres-vägen", async () => {
    const fetchMock = mockQueryPages([
      { rader: [] },
      { rader: [{ _id: "o1:l1", taskId: "o1:l1", trackingNumber: "cc150235939de" }] },
    ]);

    const t = await new WixDataStore().getTaskByTrackingNumber("CC150235939DE");

    expect(t?.taskId).toBe("o1:l1");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("createTaskIfAbsent är ETT anspråk: WDE0074 betyder att tasken redan fanns", async () => {
    const fn = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({}),
      text: async () => '{"message":"WDE0074: WD_ITEM_ALREADY_EXISTS"}',
    } as Response);
    global.fetch = fn as unknown as typeof fetch;

    const skapad = await new WixDataStore().createTaskIfAbsent({ taskId: "o1:l1" } as never);

    expect(skapad).toBe(false);
    expect(fn).toHaveBeenCalledTimes(1);
    expect((fn.mock.calls[0] as [string, RequestInit])[0]).toBe("https://www.wixapis.com/data/v2/items");
  });
});

// Låser PATCH-wire-formatet för det atomiska dubbel-order-låset. Bryts URL/body/
// condition tyst → CAS:en slutar matcha → varje claim "vinner" → dubbla betalda ordrar.
// Atomiciteten är empiriskt verifierad mot riktig Wix Data (3/3 + fält-löst + TOCTOU).
describe("WixDataStore — claimTask/releaseTask/updateTask (PATCH CAS wire-format)", () => {
  beforeEach(() => {
    vi.stubEnv("WIX_API_TOKEN", "test-wix-token");
    vi.stubEnv("WIX_SITE_ID", "test-site-id");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    global.fetch = ORIGINAL_FETCH;
    vi.restoreAllMocks();
  });

  it("claimTask → PATCH /data/v2/items/{id}, condition.filter $and + SET claimToken; 2xx→true", async () => {
    const fetchMock = mockFetch({ json: { dataItem: { data: {} } } });
    expect(await new WixDataStore().claimTask("o1:l1", "tok-123")).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe("PATCH");
    expect(url).toContain("/data/v2/items/o1%3Al1");
    const body = JSON.parse(init.body as string);
    expect(body.patch.dataItemId).toBe("o1:l1");
    expect(body.patch.fieldModifications[0]).toMatchObject({
      action: "SET_FIELD", fieldPath: "claimToken", setFieldOptions: { value: "tok-123" },
    });
    expect(body.condition.filter.$and).toHaveLength(2); // ej beställd ∧ ej claimad
  });

  it("claimTask → 428 WDE0193 (förlorare) → false", async () => {
    mockFetch({ status: 428, json: { message: "WDE0193: Update condition not met." } });
    expect(await new WixDataStore().claimTask("x", "t")).toBe(false);
  });

  it("claimTask → 404 (task saknas) → false", async () => {
    mockFetch({ status: 404, json: {} });
    expect(await new WixDataStore().claimTask("x", "t")).toBe(false);
  });

  it("updateTask: värde → SET_FIELD, undefined → REMOVE_FIELD (override-clear)", async () => {
    const fetchMock = mockFetch({ json: { dataItem: { data: {} } } });
    await new WixDataStore().updateTask("o1:l1", { aliexpressOrderId: "T1", overriddenSupplierProductId: undefined });
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body.patch.fieldModifications).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ action: "SET_FIELD", fieldPath: "aliexpressOrderId" }),
        expect.objectContaining({ action: "REMOVE_FIELD", fieldPath: "overriddenSupplierProductId" }),
      ]),
    );
  });

  it("☠️ updateTask: null → REMOVE_FIELD, aldrig ett null-fält som FRI_TASK inte ser som tomt", async () => {
    const fetchMock = mockFetch({ json: { dataItem: { data: {} } } });
    await new WixDataStore().updateTask("o1:l1", { claimToken: null as unknown as string });
    const body = JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body.patch.fieldModifications).toEqual([{ action: "REMOVE_FIELD", fieldPath: "claimToken" }]);
  });

  it("releaseTask kastar ALDRIG (även 500) — fail-open", async () => {
    mockFetch({ status: 500, json: {} });
    await expect(new WixDataStore().releaseTask("x", "t")).resolves.toBeUndefined();
  });
});

describe("WixDataStore — mappningarForLeverantorsId", () => {
  beforeEach(() => {
    vi.stubEnv("WIX_API_TOKEN", "test-wix-token");
    vi.stubEnv("WIX_SITE_ID", "test-site-id");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    global.fetch = ORIGINAL_FETCH;
    vi.restoreAllMocks();
  });

  it("frågar på supplierProductId, importSparr och vevorArtiklar, hundra id åt gången", async () => {
    const fn = mockFetch({
      json: { dataItems: [{ data: { _id: "w1", wixProductId: "w1", supplierProductId: "vevor:A" } }] },
    });
    const ids = Array.from({ length: 150 }, (_, i) => `vevor:TEST${i}`);
    const rader = await new WixDataStore().mappningarForLeverantorsId([...ids, ids[0]]);
    expect(fn).toHaveBeenCalledTimes(2);
    const kroppar = fn.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string));
    expect(kroppar[0].dataCollectionId).toBe("FyndplatsMappings");
    const villkor = kroppar.map((k) => k.query.filter.$or);
    expect(villkor[0][0].supplierProductId.$in).toHaveLength(100);
    expect(villkor[0][1].importSparr.$in).toEqual(villkor[0][0].supplierProductId.$in);
    // En artikel som sitter som variant på en VEVOR-familj (steg 8).
    expect(villkor[0][2].vevorArtiklar.$hasSome).toEqual(villkor[0][0].supplierProductId.$in);
    expect(villkor[1][0].supplierProductId.$in).toHaveLength(50);
    // Samma rad i två svar blir en.
    expect(rader).toHaveLength(1);
  });

  it("listMappingsMedPrefix frågar med $startsWith, och provar prefixet i koden efteråt", async () => {
    const fn = mockFetch({
      json: {
        dataItems: [
          { data: { _id: "w1", wixProductId: "w1", supplierProductId: "vevor:TESTA" } },
          // Wix jämför utan hänsyn till skiftläge. Raden ska inte följa med.
          { data: { _id: "w2", wixProductId: "w2", supplierProductId: "VEVOR:TESTB" } },
        ],
      },
    });
    const rader = await new WixDataStore().listMappingsMedPrefix("vevor:");
    const kropp = JSON.parse((fn.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(kropp.dataCollectionId).toBe("FyndplatsMappings");
    expect(kropp.query.filter).toEqual({ supplierProductId: { $startsWith: "vevor:" } });
    expect(rader.map((r) => r.wixProductId)).toEqual(["w1"]);
  });

  // Adminsidans översikt (2026-12-15): ett räkneanrop i stället för alla
  // ~20 500 rader, som tog 42 anrop och 19 sekunder.
  it("countPendingReview räknar i Wix med ett anrop och läser inga rader", async () => {
    const fn = mockFetch({ json: { totalCount: 8046 } });
    expect(await new WixDataStore().countPendingReview()).toBe(8046);
    expect(fn).toHaveBeenCalledTimes(1);
    const [url, init] = fn.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/items\/count$/);
    expect(JSON.parse(init.body as string)).toEqual({
      dataCollectionId: "FyndplatsMappings",
      filter: { draftStatus: "pending_review" },
    });
  });

  it("countPendingReview kastar när Wix svarar utan antal, i stället för att visa noll", async () => {
    mockFetch({ json: {} });
    await expect(new WixDataStore().countPendingReview()).rejects.toThrow(/totalCount/);
  });
});

// Aosom-synkens stämplar läses om och sparas en tugga i taget (2026-10-29):
// två anrop per tugga om 50 i stället för två per skriven produkt.
describe("WixDataStore — mappningar i klump", () => {
  beforeEach(() => {
    vi.stubEnv("WIX_API_TOKEN", "test-wix-token");
    vi.stubEnv("WIX_SITE_ID", "test-site-id");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    global.fetch = ORIGINAL_FETCH;
    vi.restoreAllMocks();
  });

  function svar(kropp: unknown) {
    return { ok: true, status: 200, json: async () => kropp, text: async () => JSON.stringify(kropp) } as Response;
  }

  it("läser hundra id per fråga med $in på _id, och bara de efterfrågade raderna kommer med", async () => {
    const idn = Array.from({ length: 150 }, (_, i) => `w${i}`);
    const fn = vi.fn()
      .mockResolvedValueOnce(svar({
        dataItems: [
          { data: { _id: "w0", wixProductId: "w0" } },
          // En rad som inte efterfrågades: ska inte smyga sig in.
          { data: { _id: "annan", wixProductId: "annan" } },
        ],
      }))
      .mockResolvedValueOnce(svar({ dataItems: [{ data: { _id: "w149", wixProductId: "w149" } }] }));
    global.fetch = fn as unknown as typeof fetch;

    const rader = await new WixDataStore().getMappingsByWixProductIds(idn);

    expect([...rader.keys()]).toEqual(["w0", "w149"]);
    expect(fn).toHaveBeenCalledTimes(2);
    const kroppar = fn.mock.calls.map((c) => JSON.parse((c as [string, RequestInit])[1].body as string));
    expect(kroppar[0].query.filter._id.$in).toHaveLength(100);
    expect(kroppar[1].query.filter._id.$in).toHaveLength(50);
  });

  it("sparar i ett massanrop och svarar med de rader Wix inte bekräftade", async () => {
    const fn = vi.fn().mockResolvedValue(svar({
      results: [
        { itemMetadata: { id: "w1", originalIndex: 0, success: true } },
        { itemMetadata: { id: "w2", originalIndex: 1, success: false, error: { code: "WDE0074", description: "fel" } } },
      ],
      bulkActionMetadata: { totalSuccesses: 1, totalFailures: 1, undetailedFailures: 0 },
    }));
    global.fetch = fn as unknown as typeof fetch;

    const m = (id: string) => ({ wixProductId: id, supplierProductId: `aosom:${id}`, variants: [] }) as never;
    const utfall = await new WixDataStore().saveMappings([m("w1"), m("w2")]);

    expect(fn).toHaveBeenCalledTimes(1);
    const [url, init] = fn.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/bulk\/items\/save$/);
    const kropp = JSON.parse(init.body as string);
    expect(kropp.dataItems.map((d: { id: string; data: { _id: string } }) => [d.id, d.data._id])).toEqual([
      ["w1", "w1"],
      ["w2", "w2"],
    ]);
    expect(utfall.fel).toEqual([{ wixProductId: "w2", fel: expect.stringMatching(/WDE0074/) }]);
  });
});

// Granskningskön (2026-12-15): räkningar och de första korten i stället för
// alla ~20 500 mappningar. Filtren är provade mot koden i granskningsko.test.ts;
// här provas vad som skickas till Wix och när läsningen slutar.
describe("WixDataStore — granskningskön", () => {
  beforeEach(() => {
    vi.stubEnv("WIX_API_TOKEN", "test-wix-token");
    vi.stubEnv("WIX_SITE_ID", "test-site-id");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    global.fetch = ORIGINAL_FETCH;
    vi.restoreAllMocks();
  });

  /** En sida med rader, och en nästa markör om Wix har fler. */
  function sidor(...sidorna: { idn: string[]; nasta?: string }[]) {
    const fn = vi.fn();
    for (const sida of sidorna) {
      const kropp = {
        dataItems: sida.idn.map((id) => ({ data: { _id: id, wixProductId: id } })),
        pagingMetadata: { cursors: sida.nasta ? { next: sida.nasta } : {} },
      };
      fn.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => kropp,
        text: async () => JSON.stringify(kropp),
      } as Response);
    }
    global.fetch = fn as unknown as typeof fetch;
    return fn;
  }
  const kropp = (fn: ReturnType<typeof vi.fn>, i: number) =>
    JSON.parse((fn.mock.calls[i] as [string, RequestInit])[1].body as string);
  const NYAST_FORST = [{ fieldName: "createdAt", order: "DESC" }];

  it("countPendingReview med filter räknar med köns Wix-filter, i ett anrop", async () => {
    const fn = mockFetch({ json: { totalCount: 703 } });
    expect(await new WixDataStore().countPendingReview({ euOnly: true, leverantor: "aosom" })).toBe(703);
    expect(fn).toHaveBeenCalledTimes(1);
    const body = kropp(fn, 0);
    expect(body).toEqual({
      dataCollectionId: "FyndplatsMappings",
      filter: koFilterWix({ euOnly: true, leverantor: "aosom" }),
    });
    expect(body.filter.$and[0]).toEqual({ draftStatus: "pending_review" });
  });

  it("de första korten är ETT anrop: filtret, nyast först och gränsen som sidstorlek", async () => {
    const idn = Array.from({ length: 300 }, (_, i) => `w${i}`);
    // Wix har fler rader, men läsningen slutar vid gränsen.
    const fn = sidor({ idn, nasta: "c1" });
    const ut = await new WixDataStore().listPendingReview({ filter: { polishOnly: true }, limit: 300 });
    expect(ut.map((m) => m.wixProductId)).toEqual(idn);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(kropp(fn, 0).query).toEqual({
      filter: koFilterWix({ polishOnly: true }),
      sort: NYAST_FORST,
      cursorPaging: { limit: 300 },
    });
  });

  it("utan gräns läses alla som matchar, 500 i taget med markören", async () => {
    const fn = sidor({ idn: ["a", "b"], nasta: "c1" }, { idn: ["c"] });
    const ut = await new WixDataStore().listPendingReview({});
    expect(ut.map((m) => m.wixProductId)).toEqual(["a", "b", "c"]);
    expect(kropp(fn, 0).query).toEqual({
      filter: { draftStatus: "pending_review" },
      sort: NYAST_FORST,
      cursorPaging: { limit: 500 },
    });
    expect(kropp(fn, 1).query).toEqual({ cursorPaging: { limit: 500, cursor: "c1" } });
  });

  it("EU först: EU-raderna, sedan resten med det som fattas upp till gränsen", async () => {
    const fn = sidor({ idn: ["eu1", "eu2"] }, { idn: ["r1"] });
    const ut = await new WixDataStore().listPendingReview({ filter: { leverantor: "vevor" }, sort: "eu", limit: 5 });
    expect(ut.map((m) => m.wixProductId)).toEqual(["eu1", "eu2", "r1"]);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(kropp(fn, 0).query).toEqual({
      filter: koFilterWix({ leverantor: "vevor", euOnly: true }),
      sort: NYAST_FORST,
      cursorPaging: { limit: 5 },
    });
    expect(kropp(fn, 1).query).toEqual({
      filter: { $and: [koFilterWix({ leverantor: "vevor" }), { hasEuWarehouse: { $ne: true } }] },
      sort: NYAST_FORST,
      cursorPaging: { limit: 3 },
    });
  });

  it("EU först läser bara EU-raderna när de räcker till gränsen", async () => {
    const fn = sidor({ idn: ["eu1", "eu2"], nasta: "c1" });
    const ut = await new WixDataStore().listPendingReview({ sort: "eu", limit: 2 });
    expect(ut.map((m) => m.wixProductId)).toEqual(["eu1", "eu2"]);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("EU först med EU-filtret på är en vanlig läsning nyast först", async () => {
    const fn = sidor({ idn: ["eu1"] });
    await new WixDataStore().listPendingReview({ filter: { euOnly: true }, sort: "eu", limit: 300 });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(kropp(fn, 0).query.filter).toEqual(koFilterWix({ euOnly: true }));
  });

  it("en gräns på noll läser ingenting", async () => {
    const fn = sidor();
    expect(await new WixDataStore().listPendingReview({ limit: 0 })).toEqual([]);
    expect(await new WixDataStore().listReviewedNewestFirst(0)).toEqual([]);
    expect(fn).not.toHaveBeenCalled();
  });

  it("de senast granskade: publicerade och avvisade, nyast importerade först, högst gränsen", async () => {
    const fn = sidor({ idn: ["p1", "a1"], nasta: "c1" });
    const ut = await new WixDataStore().listReviewedNewestFirst(2);
    expect(ut.map((m) => m.wixProductId)).toEqual(["p1", "a1"]);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(kropp(fn, 0).query).toEqual({
      filter: { draftStatus: { $in: ["published", "rejected"] } },
      sort: NYAST_FORST,
      cursorPaging: { limit: 2 },
    });
  });
});

describe("WixDataStore — några fält och SKU-sökning (adminsidorna, 2026-12-16)", () => {
  beforeEach(() => {
    vi.stubEnv("WIX_API_TOKEN", "test-wix-token");
    vi.stubEnv("WIX_SITE_ID", "test-site-id");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    global.fetch = ORIGINAL_FETCH;
    vi.restoreAllMocks();
  });

  function sidor(...sidorna: { rader: Record<string, unknown>[]; nasta?: string }[]) {
    const fn = vi.fn();
    for (const sida of sidorna) {
      const kropp = {
        dataItems: sida.rader.map((data) => ({ data })),
        pagingMetadata: { cursors: sida.nasta ? { next: sida.nasta } : {} },
      };
      fn.mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => kropp,
        text: async () => JSON.stringify(kropp),
      } as Response);
    }
    global.fetch = fn as unknown as typeof fetch;
    return fn;
  }
  const kropp = (fn: ReturnType<typeof vi.fn>, i: number) =>
    JSON.parse((fn.mock.calls[i] as [string, RequestInit])[1].body as string);

  it("listMappingFalt ber om bara fälten, på varje sida, 1 000 rader åt gången och utan sortering", async () => {
    const sida1 = Array.from({ length: 1000 }, (_, i) => ({ _id: `m${i}`, wixProductId: `m${i}`, seoTitle: `T${i}` }));
    const sida2 = [{ _id: "m1000", wixProductId: "m1000", seoTitle: "T1000" }];
    const fn = sidor({ rader: sida1, nasta: "c1" }, { rader: sida2 });

    const rader = await new WixDataStore().listMappingFalt(["seoTitle", "variants"]);

    expect(rader).toHaveLength(1001);
    // `_id` står kvar, som på alla rader klienten läser (utanSystemfalt).
    expect(rader[0]).toEqual({ _id: "m0", wixProductId: "m0", seoTitle: "T0" });
    expect(fn).toHaveBeenCalledTimes(2);
    expect(kropp(fn, 0).query).toEqual({
      filter: {},
      sort: [],
      cursorPaging: { limit: 1000 },
      fields: ["wixProductId", "seoTitle", "variants"],
    });
    // Fälten följer med markören också, annars svarar Wix med hela rader.
    expect(kropp(fn, 1).query).toEqual({
      cursorPaging: { limit: 1000, cursor: "c1" },
      fields: ["wixProductId", "seoTitle", "variants"],
    });
  });

  it("listMappingFalt med `forsta` läser en sida och slutar, fast Wix har fler", async () => {
    const sida1 = Array.from({ length: 100 }, (_, i) => ({ _id: `m${i}`, wixProductId: `m${i}` }));
    const fn = sidor({ rader: sida1, nasta: "c1" });

    const rader = await new WixDataStore().listMappingFalt(["variants"], { forsta: 100 });

    expect(rader).toHaveLength(100);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(kropp(fn, 0).query.cursorPaging).toEqual({ limit: 100 });
  });

  it("listMappingFalt med `forsta` 0 frågar inte Wix", async () => {
    const fn = sidor();
    expect(await new WixDataStore().listMappingFalt(["variants"], { forsta: 0 })).toEqual([]);
    expect(fn).not.toHaveBeenCalled();
  });

  it("mappningarMedSku låter Wix söka i varianterna och gallrar bort rader som bara börjar likadant", async () => {
    const fn = sidor({
      rader: [
        { _id: "a", wixProductId: "a", variants: [{ sku: "PROV-1" }] },
        { _id: "b", wixProductId: "b", variants: [{ sku: "prov-10" }] },
        { _id: "c", wixProductId: "c", variants: [{ sku: "X" }, { sku: "Prov-1" }] },
      ],
    });

    const traffar = await new WixDataStore().mappningarMedSku("prov-1");

    expect(traffar.map((m) => m.wixProductId)).toEqual(["a", "c"]);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(kropp(fn, 0).query.filter).toEqual({ "variants.sku": { $startsWith: "prov-1" } });
    // Bara det källuppslaget använder, så att en kort SKU med många träffar förblir lätt.
    expect(kropp(fn, 0).query.fields).toEqual(["wixProductId", "seoTitle", "variants"]);
  });

  it("mappningarMedSku med tom SKU frågar inte Wix", async () => {
    const fn = sidor();
    expect(await new WixDataStore().mappningarMedSku("")).toEqual([]);
    expect(fn).not.toHaveBeenCalled();
  });
});
