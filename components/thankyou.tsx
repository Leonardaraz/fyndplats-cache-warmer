"use client";
import { useEffect, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import Cookies from "js-cookie";
import { trackPurchase } from "../lib/analytics";
import { Ikon, Svg } from "./kundservice-ikoner";

// Post-checkout "tack"-sida. Wix Ecom redirectar hit efter completed checkout
// (via postFlowUrl satt i cart.tsx). Wix kan appenda ?orderId= eller liknande
// query-param med order-ID — vi läser flera vanliga fält defensivt.
//
// Anonymiseringsboundary: vi visar ordernumret, varorna och beloppen
// (components/tack-order.tsx, som `children`), INTE några sourcing-detaljer.
// Orderbekräftelsen med alla detaljer mejlas av webhooken (app/api/wix-webhook).
export function ThankYou({ orderNumber, children }: { orderNumber?: string | null; children?: ReactNode }) {
  const params = useSearchParams();
  // Wix Headless redirect-params variera över versioner — prova flera. OBS:
  // detta är orderns interna _id (GUID) — används för GA4/Meta-dedup nedan.
  const orderId =
    params.get("orderId") ||
    params.get("orderNumber") ||
    params.get("order") ||
    params.get("orderID");

  // Synligt ordernummer: det läsbara numret (t.ex. "10003") som /tack-sidan
  // slår upp server-side. Aldrig GUID:t (36 tecken som kunden inte känner igen
  // och inte kan läsa upp för kundtjänst) och aldrig "0", som Wix ger en order
  // innan den är godkänd (provet 2026-11-05). Saknas numret står det i
  // orderbekräftelsen, och sidan säger det.
  const displayNo = orderNumber && /^\d+$/.test(orderNumber) && orderNumber !== "0" ? orderNumber : null;

  // Slutbelopp (efter frakt/rabatt) om Wix headless appendar det på redirecten.
  // Används för att Purchase-value ska matcha det server-autoritativa webhook-
  // Purchase (order-total) → konsekvent dedup/konverteringsvärde i Meta + GA4.
  const totalParam =
    params.get("total") ||
    params.get("amount") ||
    params.get("orderTotal") ||
    params.get("totalPrice");

  // Rensa lokal cart-cookie så cart-bubblen i header visar 0 efter köp.
  // (Wix tömmer cart server-side när checkout completes, men vår client-state
  // kan hänga kvar på gammal data tills nästa refresh.)
  useEffect(() => {
    // GA4 purchase — kritisk för Google Ads konvertering. Läser
    // fp_purchase_pending-snapshoten som cart.tsx stashar innan kassan öppnas
    // (Wix redirectar tillbaka utan items i URL:en). Dedupar internt på
    // transaction_id så att F5 inte rapporterar dubbla konverteringar.
    const finalTotal = totalParam ? Number.parseFloat(totalParam) : NaN;
    trackPurchase(orderId, Number.isFinite(finalTotal) ? finalTotal : null);
    Cookies.remove("fp_cart");
    Cookies.remove("session"); // tvingar ny visitor-session vid nästa /butik-besök
  }, [orderId, totalParam]);

  return (
    <div className="tack-wrap">
      <div className="tack-check" aria-hidden>
        <svg viewBox="0 0 100 100" width="84" height="84">
          <circle
            cx="50" cy="50" r="46"
            fill="none" stroke="#16804a" strokeWidth="6"
            strokeDasharray="289" strokeDashoffset="289"
            className="tack-circle"
          />
          <path
            d="M30 52 L45 67 L72 38"
            fill="none" stroke="#16804a" strokeWidth="7"
            strokeLinecap="round" strokeLinejoin="round"
            strokeDasharray="80" strokeDashoffset="80"
            className="tack-tick"
          />
        </svg>
      </div>

      <div className="eyebrow">Beställning mottagen</div>
      <h1 className="tack-title">Tack för din order!</h1>

      {displayNo ? (
        <div className="tack-orderno">
          <span className="tack-orderno-label">Ordernummer</span>
          <span className="tack-orderno-val">#{displayNo}</span>
        </div>
      ) : orderId ? (
        <div className="tack-orderno">
          <span className="tack-orderno-label">Ordernummer</span>
          <span className="tack-orderno-text">Står i orderbekräftelsen som kommer till din e-post.</span>
        </div>
      ) : null}

      <p className="tack-lede">
        Vi har skickat en orderbekräftelse till din e-post med alla detaljer.
        Vi mejlar dig så snart paketet är på väg.
      </p>

      {children}

      <div className="tack-next">
        <div className="tack-step done">
          <span className="om-ikon"><Svg d={Ikon.mejl} /></span>
          <div className="tack-step-text">
            <strong>Bekräftelse skickad</strong>
            <span>Kolla din inkorg</span>
          </div>
        </div>
        <div className="tack-step">
          <span className="om-ikon"><Svg d={Ikon.paket} /></span>
          <div className="tack-step-text">
            <strong>Förbereds & skickas</strong>
            <span>Spårningsnummer via mejl</span>
          </div>
        </div>
        <div className="tack-step">
          <span className="om-ikon"><Svg d={Ikon.frakt} /></span>
          <div className="tack-step-text">
            <strong>Levereras</strong>
            <span>Följ paketet hela vägen hem</span>
          </div>
        </div>
      </div>

      <div className="tack-trust">
        <span><i className="dot" /> Fri frakt över 499 kr</span>
        <span><i className="dot" /> 30 dagars öppet köp</span>
        <span><i className="dot" /> Trygg betalning</span>
      </div>

      <div className="tack-actions">
        <a className="btn btn-primary" href="/butik">Fortsätt handla →</a>
        <a className="btn btn-ghost" href="/sparning">Spåra paket</a>
      </div>

      <div className="tack-help">
        <p>
          Frågor om din order? Hör av dig till{" "}
          <a href="mailto:info@fyndplats.com">info@fyndplats.com</a> eller{" "}
          <a href="tel:+46736630990">+46 73 663 09 90</a>. Vi svarar normalt
          inom 24 timmar.
        </p>
      </div>
    </div>
  );
}
