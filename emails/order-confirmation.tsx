// Orderbekräftelse — skickas direkt när Wix `order_created` triggas.
// Kunden får en sammanfattning av order, leverans och betalning.

import {
  Column,
  Hr,
  Img,
  Link,
  Row,
  Section,
  Text,
} from "@react-email/components";
import { BRAND, EmailShell, block, formatSEK, text } from "./_layout";
import { COMPLAINT_SHORT } from "../lib/retur-policy";
import { delsummaInklMoms, momsetikett } from "../lib/vat";
import type { OrderSakerhet } from "../lib/gpsr-order";

export interface OrderLineItem {
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  imageUrl?: string;
  variant?: string;
}

export interface OrderAddress {
  fullName?: string;
  addressLine?: string;
  city?: string;
  postalCode?: string;
  country?: string;
}

export interface OrderConfirmationProps {
  firstName: string;
  orderNumber: string;
  orderDate: string; // pre-formaterad svensk datum-sträng
  items: OrderLineItem[];
  /**
   * Wix `priceSummary.subtotal` — varorna FÖRE rabatt och FÖRE moms. Skrivs
   * inte ut som den är; kvittots delsumma räknas i lib/vat.ts, se filhuvudet
   * där för varför.
   */
  subtotal: number;
  /** Wix `priceSummary.tax`. Momsen ingår i `total` och redovisas bara. */
  tax?: number;
  shipping: number;
  discount?: number;
  total: number;
  currency: string;
  shippingAddress: OrderAddress;
  paymentMethod?: string;
  estimatedDelivery?: string;
  orderUrl?: string;
  /**
   * Säkerhetsinformationen på svenska för varorna (lib/gpsr-order.ts). Saknas
   * den får mejlet inget avsnitt. Bruksanvisningen i kartongen är inte på
   * svenska — det här är den svenska texten kunden har kvar efter köpet.
   */
  sakerhet?: OrderSakerhet | null;
  /** Köpvillkoren och ångerblanketten följer med som pdf (lib/villkorsbilagor.ts). */
  villkorBifogade?: boolean;
}

const rowStyle = {
  borderBottom: `1px solid ${BRAND.line}`,
  padding: "12px 0",
};

const sakerhetRuta = {
  marginTop: "24px",
  padding: "14px 16px",
  border: `1px solid ${BRAND.line}`,
  borderRadius: "10px",
};

const sakerhetText = {
  fontSize: "12px",
  lineHeight: "1.5",
  color: BRAND.muted,
};

const summaryRow = {
  fontSize: "14px",
  color: BRAND.ink,
  padding: "4px 0",
};

