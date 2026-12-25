// Den danska kassan i den gemensamma speglingen av återbetalningar (lib/kassa/flode.ts).

import type { AterbetalningDeps } from "../../kassa/flode.ts";
import type { Aterbetalningsrad } from "../../kassa/stripe.ts";

export const DANSK_KASSE = { kalla: "fp-kassa-stripe-dk", valuta: "dkk" };

type BetalTilbage = AterbetalningDeps["aterbetalaDel"];

/**
 * Återbetalningen i Stripe, med en titt på de tidigare först.
 *
 * ☠️ Kundens bank kan stoppa en återbetalning i efterhand. Då lägger Stripe tillbaka
 * beloppet, och speglingen ser en skillnad mot Wix igen. Samma nyckel ger Stripes gamla
 * svar ("succeeded"), och när nyckeln har gått ut görs ett nytt försök. Kunden kan då
 * redan ha fått pengarna på ett annat sätt. Därför: är ett försök stoppat görs inget nytt,
 * och jobbet larmar (tilbagebetalingslarm).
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

export const kroner = (ore: number) => `${(ore / 100).toFixed(2).replace(".", ",")} danska kronor`;

const DYGN = 86_400;
/** Så länge efteråt kan en återbetalning stoppas: 30 dagar hos banken, 45 när saldot inte räckte (docs.stripe.com/refunds). */
export const STOPPAS_DAGE = 50;
/** En kortåterbetalning som väntar längre än så saknar oftast täckning på Stripe-kontot. */
const VENTER_DAGE = 3;

/** Den danska kassans återbetalningar som inte har kommit fram, med en nyckel så att varje hörs en gång. */
export function tilbagebetalingslarm(rader: Aterbetalningsrad[], nuSek: number): { noegle: string; emne: string; tekst: string }[] {
  return rader.flatMap((r) => {
    if (r.metadata?.kalla !== DANSK_KASSE.kalla) return [];
    const ordre = `Order ${r.metadata.ordre ?? "okänd"}`;
    if (r.status === "failed") {
      return [{ noegle: `stoppad-${r.id}`, emne: "en återbetalning kom inte fram", tekst: `${ordre}: kundens bank tog inte emot ${kroner(r.ore)} (${r.id}). Pengarna är tillbaka på Stripe-kontot. Betala kunden på ett annat sätt och skriv till kunden. Jobbet försöker inte igen.` }];
    }
    if (r.status === "pending" && nuSek - r.skapadSek > VENTER_DAGE * DYGN) {
      return [{ noegle: `vantar-${r.id}`, emne: "en återbetalning väntar hos Stripe", tekst: `${ordre}: ${kroner(r.ore)} (${r.id}) har väntat i mer än ${VENTER_DAGE} dagar. Oftast räcker inte saldot på Stripe-kontot. Fyll på det i Stripe, så går pengarna iväg.` }];
    }
    return [];
  });
}
