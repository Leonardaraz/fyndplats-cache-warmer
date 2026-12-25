// Alla id:n och artiklar här är påhittade.
import { describe, expect, it, vi } from "vitest";
import type { ProductMappingRecord } from "../store";
import { varorUtanText } from "./utan-text";

const m = (id: string, supplier: string, supplierProductId = `${supplier}:X`) => ({ wixProductId: id, supplier, supplierProductId }) as Pick<ProductMappingRecord, "wixProductId" | "supplier" | "supplierProductId">;
const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";
const C = "cccccccc-0000-4000-8000-000000000003";
const D = "dddddddd-0000-4000-8000-000000000004";

const deps = (rader: ReturnType<typeof m>[], synliga: string[]) => {
  const fragade = vi.fn(async (_ids: string[]) => new Set(synliga));
  return { fragade, deps: { mappningar: async () => rader, synliga: fragade } };
};

describe("varorUtanText", () => {
  it("är varorna som syns i Sverige men saknar text, från leverantörerna som säljs i landet", async () => {
    const { deps: d } = deps([m(A, "aosom"), m(B, "vevor"), m(C, "aliexpress", "100500"), m(D, "annan")], [A, B]);
    expect(await varorUtanText({ texter: [], byggda: [], undantag: "" }, d)).toEqual([A, B]);
  });

  it("räknar inte den som har en text, en byggd rad eller står bland undantagen", async () => {
    const { deps: d, fragade } = deps([m(A, "aosom"), m(B, "vevor"), m(C, "vevor"), m(D, "aosom")], [D]);
    expect(await varorUtanText({ texter: ["n_aaaaaaaa", "v_en-adress"], byggda: [B], undantag: "11111111 cccccccc\n22222222" }, d)).toEqual([D]);
    expect(fragade).toHaveBeenCalledWith([D]);
  });

  it("räknar inte ett utkast: butikens egen synlighet gäller, inte registrets märkning", async () => {
    const { deps: d } = deps([m(A, "vevor"), m(B, "vevor")], [B]);
    expect(await varorUtanText({ texter: [], byggda: [], undantag: "" }, d)).toEqual([B]);
  });

  it("frågar inte alls när inget saknas", async () => {
    const { deps: d, fragade } = deps([m(A, "aosom")], []);
    expect(await varorUtanText({ texter: ["n_aaaaaaaa"], byggda: [], undantag: "" }, d)).toEqual([]);
    expect(fragade).not.toHaveBeenCalled();
  });

  it("litar inte på ett svar om varor ingen frågade efter", async () => {
    const { deps: d } = deps([m(A, "aosom")], [B]);
    await expect(varorUtanText({ texter: [], byggda: [], undantag: "" }, d)).rejects.toThrow(/inte frågade/);
  });
});
