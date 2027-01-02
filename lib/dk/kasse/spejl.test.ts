import { test } from "node:test";
import assert from "node:assert/strict";
import { speglaAterbetalningar, speglingsbeslut, type Laddning, type OrderTransaktioner } from "../../kassa/flode.ts";
import { DANSK_KASSE, forsigtigt, tilbagebetalingslarm } from "./spejl.ts";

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

test("☠️ banken stoppar en återbetalning i efterhand: ett larm, aldrig ett nytt försök och inget nytt mejl", async () => {
  // Stripe lägger då tillbaka beloppet, och samma nyckel ger det gamla svaret: "succeeded".
  const l = laddning();
  let status = "succeeded";
  const forsok: number[] = [];
  const gjort: [number, string][] = [];
  const deps = {
    orderTransaktioner: async () => wix("150.00"),
    hamtaLaddning: async () => ({ ...l }),
    aterbetalaDel: forsigtigt({
      tidligere: async () => forsok.map(() => ({ id: "re_1", status })),
      betalTilbage: async (_id: string, ore: number) => {
        forsok.push(ore);
        l.aterbetaltOre += ore;
        return { id: "re_1", status: "succeeded" };
      },
      gjort: (ore, noegle) => void gjort.push([ore, noegle]),
    }),
    vila: async () => undefined,
  };
  const foerste = await speglaAterbetalningar(deps, "w1", DANSK_KASSE);
  assert.deepEqual([foerste.aterbetalda, foerste.larm], [1, []]);

  status = "failed";
  l.aterbetaltOre = 0;
  for (let i = 0; i < 2; i++) {
    const u = await speglaAterbetalningar(deps, "w1", DANSK_KASSE);
    assert.equal(u.aterbetalda, 0);
    assert.deepEqual(u.larm.map((x) => [x.skal, x.kod, x.wixOre, x.stripeOre]), [["fel", "failed", 15000, 0]]);
  }
  assert.deepEqual(forsok, [15000]);
  assert.deepEqual(gjort.map(([ore]) => ore), [15000]);
});

test("☠️ en återbetalning som stoppas efter tre veckor hörs, en gång per återbetalning, och bara den danska kassans", () => {
  const nu = 1_800_000_000;
  const rad = (over: object) => ({ id: "re_1", status: "failed", ore: 34900, skapadSek: nu - 21 * 86_400, metadata: { kalla: "fp-kassa-stripe-dk", ordre: "DKABC234" }, ...over });
  const larm = tilbagebetalingslarm(
    [
      rad({}),
      rad({ id: "re_2", status: "succeeded" }),
      rad({ id: "re_3", metadata: { kalla: "fp-kassa-stripe" } }),
      rad({ id: "re_4", metadata: null }),
      rad({ id: "re_5", status: "pending", skapadSek: nu - 2 * 86_400 }),
      rad({ id: "re_6", status: "pending", skapadSek: nu - 4 * 86_400 }),
      rad({ id: "re_7", status: "canceled" }),
    ],
    nu,
  );
  assert.deepEqual(larm.map((l) => l.noegle), ["stoppad-re_1", "vantar-re_6"]);
  assert.match(larm[0].tekst, /DKABC234: kundens bank tog inte emot 349,00 danska kronor/);
  assert.match(larm[0].tekst, /Betala kunden på ett annat sätt/);
  assert.match(larm[1].tekst, /saldot/);
});
