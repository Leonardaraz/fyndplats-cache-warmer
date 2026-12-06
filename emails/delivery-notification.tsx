// emails/delivery-notification.tsx
//
// Fyndplats leveransmejl: "kan hämtas" från avikön (app/api/cron/avier),
// levererat och på väg från spårningen (lib/delivery-notify.ts) och
// /api/admin/send-delivery. Kunden ser aldrig transportörens eget mejl eller
// SMS, som kan bära leverantörens namn. SMS-vägen (app/api/sms-inbound) finns
// i koden men används inte (Leonard 2026-12-01).
//
// Layout: reuses _layout EmailShell (same orange/char palette as the rest of
// the order/shipping/refund mails). Status drives the headline, body copy, and
// whether the pickup-code card is shown.
//
// AVIN ("kan hämtas", Leonard 2026-12-01): kort ämne med koden, rubriken
// "Ditt paket kan hämtas" och ombudet i texten under, hämtkoden stor med
// sista hämtdagen under, och EN knapp som säger vems sida den öppnar ("Visa
// hos PostNord"). Transportören står en gång. Förr tävlade två orange knappar
// ("Hämta ditt paket" och "Spåra ditt paket"), transportören stod två gånger
// och hela adressen stod i rubriken (i versaler) och i ämnet. Levererat och på
// väg ser ut som förut.

import { Column, Img, Link, Row, Section, Text } from "@react-email/components";
import { BRAND, EmailShell, block, text } from "./_layout";
import type { OrderLineItem } from "./order-confirmation";
import { lankensTransportor } from "../lib/avi-ko";
import { arUpsNummer } from "../lib/sista-led";

// Mirrors lib/sms-parser SmsStatus — duplicated here so the email package has
// no upstream dependency on the parser internals.
export type DeliveryStatus =
  | "out_for_delivery"
  | "available_for_pickup"
  | "delivered"
  | "in_transit"
  | "exception"
  | "delivery_failed"
  | "pickup_reminder";

export interface DeliveryNotificationProps {
  firstName: string;
  status: DeliveryStatus;
  pickupLocation?: string;
  pickupCode?: string;
  /** Upphämtningslänk från transportören (t.ex. PostNords l.postnord.com-länk),
   *  eller budets spårning när paketet kan hämtas utan kod eller leveransen
   *  misslyckades (lib/sista-led budetsSida: UPS, DSV). Avin och den
   *  misslyckade leveransen visar den som knappen "Visa hos UPS" (namnet ur
   *  länkens domän, lib/avi-ko.ts), de andra mejlen som "Hämta ditt paket". */
  pickupUrl?: string;
  /** Sista dagen paketet kan hämtas, färdig text ("fredag 11 december"). Avin
   *  visar "Hämta senast …" under hämtkoden. Utelämnas → raden visas inte. */
  pickupDeadline?: string;
  trackingNumber?: string;
  carrier?: string;
  /** Orderns läsbara nummer, t.ex. "10042". Utelämnas → ordersammanfattningen
   *  renderas inte alls (mejlet ser då ut som förut). */
  orderNumber?: string;
  /** Raderna i ordern, samma form som orderbekräftelsen använder. */
  items?: OrderLineItem[];
  /** Signerad länk till omdömesformuläret. Utelämnas → ingen knapp (funktionen
   *  är avstängd utan REVIEW_TOKEN_SECRET). Visas bara vid levererat. */
  reviewUrl?: string;
  /** Ordern gick i flera paket och alla är framme: rubriken och ämnesraden
   *  säger "Dina paket". Levererat-mejlet går en gång per order. */
  flera?: boolean;
  /** Det maskerade budet ("GLS", "UPS", "PostNord" …) när spårningen säger
   *  att paketet ligger hos ett ombud men avin med kod inte finns hos oss
   *  (lib/delivery-notify). Texten säger då hur kunden får koden. */
  ombudsbud?: string;
  /** "Ute för leverans": rubriken och ämnet säger "i dag" bara när mejlet går
   *  före kl 16 svensk tid (lib/delivery-notify). 27 av 132 "på väg"-mejl gick
   *  senare, och bara 10 av de paketen kom fram samma dag (mätt 2026-12-05).
   *  Utelämnas → "i dag". */
  idag?: boolean;
  /** Påminnelsen: dagen paketet har väntat hos ombudet sedan, färdig text
   *  ("4 december"). Det första "kan hämtas"-beskedet, ett datum vi vet. */
  hosOmbudetSedan?: string;
}

