// lib/orders/order-land.ts
//
// Vilket land en Wix-order hör till.
//
// Alla ordrar ligger i samma Wix-sajt och samma nummerserie, oavsett vilket land
// kunden handlade i. Valutan skiljer dem åt: butiken säljer i landets egen valuta,
// och Wix bär alltid `currency` på en order (Orders-API:t, "Default: The site's
// currency").
//
// ☠️ DEN SOM INTE SÄGER NÅGOT FÅR BARA DE SVENSKA. `fetchOrders` (lib/wix/orders.ts)
// lämnar bort andra länders ordrar om anroparen inte ber om dem. Fakturan, kvittot,
// lönsamheten och fyndauktionen räknar i kronor och skriver på svenska, och en
// order i en annan valuta hade gett fel summa eller ett svenskt mejl till en dansk
// kund. Bara tre ber om alla: vakten, återhämtningen (varan ska beställas oavsett
// land) och bildskyddet. order-land.test.ts håller listan.
//
// Butiken har samma regel i sin lib/order-land.ts (grenen headless-site).

export type OrderLand = "SE" | "DK";

const LAND_FOR_VALUTA: Record<string, OrderLand> = { SEK: "SE", DKK: "DK" };

type MedValuta = { currency?: string | null } | null | undefined;

/**
 * Orderns land, eller null för en valuta vi inte säljer i. En order utan valuta
 * räknas som svensk: äldre meddelanden och nedkortade svar bär inte fältet, och en
 * svensk order får aldrig tappas.
 */
export function orderLand(order: MedValuta): OrderLand | null {
  const valuta = (order?.currency ?? "").trim().toUpperCase();
  if (!valuta) return "SE";
  return LAND_FOR_VALUTA[valuta] ?? null;
}

export const arSvenskOrder = (order: MedValuta): boolean => orderLand(order) === "SE";