export default function OrderConfirmationEmail({
  firstName,
  orderNumber,
  orderDate,
  items,
  tax,
  shipping,
  discount,
  total,
  currency,
  shippingAddress,
  paymentMethod,
  estimatedDelivery,
  orderUrl,
  sakerhet,
  villkorBifogade,
}: OrderConfirmationProps) {
  return (
    <EmailShell preview={`Tack för din beställning ${orderNumber} hos Fyndplats!`}>
      <Text style={text.h1}>Tack {firstName}!</Text>
      <Text style={text.body}>
        Vi har tagit emot din beställning och börjar förbereda den direkt.
        Du får ett mejl till så snart paketet är på väg.
      </Text>

      <Section style={block.card}>
        <Row>
          <Column>
            <Text style={{ ...text.muted, margin: 0 }}>Ordernummer</Text>
            <Text style={{ fontSize: "16px", fontWeight: 800, margin: "2px 0 0 0", color: BRAND.ink }}>
              {orderNumber}
            </Text>
          </Column>
          <Column align="right">
            <Text style={{ ...text.muted, margin: 0 }}>Beställningsdatum</Text>
            <Text style={{ fontSize: "14px", fontWeight: 600, margin: "2px 0 0 0", color: BRAND.ink }}>
              {orderDate}
            </Text>
          </Column>
        </Row>
      </Section>

      <Text style={text.h2}>Din beställning</Text>
      {items.map((it, i) => (
        <Section key={i} style={rowStyle}>
          <Row>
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
            <Column>
              <Text style={{ fontSize: "14px", fontWeight: 700, margin: 0, color: BRAND.ink }}>
                {it.name}
              </Text>
              {it.variant ? (
                <Text style={{ fontSize: "12px", color: BRAND.muted, margin: "2px 0 0 0" }}>
                  {it.variant}
                </Text>
              ) : null}
              <Text style={{ fontSize: "12px", color: BRAND.muted, margin: "2px 0 0 0" }}>
                Antal: {it.qty} · {formatSEK(it.unitPrice, currency)} / st
              </Text>
            </Column>
            <Column align="right" style={{ width: "100px", verticalAlign: "top" }}>
              <Text style={{ fontSize: "14px", fontWeight: 700, margin: 0, color: BRAND.ink }}>
                {formatSEK(it.lineTotal, currency)}
              </Text>
            </Column>
          </Row>
        </Section>
      ))}

      <Section style={{ marginTop: "12px" }}>
        <Row style={summaryRow}>
          <Column><Text style={{ margin: 0, fontSize: "14px" }}>Delsumma</Text></Column>
          <Column align="right">
            <Text style={{ margin: 0, fontSize: "14px" }}>
              {formatSEK(delsummaInklMoms({ total, shipping, discount }), currency)}
            </Text>
          </Column>
        </Row>
        <Row style={summaryRow}>
          <Column><Text style={{ margin: 0, fontSize: "14px" }}>Frakt</Text></Column>
          <Column align="right">
            <Text style={{ margin: 0, fontSize: "14px" }}>
              {shipping > 0 ? formatSEK(shipping, currency) : "Fri frakt"}
            </Text>
          </Column>
        </Row>
        {discount && discount > 0 ? (
          <Row style={summaryRow}>
            <Column><Text style={{ margin: 0, fontSize: "14px" }}>Rabatt</Text></Column>
            <Column align="right">
              <Text style={{ margin: 0, fontSize: "14px", color: BRAND.orange2 }}>
                −{formatSEK(discount, currency)}
              </Text>
            </Column>
          </Row>
        ) : null}
        <Hr style={{ borderColor: BRAND.line, margin: "10px 0" }} />
        <Row style={{ ...summaryRow, padding: "8px 0" }}>
          <Column>
            <Text style={{ margin: 0, fontSize: "16px", fontWeight: 800, color: BRAND.ink }}>
              Totalt
            </Text>
          </Column>
          <Column align="right">
            <Text style={{ margin: 0, fontSize: "18px", fontWeight: 800, color: BRAND.cta }}>
              {formatSEK(total, currency)}
            </Text>
          </Column>
        </Row>
        {/* Momsen LÄGGS INTE TILL — den ingår redan i totalen ovan och redovisas
            bara, som på ett kvitto ska. Raden faller bort helt när Wix inte
            skickar något momsbelopp, hellre tyst än en nolla som ser fel ut. */}
        {tax && tax > 0 ? (
          <Row style={summaryRow}>
            <Column>
              <Text style={{ margin: 0, fontSize: "13px", color: BRAND.muted }}>
                {momsetikett(tax, total)}
              </Text>
            </Column>
            <Column align="right">
              <Text style={{ margin: 0, fontSize: "13px", color: BRAND.muted }}>
                {formatSEK(tax, currency)}
              </Text>
            </Column>
          </Row>
        ) : null}
      </Section>

      <Section style={{ marginTop: "8px" }}>
        <Row>
          <Column style={{ verticalAlign: "top", paddingRight: "12px" }}>
            <Text style={text.h2}>Leveransadress</Text>
            <Text style={{ fontSize: "14px", margin: 0, lineHeight: "1.5", color: BRAND.ink }}>
              {shippingAddress.fullName ?? ""}
              {shippingAddress.fullName ? <br /> : null}
              {shippingAddress.addressLine ?? ""}
              {shippingAddress.addressLine ? <br /> : null}
              {[shippingAddress.postalCode, shippingAddress.city].filter(Boolean).join(" ")}
              {shippingAddress.country ? <><br />{shippingAddress.country}</> : null}
            </Text>
          </Column>
          <Column style={{ verticalAlign: "top" }}>
            <Text style={text.h2}>Betalning</Text>
            <Text style={{ fontSize: "14px", margin: 0, lineHeight: "1.5", color: BRAND.ink }}>
              {paymentMethod ?? "Betalning bekräftad"}
            </Text>
            {estimatedDelivery ? (
              <>
                <Text style={text.h2}>Beräknad leverans</Text>
                <Text style={{ fontSize: "14px", margin: 0, color: BRAND.ink }}>
                  {estimatedDelivery}
                </Text>
              </>
            ) : null}
          </Column>
        </Row>
      </Section>

      {orderUrl ? (
        <Section style={{ textAlign: "center", margin: "28px 0 8px 0" }}>
          <Link href={orderUrl} style={block.ctaButton}>
            Visa din beställning
          </Link>
        </Section>
      ) : null}

      <Text style={{ ...text.muted, marginTop: "20px" }}>
        Har du frågor om din order? Svara på det här mejlet eller kontakta oss på{" "}
        <Link href={`mailto:${BRAND.supportEmail}`} style={{ color: BRAND.orange2 }}>
          {BRAND.supportEmail}
        </Link>.
      </Text>
      <Text style={{ ...text.muted, marginTop: "4px" }}>
        Ångrat dig? Du har totalt 30 dagar på dig att ångra eller returnera: 14 dagars
        lagstadgad ångerrätt, därefter vårt frivilliga öppna köp till och med dag 30.
        Ångra enkelt på{" "}
        <Link href="https://www.fyndplats.se/angra-kop" style={{ color: BRAND.orange2 }}>
          fyndplats.se/angra-kop
        </Link>
        .
      </Text>
      {villkorBifogade ? (
        <Text style={{ ...text.muted, marginTop: "4px" }}>
          Köpvillkoren och ångerblanketten ligger som pdf i det här mejlet. Spara mejlet, så har
          du dem när du behöver.
        </Text>
      ) : null}
      {/* Reklamationsrätten hör hemma just här. Det här är mejlet kunden gräver
          fram när något går sönder långt efter att de 30 dagarna löpt ut. Utan
          den här raden säger vårt enda kvarvarande spår av köpet "30 dagar". */}
      <Text style={{ ...text.muted, marginTop: "4px" }}>
        {COMPLAINT_SHORT}
      </Text>

      {/* Produktsäkerheten sist, som en egen diskret ruta: den är en upplysning
          kunden ska kunna leta fram, inte en del av köpets sammanfattning. */}
      {sakerhet && sakerhet.varor.length > 0 ? (
        <Section style={sakerhetRuta}>
          <Text style={{ fontSize: "14px", fontWeight: 800, margin: "0 0 4px 0", color: BRAND.ink }}>
            Produktsäkerhet
          </Text>
          <Text style={{ ...sakerhetText, margin: "0 0 10px 0" }}>
            Säkerhetsinformation för varorna i din beställning. Spara
            mejlet tillsammans med bruksanvisningen som följer med varan.
          </Text>
          {sakerhet.varor.map((v, i) => (
            <Section key={i} style={{ margin: "0 0 10px 0" }}>
              <Text style={{ fontSize: "13px", fontWeight: 700, margin: 0, color: BRAND.ink }}>
                {v.namn}
              </Text>
              {v.marke ? (
                <Text style={{ ...sakerhetText, margin: "1px 0 0 0" }}>Varumärke: {v.marke}</Text>
              ) : null}
              {[...v.rader, v.bruksanvisning].map((r, j) => (
                <Text key={j} style={{ ...sakerhetText, margin: "2px 0 0 0", paddingLeft: "12px" }}>
                  • {r}
                </Text>
              ))}
            </Section>
          ))}
          {sakerhet.ansvariga.map((a, i) => (
            <Text key={i} style={{ ...sakerhetText, margin: "6px 0 0 0" }}>
              <strong style={{ color: BRAND.ink }}>{a.roll}:</strong>{" "}
              {[a.namn, ...a.rader].join(", ")} · {a.epost}
            </Text>
          ))}
        </Section>
      ) : null}
    </EmailShell>
  );
}
