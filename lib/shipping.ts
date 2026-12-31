// lib/shipping.ts
// Single source of truth för Fyndplats leveranslöfte (EU-lager).
//
// RÖD TRÅD: leveranstiden ska se LIKADAN ut överallt. De dynamiska UI-/mejl-
// ytorna importerar konstanten nedan och hålls därför alltid i synk automatiskt:
//   • produktsidans trust-rad (components/productview.tsx) — syns på VARJE produkt
//   • spårnings-ETA-fallback (components/tracking.tsx)
//   • admin-mejltestet (app/api/admin/email-test/route.ts)
//
// De REDAKTIONELLA prosa-meningarna (informationssidor, kategori-FAQ och de
// programmatiska SEO-mallarna) skriver medvetet ut "3–6 arbetsdagar" i naturlig,
// varierad text för läsbarhet/SEO — de kan inte rimligt interpoleras utan att copy
// och variation blir lidande: app/kopvillkor, app/vanliga-fragor, app/kundtjanst,
// app/omoss, app/anvandarvillkor-app, lib/category-content.ts,
// lib/seo/programmatic-templates.ts.
//
// Ändras leveranstiden: uppdatera dagarna nedan här OCH kör
//   grep -rn "arbetsdagar" app lib
// för att fånga prosa-meningarna ovan.
//
// Leveransfönstret i arbetsdagar (mån–fre). DELIVERY_TIME härleds ur dem så att
// fras + konkret datumintervall (components/delivery-estimate.tsx) ALLTID stämmer
// överens — ändra bara siffrorna.
export const DELIVERY_MIN_DAYS = 3;
export const DELIVERY_MAX_DAYS = 6;
export const DELIVERY_TIME = `${DELIVERY_MIN_DAYS}–${DELIVERY_MAX_DAYS} arbetsdagar`;

// Produktsidans strukturerade data delar leveranstiden i två delar, som Google
// vill ha dem (Search Console 2026-10-22: "handlingTime saknas" på 472 objekt).
// Hanteringstiden är tiden från ordern till att paketet lämnar lagret, och
// transporttiden är resten av vägen till kunden. Summan är löftet ovan, så
// transporttiden härleds ur det och följer med om löftet ändras.
// Uppdelningen 1–2 + 2–4 är Leonards ja 2026-10-22.
export const HANDLING_MIN_DAYS = 1;
export const HANDLING_MAX_DAYS = 2;
export const TRANSIT_MIN_DAYS = DELIVERY_MIN_DAYS - HANDLING_MIN_DAYS;
export const TRANSIT_MAX_DAYS = DELIVERY_MAX_DAYS - HANDLING_MAX_DAYS;

// EU-lager-trygghet (single source of truth). Alla produkter skickas från lager INOM EU →
// kunden drabbas inte av EU:s nya importtull/förtullningsavgift (1 juli 2026) på paket utifrån
// EU. ÄRLIGT avgränsat: gäller importtull/förtullning — moms (25 %) ingår alltid i priset och
// "pratas aldrig bort"; täcker inte ev. fraktavgift under fri-frakt-gränsen eller returfrakt.
export const EU_STOCK_NOTE = "Skickas från EU-lager – ingen importtull eller förtullningsavgift.";
export const EU_STOCK_NOTE_SHORT = "Skickas från EU-lager – ingen importtull tillkommer.";

// Fraktpris — samma regel som kassan (components/cart.tsx), produktsidans
// JSON-LD och prisjämförelse-feederna (PriceRunner- och
// Prisjakt-flödet): fri frakt från 500 kr, annars 19 kr. Texterna säger
// "fri frakt över 499 kr", vilket är samma gräns; FREE_SHIPPING_OVER_KR är
// talet i den formuleringen.
// Wix-kassan har en egen regel (Frakt & leverans → Sverige) som ska stå på
// samma gräns. Ändras den ena ska den andra ändras samtidigt.
export const STANDARD_SHIPPING_KR = 19;
export const FREE_SHIPPING_FROM_KR = 500;
export const FREE_SHIPPING_OVER_KR = FREE_SHIPPING_FROM_KR - 1;

/** Frakten i kronor för en order på `beloppKr`: 0 från gränsen, annars
 *  standardfrakten. Varukorgens fraktrad, produktsidans JSON-LD och
 *  produktflödet räknar alla här, så att de aldrig visar olika frakt. */
export function fraktKr(beloppKr: number): number {
  return beloppKr >= FREE_SHIPPING_FROM_KR ? 0 : STANDARD_SHIPPING_KR;
}
export const SHIPPING_SERVICE = "Spårbar frakt";

/** Raden under leveransrutan på produktsidan (Leonard 2026-12-06). Kostar
 *  varan ensam så mycket att ordern får fri frakt enligt fraktKr() står det om
 *  varan, annars gränsen som förut. Priset är det kunden betalar för det valda
 *  alternativet; ett okänt pris (0) ger gränsen. */
export const FRI_FRAKT_VARAN = "Fri frakt på den här varan";
export const FRI_FRAKT_GRANS = `Fri frakt över ${FREE_SHIPPING_OVER_KR} kr`;
/** Ger varan ensam fri frakt? Ett okänt pris (0, NaN) lovar aldrig det. */
const gerFriFrakt = (prisKr: number) => Number.isFinite(prisKr) && prisKr > 0 && fraktKr(prisKr) === 0;
export function fraktRad(prisKr: number): string {
  return gerFriFrakt(prisKr) ? FRI_FRAKT_VARAN : FRI_FRAKT_GRANS;
}

/** Raden under priset på produktkortet (Leonard 2026-12-30), med samma regel.
 *  Priset är kortets lägsta ("Från …"), så löftet håller för varje val. */
export function fraktKort(prisKr: number | undefined): { fri: boolean; text: string } {
  const fri = gerFriFrakt(prisKr ?? 0);
  return { fri, text: fri ? "Fri frakt" : FRI_FRAKT_GRANS };
}
