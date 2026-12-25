// Den danska kassan i den gemensamma speglingen av återbetalningar (lib/kassa/flode.ts).

import type { AterbetalningDeps } from "../../kassa/flode.ts";

export const DANSK_KASSE = { kalla: "fp-kassa-stripe-dk", valuta: "dkk" };

type BetalTilbage = AterbetalningDeps["aterbetalaDel"];

/**
 * Återbetalningen i Stripe, med en titt på de tidigare först.
 *
 * ☠️ Kundens bank kan stoppa en återbetalning i efterhand. Då lägger Stripe tillbaka
 * beloppet, och speglingen ser en skillnad mot Wix igen. Samma nyckel ger Stripes gamla
 * svar ("succeeded"), och när nyckeln har gått ut görs ett nytt försök. Kunden kan då
 * redan ha fått pengarna på ett annat sätt. Därför: är ett försök stoppat görs inget nytt,
 * och jobbet larmar.
 */
export const forsigtigt =
  (d: { tidligere(laddning: string): Promise<{ id: string; status: string }[]>; betalTilbage: BetalTilbage; gjort(ore: number, noegle: string): void }): BetalTilbage =>
  async (laddning, ore, noegle, metadata) => {
    const stoppad = (await d.tidligere(laddning)).find((r) => r.status === "failed");
    if (stoppad) return { id: stoppad.id, status: "failed" };
    const r = await d.betalTilbage(laddning, ore, noegle, metadata);
    if (r.status !== "failed" && r.status !== "canceled") d.gjort(ore, noegle);
    return r;
  };
