// Betalsättens namn för kunden. Ren modul.
//
// ☠️ MobilePay heter Vipps i Danmark från den 12 januari 2027 (Vipps MobilePay,
// pressmeddelande 6 oktober 2026). Namnet står bara här, och det byts av sig självt.
// Hos Stripe heter betalsättet fortfarande `mobilepay`.

const NAVNESKIFT = Date.parse("2027-01-12T00:00:00+01:00");

export const mobilnavn = (nu: Date = new Date()): string => (nu.getTime() >= NAVNESKIFT ? "Vipps" : "MobilePay");

/** Första gången på en sida: kunder känner igen det gamla namnet en tid till. */
export const mobilnavnLangt = (nu: Date = new Date()): string => (nu.getTime() >= NAVNESKIFT ? "Vipps (tidligere MobilePay)" : "MobilePay");

/** Stripes typ och plånbok → namnet i mejl och på ordern. */
export function betalsaetNavn(typ: string | null | undefined, planbok?: string | null, nu?: Date): string | null {
  if (typ === "card" && planbok === "apple_pay") return "Apple Pay";
  if (typ === "card" && planbok === "google_pay") return "Google Pay";
  if (typ === "card") return "Kort";
  if (typ === "mobilepay") return mobilnavn(nu);
  if (typ === "klarna") return "Klarna";
  return null;
}

/** Så länge håller en reservation när Stripe inte säger något annat. */
export const RESERVATION_DAGE: Record<string, number> = { card: 7, mobilepay: 7, klarna: 28 };
