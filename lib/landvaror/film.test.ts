import { describe, expect, it, vi } from "vitest";
import type { ProductMappingRecord } from "@/lib/store";
import { filmenArTextfri, landetsFilm, lasFilmmapp, type Filmfil } from "./film";
import type { Video } from "./video";

const fil = (id: string, displayName: string, over: Partial<Filmfil> = {}): Filmfil => ({
  id,
  displayName,
  operationStatus: "READY",
  state: "OK",
  createdDate: "2027-01-05T10:00:00Z",
  media: { video: { id, resolutions: [{ url: `https://video.wixstatic.com/video/${id}/720p/mp4/file.mp4`, format: "mp4", width: 1280, height: 720 }], durationInMilliseconds: 30_000 } },
  ...over,
});
const film = (id: string): Video => ({ id, b: 1280, h: 720, sek: 30, filer: [{ url: `https://video.wixstatic.com/video/${id}/720p/mp4/file.mp4`, b: 1280, h: 720 }] });

/** Media Manager med en mapp och filerna i den, två per sida. */
function wix(filer: Filmfil[], mappar = [{ id: "m0", displayName: "produktvideor", state: "OK" }, { id: "m1", displayName: "produktvideor-dk", state: "OK" }]) {
  return vi.fn(async (vag: string) => {
    if (vag === "folders/search") return { folders: mappar };
    const u = new URL(`https://x/${vag}`);
    expect(u.searchParams.get("parentFolderId")).toBe("m1");
    const fran = Number(u.searchParams.get("paging.cursor") ?? 0);
    const nasta = fran + 2 < filer.length ? String(fran + 2) : undefined;
    return { files: filer.slice(fran, fran + 2), nextCursor: { hasNext: Boolean(nasta), cursors: { next: nasta } } };
  });
}

describe("lasFilmmapp", () => {
  it("läser alla sidor i mappen med rätt namn och hittar varan på filnamnet", async () => {
    const las = wix([fil("a", "fyndplats-laststang-pickup.mp4"), fil("b", "fyndplats-dk-korvstoppare-1-5-liter.mp4"), fil("c", "fyndplats-boxningsstallning.mp4")]);
    const ut = await lasFilmmapp("produktvideor-dk", las);
    expect([...ut].map(([adress, v]) => [adress, v.id])).toEqual([["laststang-pickup", "a"], ["korvstoppare-1-5-liter", "b"], ["boxningsstallning", "c"]]);
    expect(ut.get("laststang-pickup")).toEqual(film("a"));
    expect(las).toHaveBeenCalledTimes(3);
  });

  it("tar den nyaste versionen, och den senast uppladdade av två lika", async () => {
    const filer = [fil("v2", "fyndplats-tumlare.v2.mp4"), fil("v1", "fyndplats-tumlare.mp4"), fil("v10", "fyndplats-tumlare.v10.mp4"), fil("ny", "fyndplats-press.mp4", { createdDate: "2027-01-06T10:00:00Z" }), fil("gammal", "fyndplats-press.mp4")];
    const ut = await lasFilmmapp("produktvideor-dk", wix(filer));
    expect(ut.get("tumlare")!.id).toBe("v10");
    expect(ut.get("press")!.id).toBe("ny");
  });

  it("tar inte med en film som ännu bearbetas, som slängts eller som inte går att spela", async () => {
    const filer = [fil("a", "fyndplats-ett.mp4", { operationStatus: "PENDING" }), fil("b", "fyndplats-tva.mp4", { state: "DELETED" }), fil("c", "fyndplats-tre.mp4", { media: {} }), fil("d", "sommarfilm.mp4")];
    expect((await lasFilmmapp("produktvideor-dk", wix(filer))).size).toBe(0);
  });

  it("är tom när mappen inte finns, och kastar när Wix inte svarar", async () => {
    // Sökningen ger också namn som bara liknar.
    expect((await lasFilmmapp("produktvideor-dk", wix([], [{ id: "m0", displayName: "produktvideor", state: "OK" }]))).size).toBe(0);
    await expect(lasFilmmapp("produktvideor-dk", async () => Promise.reject(new Error("Wix svarade 500")))).rejects.toThrow("500");
  });
});

describe("landetsFilm", () => {
  const lista = { egna: new Map([["press", film("dansk")]]), textfria: new Set(["ren"]) };
  it("är landets egen film när den finns", () => {
    expect(landetsFilm({ svenskAdress: "press", video: film("svensk") }, lista, false)).toEqual(film("dansk"));
    expect(landetsFilm({ svenskAdress: "press", video: film("svensk") }, lista, true)).toEqual(film("dansk"));
  });
  it("är den svenska bara när den saknar text", () => {
    expect(landetsFilm({ svenskAdress: "soffa", video: film("svensk") }, lista, true)).toEqual(film("svensk"));
    expect(landetsFilm({ svenskAdress: "soffa", video: film("ren") }, lista, false)).toEqual(film("ren"));
    expect(landetsFilm({ svenskAdress: "soffa", video: film("svensk") }, lista, false)).toBeUndefined();
    expect(landetsFilm({ svenskAdress: "soffa" }, lista, true)).toBeUndefined();
  });
});

describe("filmenArTextfri", () => {
  it("☠️ gäller bara leverantören vars filmer görs utan text", () => {
    const m = (supplierProductId: string, supplier?: string) => ({ supplierProductId, supplier }) as ProductMappingRecord;
    expect(filmenArTextfri(m("aosom:1", "aosom"))).toBe(true);
    expect(filmenArTextfri(m("vevor:1", "vevor"))).toBe(false);
    expect(filmenArTextfri(m("1005000000000000", "aliexpress"))).toBe(false);
    expect(filmenArTextfri(m("x", "nagon-annan"))).toBe(false);
  });
});
