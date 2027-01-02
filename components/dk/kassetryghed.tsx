// Returret, levering og betaling, lige før kunden betaler. Samme tre punkter som i den svenske
// kasse (app/kassa/kassa.tsx). Kun det, der også står i handelsbetingelserne.
import s from "../../app/kassa/kassa.module.css";
import { mobilnavn } from "../../lib/dk/betalsaet";
import { returKort, harReturret } from "../../lib/dk/retur";
import { daTekst } from "../../lib/dk/tekst";

export const Laas = ({ bredde = 14 }: { bredde?: number }) => (
  <svg width={bredde} height={bredde} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z" />
  </svg>
);
const Streg = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);

export function Kassetryghed({ leveranstid, returdage }: { leveranstid: string; returdage: number }) {
  const dage = harReturret(returdage) ? returdage : 14;
  const punkter = [
    { ikon: <Streg d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4" />, titel: returKort(returdage), tekst: `Fortryd købet inden ${dage} dage, efter du har fået varen.` },
    { ikon: <Streg d="M3 6.5h11v9H3zM14 9.5h3.6l3.4 3.4v2.6h-7M6.5 18.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5zM17 18.5a1.75 1.75 0 1 0 0-3.5 1.75 1.75 0 0 0 0 3.5z" />, titel: "Gratis levering", tekst: `${leveranstid[0].toUpperCase()}${leveranstid.slice(1)}, fra et lager i EU uden told.` },
    { ikon: <Laas bredde={16} />, titel: "Sikker betaling", tekst: `${mobilnavn()}, kort eller Klarna, krypteret hos Stripe.` },
  ];
  return (
    <div className={s.fortroende}>
      <ul className={s.fortroendeLista}>
        {punkter.map((p) => (
          <li key={p.titel}>
            <span className={s.fortroendeIkon}>{p.ikon}</span>
            <span>
              <strong>{p.titel}</strong>
              {daTekst(p.tekst)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
