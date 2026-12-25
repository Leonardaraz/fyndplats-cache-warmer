// hreflang: samma sida i den svenska och den danska butiken, så att Google visar rätt
// butik i rätt land. Ren modul, och båda butikerna läser den.
//
// ☠️ BARA NÄR DEN DANSKA BUTIKEN ÄR ÖPPEN, och alltid åt båda hållen. En länk som bara
// finns på ena sidan räknar Google inte, och en länk till en stängd sida är ett fel.

import { LANDER } from "../land.ts";
import type { Lage } from "./lage.ts";

type Rad = Record<string, unknown>;

export const sprak = (svensk: string, dansk: string): Record<string, string> => ({
  [LANDER.SE.locale]: `${LANDER.SE.adress}${svensk}`,
  [LANDER.DK.locale]: `${LANDER.DK.adress}${dansk}`,
});

/** Länkarna för en svensk sida, eller undefined när den inte har en dansk sida som pekar tillbaka. */
export function sprakPar(lage: Lage, vag: string, vara?: Rad, pris?: Rad): Record<string, string> | undefined {
  if (lage !== "oppen") return undefined;
  if (vag === "/") return sprak("/", "/");
  const finns = vara?.aktiv === true && vara.adress && vag === `/produkt/${vara.svenskAdress}` && typeof pris?.pris === "number" && pris.pris > 0;
  return finns ? sprak(vag, `/produkt/${vara.adress}`) : undefined;
}
