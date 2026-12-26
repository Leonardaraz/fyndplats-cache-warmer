import { gunzipSync, gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { WixAnrop } from "@/lib/polish/skrivplan";
import {
  aterstall,
  type Aterstallbart,
  filnamn,
  jamforSida,
  type Kopiafil,
  type Kopialager,
  larmNarDetFoll,
  larmOmMinskning,
  rader,
  tagKopia,
  tolkaFilnamn,
} from "./kopia";

type Obj = Record<string, unknown>;

const pid = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;

const produkt = (n: number, mer: Obj = {}): Obj => ({
  id: pid(n),
  revision: String(n),
  name: `Vara ${n}`,
  slug: `vara-${n}`,
  plainDescription: `<p>Text om vara ${n}</p>`,
  visible: true,
  seoData: {
    tags: [
      { type: "title", children: `Vara ${n} | Fyndplats`, custom: false, disabled: false },
      { type: "meta", props: { name: "description", content: `Kort om vara ${n}` }, children: "", custom: false, disabled: false },
    ],
    settings: { preventAutoRedirect: false, keywords: [] },
  },
  media: {
    itemsInfo: {
      items: [
        { id: `bild${n}a`, altText: "framifrån", image: { url: "https://exempel.test/a" } },
        { id: `bild${n}b`, altText: "från sidan", image: { url: "https://exempel.test/b" } },
      ],
    },
  },
  options: [],
  ...mer,
});

/** En falsk Wix: hela katalogen i sidor om hundra, och en produkt i taget med PATCH. */
function falskWix(produkter: Obj[], opts: { fallSida?: number; utanMarkor?: boolean; perSida?: number } = {}) {
  const perSida = opts.perSida ?? 100;
  const butik = new Map(produkter.map((p) => [p.id as string, structuredClone(p)]));
  const anrop: Array<{ metod: string; sokvag: string; kropp?: Obj }> = [];
  let baraSynliga = false;
  const wix: WixAnrop = async (metod, sokvag, kropp) => {
    anrop.push({ metod, sokvag, kropp: kropp as Obj | undefined });
    if (metod === "POST" && sokvag === "/stores/v3/products/query") {
      const q = ((kropp as Obj).query ?? {}) as Obj;
      const paging = (q.cursorPaging ?? {}) as Obj;
      if (paging.cursor !== undefined && q.filter !== undefined) throw new Error("Wix 400: INVALID_CURSOR");
      const sida = paging.cursor === undefined ? 0 : Number(String(paging.cursor).slice(1));
      if (sida === opts.fallSida) throw new Error("Wix 500: fel");
      // Som den riktiga: markören bär filtret från första sidan.
      if (sida === 0) baraSynliga = (q.filter as Obj | undefined)?.visible === true;
      const synliga = [...butik.values()].filter((p) => !baraSynliga || p.visible === true);
      const del = synliga.slice(sida * perSida, (sida + 1) * perSida);
      const mer = (sida + 1) * perSida < synliga.length;
      return {
        products: structuredClone(del),
        pagingMetadata: { hasNext: mer, cursors: mer && !opts.utanMarkor ? { next: `m${sida + 1}` } : {} },
      };
    }
    const id = /^\/stores\/v3\/products\/([0-9a-f-]{36})/.exec(sokvag)?.[1] ?? "";
    const p = butik.get(id);
    if (!p) throw new Error("Wix 404: finns inte");
    if (metod === "GET") return { product: structuredClone(p) };
    if (metod === "PATCH") {
      const k = (kropp as Obj).product as Obj;
      if (k.revision !== p.revision) throw new Error("Wix 409: revision");
      for (const f of ((kropp as Obj).fieldMask as Obj).paths as string[]) p[f] = structuredClone(k[f]);
      p.revision = String(Number(p.revision) + 1);
      return { product: structuredClone(p) };
    }
    throw new Error(`oväntat anrop ${metod} ${sokvag}`);
  };
  return { wix, anrop, butik };
}

class MinnesLager implements Kopialager {
  filer = new Map<string, Uint8Array>();
  /** Vad som händer med filen på vägen in, för att pröva återläsningen. */
  forvansk = (gz: Uint8Array) => gz;
  async lista(): Promise<Kopiafil[]> {
    return [...this.filer.entries()]
      .flatMap(([namn, gz]) => {
        const t = tolkaFilnamn(namn);
        return t ? [{ namn, bytes: gz.length, ...t }] : [];
      })
      .sort((a, b) => (a.taget < b.taget ? 1 : -1));
  }
  async spara(namn: string, gz: Uint8Array): Promise<void> {
    this.filer.set(namn, this.forvansk(gz));
  }
  async radera(namn: string): Promise<void> {
    this.filer.delete(namn);
  }
  async las(namn: string): Promise<Uint8Array> {
    const gz = this.filer.get(namn);
    if (!gz) throw new Error("filen finns inte");
    return gz;
  }
}

const NU = new Date("2026-12-27T01:00:12.345Z");
const klocka = () => NU;
const katalog = (antal: number) => Array.from({ length: antal }, (_, i) => produkt(i + 1));

describe("filnamnet bär tiden och antalet", () => {
  it("går fram och tillbaka", () => {
    const namn = filnamn(NU, 13_012);
    expect(namn).toBe("varor/2026-12-27T01-00-12Z_13012.ndjson.gz");
    expect(tolkaFilnamn(namn)).toEqual({ taget: "2026-12-27T01:00:12.000Z", antal: 13_012 });
    expect(tolkaFilnamn("annat/fil.txt")).toBeNull();
  });
});

describe("kopian tas", () => {
  it("sparar varje synlig produkt på en egen rad, som Wix lämnade den", async () => {
    const lager = new MinnesLager();
    const { wix, anrop } = falskWix([...katalog(250), produkt(900, { visible: false })]);
    const u = await tagKopia({ wix, lager, klocka }, { golv: 100 });
    expect(u).toMatchObject({ tagen: true, minskat: false, forra: null });
    expect(u.fil.antal).toBe(250);
    const text = gunzipSync(await lager.las(u.fil.namn)).toString("utf8");
    const rader = text.trimEnd().split("\n").map((r) => JSON.parse(r) as Obj);
    expect(rader).toHaveLength(250);
    expect(rader[0]).toEqual(produkt(1));
    // Tre sidor: filtret bara på den första, fälten på alla.
    const fragor = anrop.map((a) => a.kropp as Obj);
    expect(fragor).toHaveLength(3);
    expect(fragor.every((f) => (f.fields as string[]).includes("PLAIN_DESCRIPTION") && (f.fields as string[]).includes("MEDIA_ITEMS_INFO"))).toBe(true);
  });

  it("☠️ sparar ingenting när en sida av katalogen inte gick att läsa", async () => {
    const lager = new MinnesLager();
    const { wix } = falskWix(katalog(250), { fallSida: 1 });
    await expect(tagKopia({ wix, lager, klocka }, { golv: 1 })).rejects.toThrow("Wix 500");
    expect(lager.filer.size).toBe(0);
  });

  it("☠️ sparar ingenting när katalogen tar slut för tidigt", async () => {
    const lager = new MinnesLager();
    await expect(tagKopia({ wix: falskWix(katalog(250), { utanMarkor: true }).wix, lager, klocka }, { golv: 1 })).rejects.toThrow("markör");
    await expect(tagKopia({ wix: falskWix(katalog(30)).wix, lager, klocka }, { golv: 100 })).rejects.toThrow("golvet");
    expect(lager.filer.size).toBe(0);
  });

  it("☠️ läser tillbaka filen, och säger till när den är trasig eller kortare än den ska", async () => {
    const text = (gz: Uint8Array) => gunzipSync(gz).toString("utf8");
    const forvansk = [
      (gz: Uint8Array) => gz.slice(0, gz.length - 20),
      (gz: Uint8Array) => new Uint8Array(gzipSync(text(gz).split("\n").slice(3).join("\n"))),
    ];
    for (const f of forvansk) {
      const lager = new MinnesLager();
      lager.forvansk = f;
      await expect(tagKopia({ wix: falskWix(katalog(120)).wix, lager, klocka }, { golv: 1 })).rejects.toThrow("tillbaka");
      // Annars hade den sett ut som en färsk kopia: inget larm, och en återställning ur en trasig fil.
      expect(await lager.lista()).toEqual([]);
    }
  });

  it("läsningen kastar när filen slutar mitt i en rad", async () => {
    const lasAllt = async () => {
      for await (const _ of rader(new Uint8Array(gzipSync('{"id":"1"}\n{"id":')))) void _;
    };
    await expect(lasAllt()).rejects.toThrow("mitt i en rad");
  });

  it("tar ingen ny kopia när det finns en från samma natt, om den inte tvingas", async () => {
    const lager = new MinnesLager();
    const { wix, anrop } = falskWix(katalog(120));
    await lager.spara(filnamn(new Date("2026-12-26T20:00:00Z"), 120), new Uint8Array([1]));
    const u = await tagKopia({ wix, lager, klocka }, { golv: 1 });
    expect(u.tagen).toBe(false);
    expect(anrop).toHaveLength(0);
    expect((await tagKopia({ wix, lager, klocka }, { golv: 1, tvinga: true })).tagen).toBe(true);
  });

  it("sparar men flaggar när var tionde sida är borta sedan förra kopian", async () => {
    const lager = new MinnesLager();
    await lager.spara(filnamn(new Date("2026-12-26T01:00:00Z"), 200), new Uint8Array([1]));
    const u = await tagKopia({ wix: falskWix(katalog(179)).wix, lager, klocka }, { golv: 1 });
    expect(u).toMatchObject({ tagen: true, minskat: true });
    expect(u.forra?.antal).toBe(200);
  });
});

describe("larmen", () => {
  const fil = (taget: string, antal: number): Kopiafil => ({ namn: filnamn(new Date(taget), antal), taget, antal, bytes: 1 });

  it("säger till när var tionde sida försvunnit, annars inte", () => {
    const fore = fil("2026-12-26T01:00:00Z", 13_012);
    expect(larmOmMinskning({ tagen: true, fil: fil("2026-12-27T01:00:00Z", 12_990), forra: fore, minskat: false })).toBeNull();
    const larm = larmOmMinskning({ tagen: true, fil: fil("2026-12-27T01:00:00Z", 9_800), forra: fore, minskat: true });
    expect(larm?.text).toContain("9 800");
    expect(larm?.text).toContain("13 012");
  });

  it("en natt som faller är tyst, två i rad larmar", () => {
    const natt = (iso: string) => fil(iso, 13_012);
    expect(larmNarDetFoll("Wix 500", natt("2026-12-26T01:00:12Z"), NU)).toBeNull();
    expect(larmNarDetFoll("Wix 500", natt("2026-12-25T01:00:12Z"), NU)?.text).toContain("Wix 500");
    expect(larmNarDetFoll("Wix 500", null, NU)?.text).toContain("ingen kopia");
  });
});

describe("sidan jämförs med kopian", () => {
  it("nämner bara fälten som skiljer sig", () => {
    const fore = produkt(1);
    expect(jamforSida(fore, produkt(1, { revision: "77", inventory: { x: 1 } }))).toEqual([]);
    expect(jamforSida(fore, produkt(1, { name: "Annat", plainDescription: "" }))).toEqual(["name", "plainDescription"]);
    const seo = structuredClone(fore.seoData) as { tags: Obj[] };
    seo.tags[0].children = "Annan titel";
    expect(jamforSida(fore, produkt(1, { seoData: seo }))).toEqual(["seoData"]);
    const media = structuredClone(fore.media) as { itemsInfo: { items: Obj[] } };
    media.itemsInfo.items[1].altText = "";
    expect(jamforSida(fore, produkt(1, { media }))).toEqual(["media"]);
  });

  it("bryr sig inte om bildens adress eller storlek, bara vilken bild och dess text", () => {
    const media = { itemsInfo: { items: (produkt(1).media as { itemsInfo: { items: Obj[] } }).itemsInfo.items.map((b) => ({ ...b, image: { url: "https://exempel.test/ny" } })) } };
    expect(jamforSida(produkt(1), produkt(1, { media }))).toEqual([]);
  });
});

describe("en sida läggs tillbaka", () => {
  const ALLA: Aterstallbart[] = ["name", "plainDescription", "seoData", "media"];

  async function lage(andra: (p: Obj) => void) {
    const lager = new MinnesLager();
    const w = falskWix(katalog(5));
    const { fil } = await tagKopia({ wix: w.wix, lager, klocka }, { golv: 1 });
    andra(w.butik.get(pid(2)) as Obj);
    w.anrop.length = 0;
    return { ...w, lager, namn: fil.namn };
  }

  it("torrt läge skriver ingenting och räknar sidorna som skiljer sig", async () => {
    const { wix, lager, namn, anrop } = await lage((p) => {
      p.plainDescription = "";
    });
    const u = await aterstall({ wix, lager }, { namn, pids: [pid(1), pid(2)], falt: ALLA, skriv: false, bekrafta: null });
    expect(u).toMatchObject({ ok: true, attSkriva: 1 });
    expect(u.rader).toEqual([
      { kort: "00000001", ok: true, skiljer: [] },
      { kort: "00000002", ok: true, skiljer: ["plainDescription"] },
    ]);
    expect(anrop.every((a) => a.metod === "GET")).toBe(true);
  });

  it("☠️ skarpt läge skriver bara de fält som skiljer sig, bilderna för sig och aldrig synlighet, pris eller val", async () => {
    const { wix, lager, namn, anrop, butik } = await lage((p) => {
      p.plainDescription = "";
      p.name = "Fel namn";
      p.media = { itemsInfo: { items: [] } };
      p.visible = false;
    });
    const uppfriskade: string[] = [];
    const uppfriska = async (slug: string) => void uppfriskade.push(slug);
    const u = await aterstall({ wix, lager, uppfriska }, { namn, pids: [pid(1), pid(2)], falt: ALLA, skriv: true, bekrafta: 1 });
    expect(u).toMatchObject({ ok: true, attSkriva: 1 });
    // Butikens sida byggs om direkt, men bara den som ändrats.
    expect(uppfriskade).toEqual(["vara-2"]);
    const skrivningar = anrop.filter((a) => a.metod === "PATCH").map((a) => a.kropp as { product: Obj; fieldMask: { paths: string[] } });
    expect(skrivningar.map((s) => s.fieldMask.paths)).toEqual([["name", "plainDescription"], ["media"]]);
    expect(Object.keys(skrivningar[0].product).sort()).toEqual(["name", "plainDescription", "revision"]);
    expect(skrivningar[1].product.media).toEqual({
      itemsInfo: { items: [{ id: "bild2a", altText: "framifrån" }, { id: "bild2b", altText: "från sidan" }] },
    });
    expect(butik.get(pid(2))).toMatchObject({ name: "Vara 2", plainDescription: "<p>Text om vara 2</p>", visible: false });
  });

  it("rör bara fälten man bad om", async () => {
    const { wix, lager, namn, butik } = await lage((p) => {
      p.plainDescription = "";
      p.name = "Nytt namn som ska vara kvar";
    });
    await aterstall({ wix, lager }, { namn, pids: [pid(2)], falt: ["plainDescription"], skriv: true, bekrafta: 1 });
    expect(butik.get(pid(2))).toMatchObject({ name: "Nytt namn som ska vara kvar", plainDescription: "<p>Text om vara 2</p>" });
  });

  it("☠️ skarpt läge kräver antalet som torrkörningen sa", async () => {
    const { wix, lager, namn, anrop } = await lage((p) => {
      p.plainDescription = "";
    });
    const u = await aterstall({ wix, lager }, { namn, pids: [pid(2)], falt: ALLA, skriv: true, bekrafta: 2 });
    expect(u.ok).toBe(false);
    expect(u.avbrutet).toContain("1");
    expect(anrop.some((a) => a.metod === "PATCH")).toBe(false);
  });

  it("☠️ skriver ingenting alls när en av sidorna saknas i kopian", async () => {
    const { wix, lager, namn, anrop } = await lage((p) => {
      p.plainDescription = "";
    });
    const u = await aterstall({ wix, lager }, { namn, pids: [pid(2), pid(77)], falt: ALLA, skriv: true, bekrafta: 1 });
    expect(u).toMatchObject({ ok: false });
    expect(u.avbrutet).toContain("00000077");
    expect(anrop.some((a) => a.metod === "PATCH")).toBe(false);
  });

  it("☠️ lägger inte tillbaka en bildlista som saknar en bild ett färgval pekar på", async () => {
    const { wix, lager, namn, anrop } = await lage((p) => {
      p.media = { itemsInfo: { items: [{ id: "ny-fargbild", altText: "röd" }] } };
      p.options = [{ choicesSettings: { choices: [{ linkedMedia: [{ id: "ny-fargbild" }] }] } }];
    });
    const u = await aterstall({ wix, lager }, { namn, pids: [pid(2)], falt: ["media"], skriv: false, bekrafta: null });
    expect(u.ok).toBe(false);
    expect(u.rader[0].fel).toContain("färgval");
    expect(anrop.some((a) => a.metod === "PATCH")).toBe(false);
  });

  it("☠️ lägger aldrig tillbaka ett tomt fält över en text som finns", async () => {
    const lager = new MinnesLager();
    const w = falskWix([produkt(1, { plainDescription: "" }), produkt(2)]);
    const { fil } = await tagKopia({ wix: w.wix, lager, klocka }, { golv: 1 });
    (w.butik.get(pid(1)) as Obj).plainDescription = "<p>Skriven efter kopian</p>";
    const u = await aterstall({ wix: w.wix, lager }, { namn: fil.namn, pids: [pid(1)], falt: ALLA, skriv: true, bekrafta: 1 });
    expect(u.ok).toBe(false);
    expect(u.rader[0].fel).toContain("tom");
    expect(w.butik.get(pid(1))?.plainDescription).toBe("<p>Skriven efter kopian</p>");
  });

  it("text med radtecknen U+2028 och U+2029 kommer hel tillbaka", async () => {
    const lager = new MinnesLager();
    const text = "<p>rad ett\u2028rad två\u2029rad tre\nrad fyra</p>";
    const w = falskWix([produkt(1, { plainDescription: text }), produkt(2)]);
    const { fil } = await tagKopia({ wix: w.wix, lager, klocka }, { golv: 1 });
    (w.butik.get(pid(1)) as Obj).plainDescription = "";
    await aterstall({ wix: w.wix, lager }, { namn: fil.namn, pids: [pid(1)], falt: ["plainDescription"], skriv: true, bekrafta: 1 });
    expect(w.butik.get(pid(1))?.plainDescription).toBe(text);
  });

  it("☠️ läser tillbaka sidan efter skrivningen: ett svar utan fel är inget kvitto", async () => {
    const { wix, lager, namn } = await lage((p) => {
      p.plainDescription = "";
    });
    const dov: WixAnrop = async (metod, sokvag, kropp) => (metod === "PATCH" ? { product: {} } : wix(metod, sokvag, kropp));
    const u = await aterstall({ wix: dov, lager }, { namn, pids: [pid(2)], falt: ALLA, skriv: true, bekrafta: 1 });
    expect(u.ok).toBe(false);
    expect(u.rader[0].fel).toContain("plainDescription");
  });
});
