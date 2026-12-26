// Stripes betalfält i den danska kassan. Ren modul: bara inställningar.
//
// Ordningen: kort först (förvalt), sedan MobilePay/Vipps och plånböckerna. Klarna står
// sist och är aldrig förvalt.

import type { StripeElementsOptionsMode, StripePaymentElementOptions } from "@stripe/stripe-js";
import { TYPSNITT_FIL, UTSEENDE } from "../../kassa/stripe-klient.ts";
import type { Kunde } from "./felter.ts";

/**
 * Den danska uppsättningen betalsätt i Stripe ("pmc_…"), miljövariabeln STRIPE_PMC.
 *
 * ☠️ Två butiker kan dela Stripe-konto. Utan den gäller kontots standard i båda kassorna,
 * och då syns MobilePay i den svenska när det slås på för den danska.
 */
export const betalkonfig = (v: string | null | undefined): string | null => v?.trim().match(/^pmc_[A-Za-z0-9]+$/)?.[0] ?? null;

export const elementer = (sumOre: number, bas?: string, konfig?: string | null): StripeElementsOptionsMode => ({
  mode: "payment",
  amount: sumOre,
  currency: "dkk",
  captureMethod: "manual",
  locale: "da",
  appearance: UTSEENDE,
  ...(konfig ? { paymentMethodConfiguration: konfig } : {}),
  ...(bas ? { fonts: [{ family: "Geist", src: `url(${bas}${TYPSNITT_FIL})`, weight: "100 900", display: "swap" }] } : {}),
});

export const BETALINGSFELT: StripePaymentElementOptions = {
  layout: { type: "accordion", defaultCollapsed: false, radios: true, spacedAccordionItems: true, visibleAccordionItemsCount: 0 },
  paymentMethodOrder: ["card", "mobilepay", "apple_pay", "google_pay", "klarna"],
  // Kunden har redan skrivit sina uppgifter. Då kräver Stripe alla fält i bekräftelsen.
  fields: { billingDetails: "never" },
  wallets: { applePay: "auto", googlePay: "auto", link: "never" },
  business: { name: "Fyndplats" },
};

export const fakturering = (k: Kunde) => ({
  name: `${k.fornavn} ${k.efternavn}`,
  email: k.mejl,
  phone: k.telefon,
  address: { line1: k.adresse, line2: k.adresse2, city: k.by, state: "", postal_code: k.postnr, country: "DK" },
});
