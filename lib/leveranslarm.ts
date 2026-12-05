// lib/leveranslarm.ts
//
// Larm till Leonard när ett paket inte når kunden som det ska: leveransen
// misslyckades, eller paketet är på väg tillbaka, borta, skadat eller nekat
// (2026-12-03). Förut skrev 17TRACK-webhooken bara "exception" på raden, och
// ingen fick veta: 10249 (fel telefonnummer) och 10325 (UPS krävde underskrift)
// syntes först i en genomgång för hand.
//
// Ett larm per paket och läge. larmaEnGang spärrar nyckeln i
// FyndplatsWebhookMejl, så 17TRACK:s upprepade pushar inte ger fler mejl.

import { larmaEnGang } from "@/lib/kassa/ops-larm";
import { larmText } from "@/lib/delivery-status";
import { loggtext } from "@/lib/track-i18n";

export async function larmaLeverans(a: {
  trackingNumber: string;
  /** Ordernumret som det står i FyndplatsSparning ("10325"), eller null. */
  orderId: string | null;
  /** 17TRACK:s läge, t.ex. "DeliveryFailure" eller "Exception_Lost". */
  lage: string;
  transportor?: string;
  /** Transportörens senaste text. Loggtvättas (inga e-postadresser eller långa sifferföljder). */
  senasteText?: string | null;
  /** Vad kunden fick, när läget också ger ett kundmejl. */
  kundmejl?: string;
  /** En rad till om läget, t.ex. sedan när paketet väntar hos ombudet. */
  detalj?: string;
}): Promise<boolean> {
  const order = a.orderId ? `order ${a.orderId}` : "okänd order";
  const vad = larmText(a.lage);
  const rad = [
    `${vad}: ${order}, spårning ${a.trackingNumber}${a.transportor ? ` (${a.transportor})` : ""}.`,
    a.detalj ?? null,
    a.senasteText ? `Transportörens senaste text: "${loggtext(a.senasteText)}"` : null,
    a.kundmejl ? `Kunden: ${a.kundmejl}.` : null,
  ]
    .filter(Boolean)
    .join("\n");
  const skickade = await larmaEnGang([{ nyckel: `leveranslarm:${a.trackingNumber}:${a.lage}`, text: rad }], (nya) => ({
    amne: `Leveranslarm: ${vad} (${order})`,
    text: [...nya.map((r) => r.text), "", "Spårningen: https://www.fyndplats.se/sparning", "Larmet går en gång per paket och läge."].join("\n"),
  }));
  return skickade > 0;
}
