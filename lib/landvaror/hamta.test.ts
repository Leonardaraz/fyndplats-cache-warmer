// Alla id och adresser här är påhittade.
import { describe, expect, it } from "vitest";
import type { Svenskvara } from "./bilder";
import { hamtaVaror, type Hamtdeps } from "./hamta";

const vara = (id: string, over: Partial<Svenskvara> = {}): Svenskvara => ({ id, slug: `vara-${id}`, ...over });
const variant = (id: string, produkt: string, ...val: [string, string][]) => ({
  id, visible: true, productData: { productId: produkt },
  optionChoices: val.map(([optionId, choiceId]) => ({ optionChoiceIds: { optionId, choiceId }, optionChoiceNames: { choiceName: choiceId } })),
});
type Fraga = { vag: string; body: { query: { filter?: Record<string, { $in: string[] }>; cursorPaging: { limit: number; cursor?: string } } } };

function deps(varor: Svenskvara[], varianter: ReturnType<typeof variant>[], over: Partial<Hamtdeps> = {}) {
  const fragor: Fraga[] = [];
  const en: string[] = [];
  const d: Hamtdeps = {
    post: async (vag, body) => {
      const f = { vag, body } as Fraga;
      fragor.push(f);
      const filter = f.body.query.filter ?? {};
      if (vag === "query") {
        const [falt, { $in }] = Object.entries(filter)[0];
        return { products: varor.filter((v) => $in.includes(v[falt as "id" | "slug"])) };
      }
      return { variants: varianter.filter((v) => filter["productData.productId"].$in.includes(v.productData.productId)), pagingMetadata: { hasNext: false } };
    },
    en: async (vag) => { en.push(vag); return null; },
    ...over,
  };
  return { d, fragor, en };
}

describe("hamtaVaror", () => {
  it("läser id och adresser i grupp, med varianterna i valens ordning", async () => {
    const a = vara("a", { options: [{ id: "farg", name: "Färg", choicesSettings: { choices: [{ choiceId: "vit", name: "Vit" }, { choiceId: "svart", name: "Svart" }] } }] });
    const { d, fragor, en } = deps([a, vara("b")], [variant("v2", "a", ["farg", "svart"]), variant("v1", "a", ["farg", "vit"]), variant("v3", "b")]);
    const ut = await hamtaVaror(["a", "slug/vara-b"], d);
    expect([...ut.keys()]).toEqual(["a", "slug/vara-b"]);
    expect(ut.get("a")!.variantsInfo!.variants!.map((v) => v.id)).toEqual(["v1", "v2"]);
    expect(ut.get("a")!.variantsInfo!.variants![0].choices![0].optionChoiceNames!.choiceName).toBe("vit");
    expect(ut.get("slug/vara-b")!.variantsInfo!.variants!.map((v) => v.id)).toEqual(["v3"]);
    expect(fragor.map((f) => f.vag)).toEqual(["query", "query-variants", "query", "query-variants"]);
    expect(en).toEqual([]);
  });

  it("frågar aldrig om fler än hundra åt gången, och läser alla sidor med varianter", async () => {
    const id = Array.from({ length: 130 }, (_, i) => `p${i}`);
    const alla = id.map((x) => variant(`v-${x}`, x));
    const { d, fragor } = deps(id.map((x) => vara(x)), alla);
    const forst = d.post;
    d.post = async (vag, body) => {
      const f = body as Fraga["body"];
      if (vag !== "query-variants") return forst(vag, body);
      const svar = f.query.cursorPaging.cursor ? alla.slice(40, 100) : alla.slice(0, 40);
      fragor.push({ vag, body: f });
      if (f.query.filter && f.query.filter["productData.productId"].$in.includes("p129")) return { variants: alla.slice(100), pagingMetadata: { hasNext: false } };
      return { variants: svar, pagingMetadata: f.query.cursorPaging.cursor ? { hasNext: false } : { hasNext: true, cursors: { next: "sida2" } } };
    };
    const ut = await hamtaVaror(id, d);
    expect(ut.size).toBe(130);
    for (const f of fragor) if (f.vag === "query") expect(Object.values(f.body.query.filter!)[0].$in.length).toBeLessThanOrEqual(100);
    expect(fragor.filter((f) => f.vag === "query-variants")).toHaveLength(3);
  });

  it("☠️ en vara som saknas i gruppen läses för sig: bara Wix eget nej betyder borta", async () => {
    const { d, en } = deps([vara("a")], [variant("v1", "a")], { en: async (vag) => { en2.push(vag); if (vag === "borta") return null; if (vag === "sen") return vara("sen", { variantsInfo: { variants: [{ id: "v9" }] } }); throw new Error("nätet"); } });
    const en2: string[] = [];
    const ut = await hamtaVaror(["a", "borta", "sen", "fel"], d);
    expect(ut.get("borta")).toBeNull();
    expect(ut.get("sen")!.id).toBe("sen");
    expect(ut.has("fel"), "ett läsfel är inte samma sak som borta").toBe(false);
    expect(en2).toEqual(["borta", "sen", "fel"]);
    expect(en).toEqual([]);
  });

  it("en vara utan varianter i svaret läses för sig, för varje vara har minst en", async () => {
    const { d } = deps([vara("a")], [], { en: async () => vara("a", { variantsInfo: { variants: [{ id: "v1" }] } }) });
    expect((await hamtaVaror(["a"], d)).get("a")!.variantsInfo!.variants).toEqual([{ id: "v1" }]);
  });
});
