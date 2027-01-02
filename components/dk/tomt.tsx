// Når en side ikke har noget at vise: hvad der mangler, og vejen videre. Samme udseende som
// den tomme kurv i skuffen.
import Link from "next/link";

export function Tomt({ ikon, titel, children, href = "/kategorier", knap = "Se alle kategorier" }: { ikon: React.ReactNode; titel: string; children: React.ReactNode; href?: string; knap?: string }) {
  return (
    <div className="lada-tom dk-tomt-side">
      <span className="lada-tom-ikon" aria-hidden="true">
        {ikon}
      </span>
      <strong className="lada-tom-rubrik">{titel}</strong>
      <p>{children}</p>
      <Link className="lada-tom-knapp" href={href}>
        {knap}
      </Link>
    </div>
  );
}
