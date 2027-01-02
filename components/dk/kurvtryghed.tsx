// Levering, returret og betaling lige under knappen til kassen. Samme rækker som i den svenske kurv.
import Link from "next/link";
import { returKort } from "../../lib/dk/retur";
import { daTekst } from "../../lib/dk/tekst";
import { Betalingsmaerker } from "./betalingsmaerker";

export interface Tryghed {
  leveranstid: string;
  returdage: number;
}

export const Kurvtryghed = ({ leveranstid, returdage }: Tryghed) => (
  <>
    <ul className="drawer-trygg">
      <li>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 7h11v8H3zM14 10h4l3 3v2h-7z" />
          <circle cx="7" cy="17" r="1.7" />
          <circle cx="17.5" cy="17" r="1.7" />
        </svg>
        <span>
          Levering på <b>{daTekst(leveranstid)}</b>
        </span>
      </li>
      <li>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
        </svg>
        <span>{returKort(returdage)}</span>
      </li>
    </ul>
    <Betalingsmaerker />
    <p className="drawer-eu">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
        <path d="M20 7.8 12 3.4 4 7.8v8.4l8 4.4 8-4.4V7.8zM4 7.8l8 4.4 8-4.4M12 12.2v8.4" />
      </svg>
      <Link href="/levering" prefetch={false}>
        Sendt fra et lager i EU, så du betaler ingen told
      </Link>
    </p>
  </>
);
