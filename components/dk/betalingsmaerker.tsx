// Betalsättens märken, i samma ordning som kassan visar dem. Samma brickor som i
// Sverige (public/payments). MobilePay skrivs ut, för butiken har ingen egen fil. Ramen
// mäter platsen, så att raden aldrig bryts efter det femte (app/dk.css).
/* eslint-disable @next/next/no-img-element */
import { mobilnavn } from "../../lib/dk/betalsaet";
import { GoogleG } from "../google-g";

export function Betalingsmaerker() {
  const mobil = mobilnavn();
  return (
    <div className="dk-maerker">
      <ul className="paymarks" aria-label="Betalingsmetoder">
        <li className="pay dk-pay-mobilepay" title={mobil} suppressHydrationWarning>
          {mobil}
        </li>
        <li className="pay" title="Visa">
          <img src="/payments/visa.svg" alt="Visa" width={34} height={11} loading="lazy" decoding="async" />
        </li>
        <li className="pay" title="Mastercard">
          <img src="/payments/mastercard.svg" alt="Mastercard" width={26} height={20} loading="lazy" decoding="async" />
        </li>
        <li className="pay" title="Apple Pay">
          <img src="/payments/applepay.svg" alt="Apple Pay" width={36} height={15} loading="lazy" decoding="async" />
        </li>
        <li className="pay pay-gpay" title="Google Pay">
          <GoogleG size={14} />
          <span>Pay</span>
        </li>
        <li className="pay pay-klarna" title="Klarna">
          <img src="/payments/klarna-badge.svg" alt="Klarna" width={60} height={25} loading="lazy" decoding="async" />
        </li>
      </ul>
    </div>
  );
}
