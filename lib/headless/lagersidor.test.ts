import { describe, expect, it } from "vitest";
import { fornyaLagersidor, sidfelText, sidradText, type LagersidorDeps } from "./lagersidor";
import type { AndradProdukt, ButikensSvar } from "./produktsidor";

function deps(over: Partial<LagersidorDeps> = {}) {
  const anrop: { produkter: AndradProdukt[]; orsak: string }[] = [];
  const vantat: number[] = [];
  const d: LagersidorDeps = {
    produkter: async (ids) => new Map(ids.map((id) => [id, { id, slug: `s-${id}`, visible: true }])),
    uppdatera: async (produkter, orsak) => {
      anrop.push({ produkter: [...produkter], orsak });
      return { utfall: "uppdaterad", status: 200, produkter: produkter.length };
    },
    vanta: async (ms) => {
      vantat.push(ms);
    },
    ...over,
  };
  return { d, anrop, vantat };
}

describe("fornyaLagersidor — butiken får veta vilka sidor som visar fel antal", () => {
  it("synliga varor skickas i ett anrop, med adressen så att butiken slipper slå upp den", async () => {
    const { d, anrop } = deps();
    expect(await fornyaLagersidor(["a", "b", "a"], d)).toEqual({ sidor: 2, fel: null });
    expect(anrop).toEqual([{ produkter: [{ id: "a", slug: "s-a" }, { id: "b", slug: "s-b" }], orsak: "lager" }]);
  });

  it("☠️ en dold vara skickas inte: sidan svarar 404 och kostar ett besök i onödan", async () => {
    // VEVOR-importens utkast går från noll till lager i hundratal på en gång.
    const { d, anrop } = deps({
      produkter: async () => new Map([["a", { id: "a", slug: "s-a", visible: false }], ["b", { id: "b", slug: "s-b", visible: true }]]),
    });
    expect(await fornyaLagersidor(["a", "b", "raderad"], d)).toEqual({ sidor: 1, fel: null });
    expect(anrop.map((x) => x.produkter)).toEqual([[{ id: "b", slug: "s-b" }]]);
  });

  it("saknas synligheten i svaret räknas varan som synlig, som i resten av huset", async () => {
    const { d, anrop } = deps({ produkter: async () => new Map([["a", { slug: undefined }]]) });
    expect(await fornyaLagersidor(["a"], d)).toEqual({ sidor: 1, fel: null });
    expect(anrop[0].produkter).toEqual([{ id: "a" }]);
  });

  it("bara dolda, eller ingenting: inget anrop", async () => {
    const dold = deps({ produkter: async () => new Map([["a", { id: "a", visible: false }]]) });
    expect(await fornyaLagersidor(["a"], dold.d)).toEqual({ sidor: 0, fel: null });
    expect(dold.anrop).toEqual([]);
    const tom = deps({ produkter: async () => { throw new Error("ska inte läsas"); } });
    expect(await fornyaLagersidor([], tom.d)).toEqual({ sidor: 0, fel: null });
  });

  it("☠️ går synligheten inte att läsa skickas alla: en tömning för mycket är bättre än ett fel antal", async () => {
    const { d, anrop } = deps({ produkter: async () => { throw new Error("Wix svarade 500"); } });
    expect(await fornyaLagersidor(["a", "b"], d)).toEqual({ sidor: 2, fel: null });
    expect(anrop[0].produkter).toEqual([{ id: "a" }, { id: "b" }]);
  });

  it("över butikens tak delas listan, ingen vara tappas", async () => {
    const { d, anrop } = deps();
    const ids = Array.from({ length: 1201 }, (_, i) => `p${i}`);
    expect(await fornyaLagersidor(ids, d)).toEqual({ sidor: 1201, fel: null });
    expect(anrop.map((x) => x.produkter.length)).toEqual([500, 500, 201]);
  });

  it("ett anrop som faller görs om en gång", async () => {
    const svar: ButikensSvar[] = [{ utfall: "misslyckades", status: 503 }, { utfall: "uppdaterad", status: 200 }];
    const { d, vantat } = deps({ uppdatera: async () => svar.shift() as ButikensSvar });
    expect(await fornyaLagersidor(["a"], d)).toEqual({ sidor: 1, fel: null });
    expect(vantat).toHaveLength(1);
  });

  it("☠️ faller det igen sägs det, med statuskoden, och räknas inte som förnyat", async () => {
    const { d } = deps({ uppdatera: async () => ({ utfall: "misslyckades", status: 503 }) });
    expect(await fornyaLagersidor(["a", "b"], d)).toEqual({ sidor: 0, fel: "butiken svarade 503 för 2 sidor" });
    const stum = deps({ uppdatera: async () => ({ utfall: "misslyckades" }) });
    expect((await fornyaLagersidor(["a"], stum.d)).fel).toBe("butiken svarade inte för 1 sidor");
  });

  it("utan nyckel görs inget omförsök, och det sägs", async () => {
    const { d, vantat } = deps({ uppdatera: async () => ({ utfall: "ingen_nyckel" }) });
    expect(await fornyaLagersidor(["a"], d)).toEqual({ sidor: 0, fel: "ADMIN_SECRET saknas i motorn" });
    expect(vantat).toEqual([]);
  });
});

describe("sidorna i synkens loggrad", () => {
  it("raden säger hur många ändringar som syns och hur många sidor butiken tog emot", () => {
    // De dolda utkasten räknas i det första talet men inte i det andra.
    const s = { synligaAndringar: 40, sidorFornyade: 12, sidorFel: null };
    expect(sidradText(s)).toBe("40 med nytt synligt antal, 12 sidor förnyade, ");
    expect(sidfelText(s)).toBe("");
  });

  it("☠️ ett fel står i klartext sist på raden", () => {
    expect(sidfelText({ synligaAndringar: 2, sidorFornyade: 0, sidorFel: "butiken svarade 503 för 2 sidor" })).toBe(
      " — BUTIKENS SIDOR FÖRNYADES INTE: butiken svarade 503 för 2 sidor",
    );
  });
});
