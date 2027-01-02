import { test } from "node:test";
import assert from "node:assert/strict";
import type { Ordre } from "./flow.ts";
import { laesWixOrdre, momsAf, wixOrdreKrop } from "./wix-ordre.ts";

const o: Ordre = {
  _id: "DKABC234", noegle: "n", status: "reserveret", betaling: "pi_1", oprettet: "2027-03-20T10:00:00.000Z", leveranstid: "3–6 hverdage", returdage: 30, metode: "MobilePay",
  linjer: [
    { v: "11111111-1111-4111-8111-111111111111", t: "22222222-2222-4222-8222-222222222222", navn: "Bord", adresse: "bord", val: ["Sort"], billede: "f.jpg", prisOre: 19900, antal: 2 },
    { v: "33333333-3333-4333-8333-333333333333", t: "44444444-4444-4444-8444-444444444444", navn: "Stol", adresse: "stol", val: [], prisOre: 10001, antal: 1 },
  ],
  sumOre: 49801,
  kunde: { fornavn: "Prov", efternavn: "Kunde", adresse: "Testvej 1, 2. tv.", adresse2: "c/o Hansen", postnr: "8000", by: "Aarhus C", mejl: "prov@eksempel.dk", telefon: "+4520304050" },
};

test("momsen är en femtedel av priset, avrundad till ören", () => {
  assert.deepEqual([12500, 19900, 10001, 1].map(momsAf), [2500, 3980, 2000, 0]);
});

test("☠️ ordern läggs i danska kronor, obetald, utan mejl från Wix till kunden", () => {
  const { order, settings } = wixOrdreKrop(o);
  assert.equal(order.currency, "DKK");
  assert.equal(order.status, "APPROVED");
  assert.equal(order.paymentStatus, "NOT_PAID");
  assert.equal(settings.notifications.sendNotificationToBuyer, false);
  assert.equal(order.buyerLanguage, "da");
  assert.deepEqual(order.channelInfo, { type: "OTHER_PLATFORM", externalOrderId: "DKABC234" });
});

test("raderna och summan går ihop på öret", () => {
  const { order } = wixOrdreKrop(o);
  assert.deepEqual(order.priceSummary, { subtotal: { amount: "498.01" }, shipping: { amount: "0.00" }, tax: { amount: "99.60" }, discount: { amount: "0.00" }, totalAdditionalFees: { amount: "0.00" }, total: { amount: "498.01" } });
  const [bord] = order.lineItems;
  assert.deepEqual(bord.catalogReference, { catalogItemId: o.linjer[0].v, appId: "215238eb-22a5-4c36-9e7b-e7c08025e04e", options: { variantId: o.linjer[0].t } });
  assert.equal(bord.price.amount, "199.00");
  assert.equal(bord.totalPriceAfterTax.amount, "398.00");
  assert.equal(bord.totalPriceBeforeTax.amount, "318.40");
  assert.deepEqual(bord.taxInfo, { taxAmount: { amount: "79.60" }, taxableAmount: { amount: "318.40" }, taxRate: "0.25", taxIncludedInPrice: true });
});

test("adressen: Danmark, och c/o på egen rad", () => {
  const { order } = wixOrdreKrop(o);
  const a = order.shippingInfo.logistics.shippingDestination;
  assert.deepEqual(a.address, { country: "DK", city: "Aarhus C", postalCode: "8000", addressLine: "Testvej 1, 2. tv.", addressLine2: "c/o Hansen" });
  assert.deepEqual(a.contactDetails, { firstName: "Prov", lastName: "Kunde", phone: "+4520304050" });
  assert.deepEqual(order.billingInfo, a);
  assert.deepEqual(order.recipientInfo, a);
});

test("Wix order läses: rader, summa och paket", () => {
  const w = laesWixOrdre(
    { id: "w1", number: "10500", status: "APPROVED", currency: "DKK", priceSummary: { total: { amount: "498.01" } }, lineItems: [{ id: "l1", quantity: 2 }, { id: "l2", quantity: 1 }] },
    [{ id: "f1", trackingInfo: { trackingNumber: " ABC 1 ", trackingLink: "https://x.dk", shippingProvider: "GLS" }, lineItems: [{ id: "l1", quantity: 2 }] }, { id: "f2", lineItems: [{ id: "l2", quantity: 1 }] }],
  );
  assert.deepEqual(w, {
    id: "w1", nummer: "10500", status: "APPROVED", totalOre: 49801, linjer: [{ id: "l1", antal: 2 }, { id: "l2", antal: 1 }],
    forsendelser: [
      { id: "f1", nummer: "ABC 1", link: "https://x.dk", transportoer: "GLS", linjer: [{ id: "l1", antal: 2 }] },
      { id: "f2", nummer: null, link: null, transportoer: null, linjer: [{ id: "l2", antal: 1 }] },
    ],
  });
  assert.equal(laesWixOrdre({ id: "w1", currency: "SEK" }, []), null, "☠️ en svensk order rörs aldrig");
});
