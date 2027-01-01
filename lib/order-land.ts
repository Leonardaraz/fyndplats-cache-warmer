// lib/order-land.ts
//
// Vilket land en Wix-order hör till.
//
// Alla ordrar ligger i samma Wix-sajt och samma nummerserie, oavsett i vilken
// butik kunden handlade. Valutan skiljer dem åt: varje butik säljer i landets egen
// valuta, och Wix bär alltid `currency` på en order.
//
// ☠️ VARJE STÄLLE SOM LÄSER ORDRAR TAR STÄLLNING. Utan det får en kund i ett annat
// land svenska mejl, och andra kronor räknas som svenska i rapporten. order-land.test.ts
// har listan över alla som läser Wix ordrar och fäller en ny som inte står där.
//
// Motorn har samma regel i sin lib/orders/order-land.ts (grenen main).

import { LAND, LANDER, type Landskod } from "./land.ts";

type MedValuta = { currency?: unknown } | null | undefined;

/**
 * Orderns land, eller null för en valuta ingen butik säljer i. En order utan valuta
 * räknas som svensk: nedkortade svar bär inte fältet, och en svensk order får
 * aldrig tappas.
 */
export function orderLand(order: MedValuta): Landskod | null {
  const valuta = typeof order?.currency === "string" ? order.currency.trim().toUpperCase() : "";
  if (!valuta) return "SE";
  return Object.values(LANDER).find((l) => l.valuta === valuta)?.kod ?? null;
}

/** Lades ordern i den här butiken? */
export const arVarOrder = (order: MedValuta): boolean => orderLand(order) === LAND.kod;

/**
 * Hör det säkert till en annan butik? För larm: en okänd valuta ska höras, så den
 * räknas inte som någon annans.
 */
export function arAnnatLands(order: MedValuta): boolean {
  const land = orderLand(order);
  return land !== null && land !== LAND.kod;
}