function statusHeadline(status: DeliveryStatus, flera?: boolean, idag = true): string {
  switch (status) {
    case "available_for_pickup":
      // Kort: ombudet står i texten under. En hel adress här blev tunga rader
      // på telefonen.
      return "Ditt paket kan hämtas";
    case "delivered":
      return flera ? "Dina paket har levererats!" : "Ditt paket har levererats!";
    case "out_for_delivery":
      return idag ? "Ditt paket körs ut i dag" : "Ditt paket är ute för leverans";
    case "in_transit":
      return "Ditt paket är på väg!";
    case "exception":
      return "Det har hänt något med ditt paket";
    case "delivery_failed":
      return "Leveransen misslyckades";
    case "pickup_reminder":
      return "Ditt paket väntar hos ombudet";
  }
}

/**
 * Ombudet utan kod (2026-12-03): spårningen säger att paketet ligger hos ett
 * ombud, men koden kommer bara i transportörens sms eller avi. Texten säger
 * därför hur kunden får den, och vad budets egen sida visar när mejlet har en
 * knapp dit (`sidansBud`, "UPS" eller "DSV"). GLS lämnar alla paket i Sverige
 * till DSV, och PostNord delar ut DPD-paketen.
 *
 * Vad buden själva skriver (deras sidor, läst 2026-12-03):
 *   • UPS: ta med fotolegitimation och spårningsnumret (eller numret på UPS
 *     avi). Paketet går tillbaka om det inte hämtas inom 5–7 dagar. Mejlet
 *     skriver därför ut numret; det står också i fraktmejlet. Bara ett
 *     UPS-nummer (arUpsNummer): ett AliExpress-paket med UPS som sista bud
 *     kan ha ett annat nummer, som UPS ombud inte känner.
 *   • DSV: sms:et har en länk och en kod (fyra siffror, samma som på lappen på
 *     paketet). Med BankID via länken blir det en QR-kod och ingen
 *     legitimation, annars legitimation. Koden står inte på DSV:s spårning;
 *     där syns ombudets adress och öppettider (mätt 2026-10-15).
 */
function ombudstext(bud: string | undefined, sparningsnummer: string | undefined, sidansBud: string | null): string {
  switch (bud) {
    case "GLS":
    case "DSV":
    case "Schenker":
      return "Det finns hos ett DSV-ombud. DSV skickar ett sms med koden – vänta in det innan du hämtar paketet. "
        + "Med BankID via länken i sms:et får du en QR-kod, annars visar du legitimation."
        + (sidansBud === "DSV" ? " Ombudets adress och öppettider ser du redan nu hos DSV." : "");
    case "UPS":
      return "Det finns hos ett UPS-ombud (UPS Access Point). "
        + (sparningsnummer && arUpsNummer(sparningsnummer)
          ? `Ta med giltig fotolegitimation och spårningsnumret ${sparningsnummer.trim().toUpperCase()} när du hämtar det. `
          : "Ta med giltig fotolegitimation när du hämtar det. ")
        + "Hämta det inom 5–7 dagar, annars skickar UPS tillbaka det."
        + (sidansBud === "UPS" ? " Ombudets adress ser du hos UPS." : "");
    case "PostNord":
    case "DPD":
      return "Det finns hos ditt PostNord-ombud. PostNord skickar koden i ett sms. Ta med legitimation när du hämtar det.";
    case "DHL":
      return "Det finns hos ditt ombud. Ta med legitimation och koden från sms:et eller avin när du hämtar det.";
    default:
      return "Det väntar på dig hos ditt ombud. Ta med legitimation när du hämtar det.";
  }
}

