import { describe, expect, it } from "vitest";
import { adressLage, delaUppTasks, svenskTid, vantetid } from "./oversikt";
import type { FulfillmentTask } from "../orders/types";

// Påhittade ordrar och adresser. Inga riktiga kunder.
function task(id: string, over: Partial<FulfillmentTask> = {}): FulfillmentTask {
  return {
    taskId: id,
    orderId: `o-${id}`,
    orderNumber: `9${id.padStart(4, "0")}`,
    lineItemId: id,
    productName: "Provvara",
    variantChoices: {},
    quantity: 1,
    status: "pending",
    createdAt: "2026-12-01T10:00:00Z",
    ...over,
  };
}

describe("delaUppTasks", () => {
  it("lägger varje task i rätt lista, som sidan gjorde inline", () => {
    const o = delaUppTasks([
      task("1"),
      task("2", { status: "pending_payment" }),
      task("3", { status: "ordered", aliexpressOrderId: "8000000000000001" }),
      task("4", { status: "ordered" }),
      task("5", { status: "shipped" }),
      task("6", { status: "cancelled" }),
    ]);
    expect(o.attBestalla.map((t) => t.taskId)).toEqual(["1"]);
    expect(o.vantarBetalning.map((t) => t.taskId)).toEqual(["2"]);
    expect(o.vantarSparning.map((t) => t.taskId)).toEqual(["3"]);
    expect(o.saknarAeNummer.map((t) => t.taskId)).toEqual(["4"]);
    expect(o.granskning).toEqual([]);
    expect(o.antal).toEqual({ pending: 1, pending_payment: 1, ordered: 2, shipped: 1, cancelled: 1 });
    expect(o.totalt).toBe(6);
  });

  it("lyfter ut flaggade tasks ur de andra listorna och räknar dem en gång", () => {
    const o = delaUppTasks([
      task("1", { refundFlagged: true }),
      task("2", { status: "ordered", aliexpressOrderId: "8000000000000002", cancelMidOrder: true }),
      task("3", { status: "ordered", orderUncertain: true }),
      task("4"),
    ]);
    expect(o.granskning.map((t) => t.taskId)).toEqual(["1", "2", "3"]);
    expect(o.attBestalla.map((t) => t.taskId)).toEqual(["4"]);
    expect(o.vantarSparning).toEqual([]);
    expect(o.saknarAeNummer).toEqual([]);
    expect(o.antal.pending).toBe(1);
    expect(o.antal.ordered).toBe(0);
  });

  it("en flagga på en skickad eller avbruten task kräver ingen granskning", () => {
    const o = delaUppTasks([
      task("1", { status: "shipped", refundFlagged: true }),
      task("2", { status: "cancelled", orderUncertain: true }),
    ]);
    expect(o.granskning).toEqual([]);
    expect(o.antal.shipped).toBe(1);
    expect(o.antal.cancelled).toBe(1);
  });

  it("en lagd task med skickad-markerad SKU väntar inte på spårning", () => {
    const o = delaUppTasks([task("1", { status: "ordered", aliexpressOrderId: "8000000000000003", sku: "shipped-1" })]);
    expect(o.vantarSparning).toEqual([]);
    expect(o.saknarAeNummer).toEqual([]);
  });

  it("äldst först i varje lista", () => {
    const o = delaUppTasks([
      task("1", { createdAt: "2026-12-03T10:00:00Z" }),
      task("2", { createdAt: "2026-12-01T10:00:00Z" }),
      task("3", { createdAt: "2026-12-02T10:00:00Z" }),
    ]);
    expect(o.attBestalla.map((t) => t.taskId)).toEqual(["2", "3", "1"]);
  });

  it("en okänd status räknas i totalen men i ingen lista", () => {
    const o = delaUppTasks([task("1", { status: "okand" as never })]);
    expect(o.totalt).toBe(1);
    expect(Object.values(o.antal).reduce((s, n) => s + n, 0)).toBe(0);
    expect(o.attBestalla).toEqual([]);
  });
});

describe("vantetid", () => {
  const nu = new Date("2026-12-15T12:00:00Z");

  it("minuter, timmar och dygn", () => {
    expect(vantetid("2026-12-15T11:35:00Z", nu)).toEqual({ text: "väntat 25 min", gammal: false });
    expect(vantetid("2026-12-15T02:00:00Z", nu)).toEqual({ text: "väntat 10 tim", gammal: false });
    expect(vantetid("2026-12-14T11:00:00Z", nu)).toEqual({ text: "väntat 1 dygn", gammal: false });
  });

  it("från två dygn är ordern gammal", () => {
    expect(vantetid("2026-12-13T12:00:00Z", nu)).toEqual({ text: "väntat 2 dygn", gammal: true });
  });

  it("en tid i framtiden blir noll minuter, och en trasig tid ingenting", () => {
    expect(vantetid("2026-12-15T13:00:00Z", nu).text).toBe("väntat 0 min");
    expect(vantetid("inte en tid", nu)).toEqual({ text: "", gammal: false });
    expect(vantetid(undefined, nu)).toEqual({ text: "", gammal: false });
  });
});

describe("svenskTid", () => {
  it("visar svensk tid, inte serverns UTC", () => {
    // 21:04 UTC är 22:04 i Sverige i december.
    expect(svenskTid("2026-12-15T21:04:00Z")).toMatch(/15 dec\.? 22:04/);
  });

  it("en trasig tid visas som den är", () => {
    expect(svenskTid("okänd")).toBe("okänd");
  });
});

describe("adressLage", () => {
  const svensk = { fullName: "Testa Testsson", addressLine1: "Provgatan 1", postalCode: "111 22", city: "Stockholm", country: "SE" };

  it("härleder länet ur ett svenskt postnummer, som orderläggningen", () => {
    const a = adressLage(svensk);
    expect(a.komplett).toBe(true);
    expect(a.lan).toBeTruthy();
    expect(a.lanHarlett).toBe(true);
    expect(a.delar).toEqual(["Testa Testsson", "Provgatan 1", "111 22 Stockholm", a.lan, "SE"]);
  });

  it("adressens eget län går före postnumret och räknas inte som härlett", () => {
    const a = adressLage({ ...svensk, province: "Provlän" });
    expect(a.lan).toBe("Provlän");
    expect(a.lanHarlett).toBe(false);
  });

  it("ett utländskt postnummer ger inget län, och adressen är inte komplett", () => {
    const a = adressLage({ ...svensk, country: "DE", postalCode: "10115", city: "Berlin" });
    expect(a.lan).toBeUndefined();
    expect(a.komplett).toBe(false);
  });

  it("saknas gatan är adressen inte komplett", () => {
    expect(adressLage({ ...svensk, addressLine1: "" }).komplett).toBe(false);
  });

  it("ingen adress alls", () => {
    expect(adressLage(undefined)).toEqual({ komplett: false, lan: undefined, lanHarlett: false, delar: [] });
  });
});
