// Skickas när Wix `refund_created` triggas. Bekräftar att återbetalning är
// initierad till kundens ursprungliga betalmetod.

import { Section, Text } from "@react-email/components";
import { BRAND, EmailShell, block, formatSEK, text } from "./_layout";
import { Uppgifter } from "./_rader";
import { REFUND_BANK_TIME } from "../lib/retur-policy";

export interface RefundConfirmationProps {
  firstName: string;
  orderNumber: string;
  refundAmount: number;
  currency: string;
  refundMethod?: string;
  refundReason?: string;
}

export default function RefundConfirmationEmail({
  firstName,
  orderNumber,
  refundAmount,
  currency,
  refundMethod,
  refundReason,
}: RefundConfirmationProps) {
  return (
    <EmailShell preview={`Din återbetalning för order ${orderNumber} är genomförd`}>
      <Text style={text.h1}>Hej {firstName}, din återbetalning är genomförd</Text>
      <Text style={text.body}>
        Vi har genomfört en återbetalning för order <strong>{orderNumber}</strong>.
        Pengarna är på väg tillbaka till din ursprungliga betalmetod.
      </Text>

      <Section style={block.card}>
        <Uppgifter
          rader={[
            { etikett: "Återbetalat belopp", varde: formatSEK(refundAmount, currency), stor: true },
            { etikett: "Order", varde: orderNumber },
            refundMethod ? { etikett: "Betalningsmetod", varde: refundMethod } : null,
            refundReason ? { etikett: "Orsak", varde: refundReason } : null,
          ]}
        />
      </Section>

      <Text style={text.body}>
        Pengarna brukar synas på ditt konto inom <strong>{REFUND_BANK_TIME}</strong>. Beroende
        på din bank och betalmetod kan det ibland ta några dagar till.
      </Text>

      <Text style={{ ...text.muted, marginTop: "16px" }}>
        Om du inte ser beloppet inom en vecka – hör av dig till oss på{" "}
        <a href={`mailto:${BRAND.supportEmail}`} style={{ color: BRAND.cta }}>
          {BRAND.supportEmail}
        </a>{" "}
        så hjälper vi dig.
      </Text>
    </EmailShell>
  );
}
