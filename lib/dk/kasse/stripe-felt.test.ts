import { test } from "node:test";
import assert from "node:assert/strict";
import { BETALINGSFELT, betalkonfig, elementer } from "./stripe-felt.ts";

test("☠️ to butikker kan dele Stripe-konto: den danske kasse viser sin egen opsætning af betalingsmåder", () => {
  assert.equal(elementer(10_000, undefined, "pmc_1Dk").paymentMethodConfiguration, "pmc_1Dk");
  assert.ok(!("paymentMethodConfiguration" in elementer(10_000)), "uden den gælder kontoens standard");
  assert.equal(betalkonfig(" pmc_1AbC "), "pmc_1AbC");
  for (const x of [undefined, "", "pk_test_1", "pmc_", "pmc_a b"]) assert.equal(betalkonfig(x), null);
});

test("kortet står først og Klarna sidst, og beløbet bliver kun reserveret", () => {
  assert.deepEqual(BETALINGSFELT.paymentMethodOrder, ["card", "mobilepay", "apple_pay", "google_pay", "klarna"]);
  const e = elementer(10_000);
  assert.deepEqual([e.currency, e.captureMethod, e.amount], ["dkk", "manual", 10_000]);
});