function statusBody(
  status: DeliveryStatus,
  pickupLocation: string | undefined,
  ombudsbud: string | undefined,
  sparningsnummer: string | undefined,
  sidansBud: string | null,
  idag = true,
  hosOmbudetSedan?: string,
  sistaDag?: string,
): string {
  // Knappen under texten: budets egen sida när mejlet har en, annars Spåra.
  const sePaketet = sidansBud ? `Hos ${sidansBud} ser du vad som händer nu.` : "Följ paketet här nedanför för att se vad som händer nu.";
  switch (status) {
    case "available_for_pickup":
      return pickupLocation
        ? `Det väntar på dig hos ${pickupLocation}. Ta med legitimation när du hämtar det.`
        : ombudstext(ombudsbud, sparningsnummer, sidansBud);
    case "delivered":
      return "Vi hoppas att du blir nöjd! Saknas något eller stämmer inte ordern – svara på det här mejlet.";
    case "out_for_delivery":
      // ☠️ Inte "till dig": 30 av 76 "på väg"-paket gick till ett ombud
      // (andra chattens genomgång 2026-12-05), och kan hämtas-mejlet säger
      // inte alltid var. Transportörens eget besked gör det.
      return (idag
        ? "Transportören kör ut paketet i dag, hem till dig eller till ett ombud nära dig."
        : "Transportören har paketet ute för leverans, hem till dig eller till ett ombud nära dig.")
        + " Hamnar det hos ett ombud skickar transportören besked om var du hämtar det.";
    case "pickup_reminder":
      return `${hosOmbudetSedan ? `Ditt paket har väntat hos ombudet sedan ${hosOmbudetSedan}.` : "Ditt paket väntar fortfarande hos ombudet."} `
        + (sistaDag
          ? `Hämta det senast ${sistaDag}, annars skickas det tillbaka till avsändaren.`
          : "Hämta det snart, annars skickas det tillbaka till avsändaren.");
    case "in_transit":
      return "Vi har just fått besked att paketet är på väg till dig. Vi mejlar igen så fort det är framme.";
    case "exception":
      return "Transportören har rapporterat en händelse på ditt paket. Vi kollar redan vad som hänt – behöver du hjälp svarar du bara på det här mejlet.";
    case "delivery_failed":
      return ombudsbud === "UPS"
        ? `UPS kunde inte lämna paketet, till exempel för att det krävs en underskrift. UPS försöker igen nästa vardag eller lämnar det hos ett UPS-ombud nära dig. ${sePaketet}`
        : `Transportören kunde inte lämna paketet. Oftast försöker de igen nästa vardag eller lämnar det hos ett ombud nära dig. ${sePaketet}`;
  }
}

export function deliverySubject(props: Pick<DeliveryNotificationProps, "status" | "pickupLocation" | "pickupCode" | "flera" | "idag">): string {
  // Email subject for Resend. Keep it short — Swedish phones truncate at ~40
  // chars on lock-screen previews.
  const { status, pickupCode, flera, idag = true } = props;
  switch (status) {
    case "available_for_pickup":
      // "Ditt paket kan hämtas – kod 4821" (32 tecken): koden syns på
      // låsskärmen. Ombudet står i mejlet; en lång adress här kapades.
      return pickupCode ? `Ditt paket kan hämtas – kod ${pickupCode}` : "Ditt paket kan hämtas";
    case "delivered":
      return flera ? "Dina paket har levererats!" : "Ditt paket har levererats!";
    case "out_for_delivery":
      return idag ? "Ditt paket körs ut i dag" : "Ditt paket är ute för leverans";
    case "in_transit":
      return "Ditt paket är på väg!";
    case "exception":
      return "Uppdatering om ditt paket";
    case "delivery_failed":
      return "Leveransen misslyckades";
    case "pickup_reminder":
      return "Ditt paket väntar hos ombudet";
  }
}

