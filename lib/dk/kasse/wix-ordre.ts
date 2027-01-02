// En dansk order som Wix vill ha den, och tillbaka. Ren modul.
//
// ☠️ Ordern läggs OBETALD: pengarna är bara reserverade. Den räknas ändå som en order
// att leverera (motorns lib/orders/guard.ts), och betalningen bokförs när den dras.
//
// ☠️ Wix får aldrig mejla kunden (sendNotificationToBuyer: false). Butikens egna
// danska mejl gäller.

import { oreAv } from "../../kassa/flode.ts";
import type { Ordre, WixOrdre } from "./flow.ts";

const WIX_STORES = "215238eb-22a5-4c36-9e7b-e7c08025e04e";
const beloeb = (ore: number) => ({ amount: `${Math.floor(ore / 100)}.${String(ore % 100).padStart(2, "0")}` });

/** Momsen i ett pris med 25 % moms: en femtedel. */
export const momsAf = (ore: number): number => Math.round(ore / 5);

export function wixOrdreKrop(o: Ordre) {
  const k = o.kunde;
  const adresse = {
    address: { country: "DK", city: k.by, postalCode: k.postnr, addressLine: k.adresse, ...(k.adresse2 ? { addressLine2: k.adresse2 } : {}) },
    contactDetails: { firstName: k.fornavn, lastName: k.efternavn, phone: k.telefon },
  };
  const nul = beloeb(0);
  const lineItems = o.linjer.map((l) => {
    const total = l.prisOre * l.antal;
    const moms = momsAf(total);
    return {
      productName: { original: l.navn.slice(0, 200) },
      catalogReference: { catalogItemId: l.v, appId: WIX_STORES, options: { variantId: l.t } },
      quantity: l.antal,
      itemType: { preset: "PHYSICAL" },
      paymentOption: "FULL_PAYMENT_OFFLINE",
      price: beloeb(l.prisOre),
      priceBeforeDiscounts: beloeb(l.prisOre),
      totalDiscount: nul,
      totalPriceBeforeTax: beloeb(total - moms),
      totalPriceAfterTax: beloeb(total),
      taxInfo: { taxAmount: beloeb(moms), taxableAmount: beloeb(total - moms), taxRate: "0.25", taxIncludedInPrice: true },
      descriptionLines: l.val.map((v) => ({ name: { original: "Valg" }, plainText: { original: v.slice(0, 200) } })),
      ...(l.billede ? { image: { id: l.billede } } : {}),
    };
  });
  const moms = o.linjer.reduce((s, l) => s + momsAf(l.prisOre * l.antal), 0);
  return {
    order: {
      buyerInfo: { email: k.mejl },
      buyerLanguage: "da",
      currency: "DKK",
      weightUnit: "KG",
      taxIncludedInPrices: true,
      status: "APPROVED",
      paymentStatus: "NOT_PAID",
      channelInfo: { type: "OTHER_PLATFORM", externalOrderId: o._id },
      customFields: [
        { title: "Dansk ordrenummer", value: { stringValue: o._id } },
        { title: "Betaling", value: { stringValue: `${o.metode ?? "Stripe"}, reserveret` } },
      ],
      priceSummary: { subtotal: beloeb(o.sumOre), shipping: nul, tax: beloeb(moms), discount: nul, totalAdditionalFees: nul, total: beloeb(o.sumOre) },
      billingInfo: adresse,
      recipientInfo: adresse,
      shippingInfo: {
        title: "Gratis levering",
        logistics: { deliveryTime: o.leveranstid, shippingDestination: adresse },
        cost: { price: nul, totalPriceBeforeTax: nul, totalPriceAfterTax: nul, discount: nul, taxInfo: { taxAmount: nul, taxableAmount: nul, taxRate: "0.25", taxIncludedInPrice: true } },
      },
      lineItems,
    },
    settings: { notifications: { sendNotificationToBuyer: false, sendNotificationsToBusiness: true } },
  };
}

interface RaaOrdre {
  id?: string;
  number?: string | number;
  status?: string;
  currency?: string;
  priceSummary?: { total?: { amount?: string } };
  lineItems?: { id?: string; quantity?: number }[];
}
export interface RaaForsendelse {
  id?: string;
  trackingInfo?: { trackingNumber?: string; trackingLink?: string; shippingProvider?: string };
  lineItems?: { id?: string; quantity?: number }[];
}
const linjer = (l: { id?: string; quantity?: number }[] | undefined) => (l ?? []).flatMap((x) => (x.id ? [{ id: x.id, antal: x.quantity ?? 0 }] : []));
const tekst = (v: string | undefined) => v?.trim() || null;

/** Null när ordern inte är dansk eller inte går att läsa. */
export function laesWixOrdre(o: RaaOrdre | null | undefined, forsendelser: RaaForsendelse[]): WixOrdre | null {
  const totalOre = oreAv(o?.priceSummary?.total);
  if (!o?.id || o.currency !== "DKK" || totalOre === null) return null;
  return {
    id: o.id,
    nummer: String(o.number ?? ""),
    status: o.status ?? "",
    totalOre,
    linjer: linjer(o.lineItems),
    forsendelser: forsendelser.map((f) => ({
      id: f.id ?? "",
      nummer: tekst(f.trackingInfo?.trackingNumber),
      link: tekst(f.trackingInfo?.trackingLink),
      transportoer: tekst(f.trackingInfo?.shippingProvider),
      linjer: linjer(f.lineItems),
    })),
  };
}
