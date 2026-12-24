// hreflang: samma sida i den svenska och den danska butiken, så att Google visar rätt
// butik i rätt land. Ren modul, och båda butikerna läser den.
//
// ☠️ BARA NÄR DEN DANSKA BUTIKEN ÄR ÖPPEN, och alltid åt båda hållen. En länk som bara
// finns på ena sidan räknar Google inte, och en länk till en stängd sida är ett fel.

import { LANDER } from "../land.ts";
import type { Lage } from "./lage.ts";

type Rad = Record<string, unknown>;

/** Svensk väg → dansk väg, eller null när inga länkar ska finnas. */
export function danskaSidor(lage: Lage, varor: Rad[], priser: Rad[]): Record<string, string> | null {
  if (lage !== "oppen") return null;
  const medPris = new Set(priser.filter((p) => typeof p.pris === "number" && p.pris > 0).map((p) => p._id));
  const par = varor
    .filter((v) => v.aktiv === true && v.svenskAdress && v.adress && medPris.has(v._id))
    .map((v) => [`/produkt/${v.svenskAdress}`, `/produkt/${v.adress}`]);
  return { "/": "/", ...Object.fromEntries(par) };
}

export const sprak = (svensk: string, dansk: string): Record<string, string> => ({
  [LANDER.SE.locale]: `${LANDER.SE.adress}${svensk}`,
  [LANDER.DK.locale]: `${LANDER.DK.adress}${dansk}`,
});