export default function DeliveryNotificationEmail({
  firstName,
  status,
  pickupLocation,
  pickupCode,
  pickupUrl,
  pickupDeadline,
  trackingNumber,
  carrier,
  orderNumber,
  items,
  reviewUrl,
  flera,
  ombudsbud,
  idag,
  hosOmbudetSedan,
}: DeliveryNotificationProps) {
  const headline = statusHeadline(status, flera, idag);
  const trackingUrl = trackingNumber
    ? `${BRAND.siteUrl}/sparning?tn=${encodeURIComponent(trackingNumber)}`
    : null;
  const visarOmdomesfraga = Boolean(reviewUrl) && status === "delivered";
  const arAvi = status === "available_for_pickup";
  // Avin och den misslyckade leveransen har EN knapp när länken finns: den
  // öppnar budets sida och säger vems ("Visa hos PostNord" från avikön, "Visa
  // hos UPS" och "Visa hos DSV" från lib/delivery-notify). Okänd domän: "Visa
  // hos transportören", och transportören står på raden under.
  const arPaminnelse = status === "pickup_reminder";
  const knappHosBudet = (arAvi || arPaminnelse || status === "delivery_failed") && Boolean(pickupUrl);
  const lankensBud = knappHosBudet ? lankensTransportor(pickupUrl) : null;
  const body = statusBody(status, pickupLocation, ombudsbud, trackingNumber, lankensBud, idag, hosOmbudetSedan, arPaminnelse ? pickupDeadline : undefined);
  const sistaDag = arAvi ? pickupDeadline : undefined;
  // Raden i inkorgen under ämnet. Ämnet säger redan att paketet kan hämtas, så
  // avins rad säger var och hur länge.
  const forhandstext = arAvi
    ? `${sistaDag ? `Hämta senast ${sistaDag} hos` : "Det väntar på dig hos"} ${pickupLocation ?? "ditt ombud"}`
    : headline;

  return (
    <EmailShell preview={forhandstext}>
      <Text style={text.h1}>Hej {firstName}!</Text>
      <Text style={text.h2}>{headline}</Text>
      <Text style={text.body}>{body}</Text>

      {/* Ordersammanfattning. Saknades tidigare helt: kunden fick "ditt paket
          har levererats" utan att mejlet sa VILKET paket — förvirrande om man
          har flera beställningar på gång, och omöjligt att svara på utan att
          leta upp ordernumret själv. Samma artikelrad som orderbekräftelsen
          använder, så de två mejlen känns igen som samma familj.

          Renderas bara när ordern gick att hämta; utan den ser mejlet ut
          exakt som förut. */}
      {orderNumber ? (
        <Section style={block.card}>
          <Text style={{ ...text.muted, margin: 0 }}>Order</Text>
          <Text style={{ fontSize: "18px", fontWeight: 800, margin: "2px 0 0 0", color: BRAND.ink }}>
            {orderNumber}
          </Text>

          {(items ?? []).map((it, i) => (
            <Row key={i} style={{ marginTop: "14px" }}>
              {it.imageUrl ? (
                <Column style={{ width: "64px", verticalAlign: "top" }}>
                  <Img
                    src={it.imageUrl}
                    alt={it.name}
                    width="56"
                    height="56"
                    style={{ borderRadius: "8px", border: `1px solid ${BRAND.line}`, objectFit: "cover" }}
                  />
                </Column>
              ) : null}
              <Column style={{ verticalAlign: "top" }}>
                <Text style={{ fontSize: "14px", fontWeight: 700, margin: 0, color: BRAND.ink }}>
                  {it.name}
                </Text>
                {it.variant ? (
                  <Text style={{ fontSize: "12px", color: BRAND.muted, margin: "2px 0 0 0" }}>
                    {it.variant}
                  </Text>
                ) : null}
                <Text style={{ fontSize: "12px", color: BRAND.muted, margin: "2px 0 0 0" }}>
                  Antal: {it.qty}
                </Text>
              </Column>
            </Row>
          ))}
        </Section>
      ) : null}

      {/* Hämtkoden stor, och på avin sista hämtdagen under. Avin har ombudet
          i texten under rubriken, så det står inte här en gång till. */}
      {pickupCode || sistaDag ? (
        <Section style={block.card}>
          {pickupCode ? (
            <>
              <Text style={{ ...text.muted, margin: 0 }}>Hämtkod</Text>
              <Text
                style={{
                  fontSize: "36px",
                  fontWeight: 900,
                  margin: "6px 0 0 0",
                  color: BRAND.cta,
                  letterSpacing: "0.12em",
                  textAlign: "center",
                }}
              >
                {pickupCode}
              </Text>
            </>
          ) : null}
          {pickupCode && pickupLocation && !arAvi ? (
            <Text style={{ ...text.muted, margin: "12px 0 0 0", textAlign: "center" }}>
              Hämtas vid <strong style={{ color: BRAND.ink }}>{pickupLocation}</strong>
            </Text>
          ) : null}
          {sistaDag ? (
            <Text style={{ fontSize: "15px", color: BRAND.ink, margin: pickupCode ? "12px 0 0 0" : 0, textAlign: "center" }}>
              Hämta senast <strong>{sistaDag}</strong>
            </Text>
          ) : null}
        </Section>
      ) : null}

      {pickupUrl ? (
        <Section style={{ margin: "16px 0" }}>
          <Link href={pickupUrl} style={block.ctaButton}>
            {knappHosBudet ? `Visa hos ${lankensBud ?? "transportören"}` : "Hämta ditt paket"}
          </Link>
          {carrier && !lankensBud ? (
            <Text style={{ ...text.muted, margin: "10px 0 0 0" }}>
              Transportör: <strong style={{ color: BRAND.ink }}>{carrier}</strong>
            </Text>
          ) : null}
        </Section>
      ) : null}

      {/* Avin och den misslyckade leveransen med en länk har en enda knapp:
          budets sida visar ombudet eller nästa försök, så Spåra blir den andra
          knappen som bara tävlar. */}
      {trackingUrl && !knappHosBudet ? (
        <Section style={{ margin: "16px 0" }}>
          {/* Sekundär när omdömesfrågan står i samma mejl: paketet är redan
              framme, så spårningen är uppslagsverk, inte det vi ber om. Två
              lika starka orange knappar hade gjort båda svagare. */}
          <Link href={trackingUrl} style={visarOmdomesfraga ? block.ctaGhost : block.ctaButton}>
            Spåra ditt paket
          </Link>
          {carrier ? (
            <Text style={{ ...text.muted, margin: "10px 0 0 0" }}>
              Transportör: <strong style={{ color: BRAND.ink }}>{carrier}</strong>
            </Text>
          ) : null}
        </Section>
      ) : null}

      {/* Omdömesfrågan ställs BARA när paketet är framme. Att fråga medan det
          fortfarande är på väg vore att be om ett omdöme om något kunden inte
          sett. Länken är signerad och personlig — bara den som fått mejlet kan
          skriva, vilket är hela grunden för att kalla omdömet ett verifierat
          köp. */}
      {visarOmdomesfraga ? (
        // Egen panel i stället för ännu ett stycke löptext: frågan är mejlets
        // huvudhandling när paketet är framme och ska läsas som en inbjudan.
        // Stjärnorna är TOMMA (samma dova ton som butikens ofyllda stjärnor) —
        // fem orange hade sett ut som en beställning på femma.
        <Section
          style={{
            ...block.card,
            background: "#ffffff",
            textAlign: "center" as const,
            padding: "24px 20px",
            margin: "24px 0 6px",
          }}
        >
          <Text style={{ fontSize: "24px", letterSpacing: "0.16em", color: "#d6cec2", margin: 0, lineHeight: "1" }}>
            ★★★★★
          </Text>
          <Text style={{ fontSize: "17px", fontWeight: 800, color: BRAND.ink, margin: "14px 0 6px 0" }}>
            Hur blev det?
          </Text>
          <Text style={{ ...text.body, margin: "0 0 18px 0" }}>
            Ditt omdöme hjälper nästa kund att välja rätt – det tar en minut.
          </Text>
          <Link href={reviewUrl} style={block.ctaButton}>
            Lämna ett omdöme
          </Link>
          <Text style={{ ...text.muted, margin: "14px 0 0 0" }}>
            Vi visar bara dina initialer, aldrig hela namnet.
          </Text>
        </Section>
      ) : null}

      <Text style={{ ...text.muted, marginTop: "20px" }}>
        Behöver du hjälp? Svara på det här mejlet så hör vi av oss inom 24 timmar.
      </Text>
    </EmailShell>
  );
}
