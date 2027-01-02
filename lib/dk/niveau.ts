// Medlemsniveauet: samme regel som i Sverige (lib/medlem/niva.ts) med grænser i danske
// kroner. Det tæller, hvad kunden har betalt for varer de sidste 365 dage, og penge, der er
// givet tilbage, trækkes fra. Alle, der logger ind, er medlem.

import { nivalage, stockholmsDag, type Nivalage, type Regler } from "../medlem/niva.ts";
import type { Ordre } from "./kasse/flow.ts";

export const REGLER_DK: Regler = {
  version: 1,
  nivaer: [
    { namn: "Bronze", franOre: 0, rabattProcent: 0 },
    { namn: "Sølv", franOre: 150_000, rabattProcent: 1 },
    { namn: "Guld", franOre: 300_000, rabattProcent: 2 },
    { namn: "Platin", franOre: 500_000, rabattProcent: 3 },
    { namn: "Diamant", franOre: 1_500_000, rabattProcent: 4 },
    { namn: "VIP", franOre: 3_500_000, rabattProcent: 5 },
  ],
};

export function medlemsniveau(ordrer: readonly Ordre[], nuMs: number): Nivalage {
  // Danmark og Sverige har samme klokkeslæt, så dagene er de samme.
  return nivalage(
    ordrer.map((o) => ({
      orderId: o._id,
      betald: o.trukket,
      raknas: o.status === "trukket",
      varorOre: o.trukketOre ?? 0,
      aterbetalningar: (o.tilbagebetalt ?? []).map((t) => ({ tid: t.tid, varorOre: t.ore })),
    })),
    stockholmsDag(nuMs),
    REGLER_DK,
  );
}
