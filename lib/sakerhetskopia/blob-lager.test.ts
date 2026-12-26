import { describe, expect, it } from "vitest";
import { BlobKopialager, blobNyckel, DYGN_KVAR } from "./blob-lager";

const NYCKEL = { token: "vercel_blob_rw_lager1_hemlig", lager: "lager1" };
const NAMN = "varor/2026-12-27T01-00-12Z_13012.ndjson.gz";

/** En falsk lagring som minns varje anrop och svarar med det testet säger. */
function falskFetch(svar: (url: URL, init: RequestInit) => Response) {
  const anrop: Array<{ url: URL; init: RequestInit; rubriker: Headers }> = [];
  const f = (async (url: string | URL, init: RequestInit = {}) => {
    const u = new URL(String(url));
    anrop.push({ url: u, init, rubriker: new Headers(init.headers) });
    return svar(u, init);
  }) as typeof fetch;
  return { f, anrop };
}

describe("nyckeln till lagret", () => {
  it("tar den fasta nyckeln, annars Vercels korta och lagrets id", () => {
    expect(blobNyckel(null, { BLOB_READ_WRITE_TOKEN: NYCKEL.token })).toEqual(NYCKEL);
    expect(blobNyckel("kort", { BLOB_STORE_ID: "store_lager1" })).toEqual({ token: "kort", lager: "lager1" });
  });

  it("är tom när inget lager är kopplat", () => {
    expect(blobNyckel("kort", {})).toBeNull();
    expect(blobNyckel(null, { BLOB_STORE_ID: "store_lager1" })).toBeNull();
  });
});

describe("kopian i Vercels lagring", () => {
  it("☠️ sparas privat och tar bort sig själv", async () => {
    const { f, anrop } = falskFetch(() => Response.json({ pathname: NAMN }));
    await new BlobKopialager(NYCKEL, f).spara(NAMN, new Uint8Array([1, 2, 3]));
    expect(anrop).toHaveLength(1);
    const { url, init, rubriker } = anrop[0];
    expect(init.method).toBe("PUT");
    expect(url.searchParams.get("pathname")).toBe(NAMN);
    expect(rubriker.get("x-vercel-blob-access")).toBe("private");
    expect(rubriker.get("x-ttl-days")).toBe(String(DYGN_KVAR));
    expect(rubriker.get("authorization")).toBe(`Bearer ${NYCKEL.token}`);
  });

  it("listar kopiorna med den nyaste först och hoppar över annat", async () => {
    const blobs = [
      { pathname: "varor/2026-12-26T01-00-10Z_12990.ndjson.gz", size: 14 },
      { pathname: NAMN, size: 15 },
      { pathname: "varor/anteckning.txt", size: 1 },
    ];
    const { f } = falskFetch(() => Response.json({ blobs, hasMore: false }));
    expect(await new BlobKopialager(NYCKEL, f).lista()).toEqual([
      { namn: NAMN, taget: "2026-12-27T01:00:12.000Z", antal: 13_012, bytes: 15 },
      { namn: blobs[0].pathname, taget: "2026-12-26T01:00:10.000Z", antal: 12_990, bytes: 14 },
    ]);
  });

  it("läser filen ur det privata lagret, förbi mellanlagringen", async () => {
    const { f, anrop } = falskFetch(() => new Response(new Uint8Array([7, 8])));
    expect(await new BlobKopialager(NYCKEL, f).las(NAMN)).toEqual(new Uint8Array([7, 8]));
    expect(anrop[0].url.href).toBe(`https://lager1.private.blob.vercel-storage.com/${NAMN}?cache=0`);
    expect(anrop[0].rubriker.get("authorization")).toBe(`Bearer ${NYCKEL.token}`);
  });

  it("raderar en fil på dess namn", async () => {
    const { f, anrop } = falskFetch(() => Response.json({}));
    await new BlobKopialager(NYCKEL, f).radera(NAMN);
    expect(anrop[0].url.href).toBe("https://vercel.com/api/blob/delete");
    expect(anrop[0].init.method).toBe("POST");
    expect(JSON.parse(String(anrop[0].init.body))).toEqual({ urls: [NAMN] });
  });

  it("☠️ ett nej från lagret kastar med koden men aldrig med nyckeln", async () => {
    const { f } = falskFetch(() => Response.json({ error: { code: "forbidden", message: `nej till ${NYCKEL.token}` } }, { status: 403 }));
    const lager = new BlobKopialager(NYCKEL, f);
    for (const forsok of [() => lager.lista(), () => lager.las(NAMN), () => lager.spara(NAMN, new Uint8Array([1])), () => lager.radera(NAMN)]) {
      const fel = await forsok().then(
        () => "",
        (e: Error) => e.message,
      );
      expect(fel).toContain("403");
      expect(fel).not.toContain("hemlig");
    }
  });
});
