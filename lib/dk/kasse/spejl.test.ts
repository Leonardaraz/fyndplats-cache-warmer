import { test } from "node:test";
import assert from "node:assert/strict";
import { speglaAterbetalningar, speglingsbeslut, type Laddning, type OrderTransaktioner } from "../../kassa/flode.ts";
import { DANSK_KASSE } from "./spejl.ts";

const laddning = (over: Partial<Laddning> = {}): Laddning => ({ id: "ch_1", dragetOre: 39800, aterbetaltOre: 0, valuta: "dkk", tvist: false, metadata: { kalla: "fp-kassa-stripe-dk", ordre: "DKABC234" }, senastAterbetaldSek: null, ...over });
const wix = (ater: string | null): OrderTransaktioner => ({
  payments: [{ id: "b1", amount: { amount: "398.00" }, status: "APPROVED", regularPaymentDetails: { providerTransactionId: "ch_1", offlinePayment: true } }],
  refunds: ater ? [{ id: "r1", transactions: [{ paymentId: "b1", amount: { amount: ater }, refundStatus: "SUCCEEDED" }] }] : [],
});

test("☠️ en del av ordern återbetalas i Wix: samma belopp går tillbaka i Stripe, en gång", async () => {
  const l = laddning();
  const gjort: [number, string][] = [];
  const deps = {
    orderTransaktioner: async () => wix("150.00"),
    hamtaLaddning: async () => ({ ...l }),
    aterbetalaDel: async (_id: string, ore: number, nyckel: string) => {
      if (!gjort.some(([, n]) => n === nyckel)) {
        gjort.push([ore, nyckel]);
        l.aterbetaltOre += ore;
      }
      return { id: "re_1", status: "succeeded" };
    },
    vila: async () => undefined,
  };
  await Promise.all([speglaAterbetalningar(deps, "w1", DANSK_KASSE), speglaAterbetalningar(deps, "w1", DANSK_KASSE)]);
  await speglaAterbetalningar(deps, "w1", DANSK_KASSE);
  assert.deepEqual(gjort.map(([ore]) => ore), [15000]);
});

test("☠️ butikerna rör aldrig varandras betalningar, åt båda hållen", () => {
  const b = { betalningId: "b1", transaktion: "ch_1", beloppOre: 39800, aterbetaltOre: 15000, pagar: false, okant: false };
  assert.deepEqual(speglingsbeslut("w1", b, laddning()), { gor: "inget", skal: "annan_butik" });
  assert.deepEqual(speglingsbeslut("w1", b, laddning({ metadata: { kalla: "fp-kassa-stripe" }, valuta: "sek" }), DANSK_KASSE), { gor: "inget", skal: "annan_butik" });
  assert.equal(speglingsbeslut("w1", b, laddning(), DANSK_KASSE).gor, "aterbetala");
  assert.deepEqual(speglingsbeslut("w1", b, laddning({ valuta: "sek" }), DANSK_KASSE), { gor: "larm", skal: "olika_belopp" });
});
