// emails/abandoned-cart-1.tsx
// Email 1 — +1h friendly reminder, no discount, low-pressure.
// Subject: "Du glömde något i varukorgen"

import { renderEmail, type BaseProps } from './_abandoned-cart-helpers';

export function renderAbandonedCart1(props: BaseProps): Promise<{ html: string; text: string }> {
  return renderEmail({
    preheader: 'Vi sparade din varukorg åt dig.',
    headline: 'Du glömde något i varukorgen',
    intro:
      'Hej! Vi märkte att du tittade på några grejer hos oss men inte hann slutföra köpet. Vi har sparat din varukorg så du kan fortsätta där du slutade.',
    ctaLabel: 'Slutför ditt köp',
    ctaUrl: props.recoverUrl,
    items: props.items,
    subtotalMinor: props.subtotalMinor,
    currency: props.currency,
    closing: 'Ingen brådska – vi sparar varukorgen åt dig.',
    unsubscribeUrl: props.unsubscribeUrl,
  });
}
