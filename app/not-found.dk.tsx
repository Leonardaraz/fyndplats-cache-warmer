import Link from "next/link";
import { Kategoribillede } from "../components/dk/kategoribillede";
import { hamtaKatalog } from "../lib/dk/data";
import { menyAv } from "../lib/dk/menu";
import { daNod } from "../lib/dk/tekst-nod";

export const metadata = { title: "Siden findes ikke" };

/** Afdelingerne kommer fra samme katalog som sidehovedet, som allerede er læst. */
export default async function Ikkefundet() {
  const afdelinger = menyAv(await hamtaKatalog());
  return daNod(
    <div className="container nf-wrap">
      <div className="nf">
        <div className="nf-num">404</div>
        <h1 className="nf-title">Siden findes ikke</h1>
        <p className="nf-text">Adressen er forkert, eller varen er taget af siden. Brug søgefeltet, eller vælg en afdeling herunder.</p>
        <div className="nf-actions">
          <Link className="btn btn-primary" href="/">
            Til forsiden
          </Link>
          <Link className="btn btn-ghost" href="/kategorier" prefetch={false}>
            Se alle kategorier
          </Link>
        </div>
        {afdelinger.length > 0 && (
          <div className="nf-cats">
            <div className="nf-cats-label">Afdelinger</div>
            <div className="nf-cats-row">
              {afdelinger.map((a) => (
                <Link key={a.adresse} href={`/kategori/${a.adresse}`} prefetch={false}>
                  <Kategoribillede id={a.adresse} />
                  {a.navn}
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
