// Min konto: login, ordrerne og medlemsniveauet.
import Link from "next/link";
import { KoebIgen } from "../../../components/dk/koeb-igen";
import { KontoLogin, LogUd } from "../../../components/dk/konto-login";
import type { Ordrestatus } from "../../../lib/dk/kasse/flow";
import { minKonto, session } from "../../../lib/dk/konto-deps";
import { REGLER_DK } from "../../../lib/dk/niveau";
import { kr } from "../../../lib/dk/pris";
import { dagTillDatum } from "../../../lib/medlem/niva";
import { daNod } from "../../../lib/dk/tekst-nod";
import { Broedkrummer } from "../../../components/dk/broedkrummer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Min konto", robots: { index: false, follow: true }, referrer: "no-referrer" as const };

const STATUS: Record<Ordrestatus, string> = {
  paabegyndt: "Påbegyndt",
  afbrudt: "Afbrudt",
  reserveret: "Vi gør den klar",
  trukket: "Sendt",
  annulleret: "Annulleret",
  udloebet: "Reservationen er udløbet",
};
const dato = (iso: string) => new Intl.DateTimeFormat("da-DK", { dateStyle: "long", timeZone: "Europe/Copenhagen" }).format(new Date(iso));

export default async function Konto({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [s, { t }] = await Promise.all([session(), searchParams]);
  if (!s)
    return daNod(
      <section className="dk-side">
        <div className="container dk-smal">
          <Broedkrummer led={[{ navn: "Min konto" }]} />
          <h1 className="dk-h1">Min konto</h1>
          <p className="dk-led">Se dine ordrer, følg pakken, og få medlemspris, når du har handlet for 1.500 kr. på et år. Det er gratis.</p>
          <KontoLogin token={typeof t === "string" ? t : undefined} />
          <Niveauer />
        </div>
      </section>
    );
  const { ordrer, niveau: n } = await minKonto(s.email);
  return daNod(
    <section className="dk-side">
      <div className="container dk-smal dk-konto">
        <Broedkrummer led={[{ navn: "Min konto" }]} />
        <h1 className="dk-h1">Min konto</h1>
        <p>
          Du er logget ind som <strong>{s.email}</strong>. <LogUd />
        </p>
        <div className="callout">
          <p>
            <strong>Medlem på niveau {n.niva.namn}</strong>
            <br />
            {n.niva.rabattProcent > 0 ? `Du får ${n.niva.rabattProcent} % medlemsrabat på de fleste varer.` : "Du får medlemspris fra niveau Sølv."}
          </p>
          <p>
            Du har handlet for {kr(n.kOre / 100)} de sidste 365 dage.
            {n.nasta && ` Der mangler ${kr(n.nasta.kvarOre / 100)} til ${n.nasta.niva.namn}.`}
          </p>
          {n.sankning && (
            <p>
              Handler du ikke mere, bliver du {n.sankning.niva.namn} den {dato(`${dagTillDatum(n.sankning.dag)}T12:00:00Z`)}.
            </p>
          )}
        </div>
        <h2>Mine ordrer</h2>
        {ordrer.length === 0 ? (
          <p>Vi fandt ingen ordrer på adressen. Har du handlet med en anden e-mail, så log ind med den.</p>
        ) : (
          <ul className="dk-kontoordrer">
            {ordrer.map((o) => (
              <li key={o._id}>
                <Link href={`/ordre?o=${o._id}&k=${o.noegle}`} prefetch={false}>
                  Ordre {o._id}
                </Link>
                <span>
                  {dato(o.oprettet)} · {kr(o.sumOre / 100)} · {STATUS[o.status]}
                </span>
                <span className="dk-kontoordrer-varer">{o.linjer.map((l) => (l.antal > 1 ? `${l.antal} × ${l.navn}` : l.navn)).join(", ")}</span>
                <KoebIgen linjer={o.linjer.map((l) => ({ v: l.v, t: l.t, n: l.antal }))} navn={o._id} />
              </li>
            ))}
          </ul>
        )}
        <Niveauer nu={n.niva.namn} />
        <p className="dk-kontoslet">
          Vil du have din konto slettet, så skriv til os på <Link href="/kundeservice">kundeservice</Link>. Ordrerne skal vi gemme efter bogføringsloven.
        </p>
      </div>
    </section>
  );
}

function Niveauer({ nu }: { nu?: string }) {
  return daNod(
    <>
      <h2>Sådan virker medlemskabet</h2>
      <p>Alle, der logger ind, er medlem. Vi lægger sammen, hvad du har betalt for varer de sidste 365 dage, og niveauet følger med af sig selv. Penge, du får tilbage, tæller ikke med.</p>
      <table className="dk-niveauer">
        <thead>
          <tr>
            <th scope="col">Niveau</th>
            <th scope="col">Handlet på et år</th>
            <th scope="col">Medlemsrabat</th>
          </tr>
        </thead>
        <tbody>
          {REGLER_DK.nivaer.map((x) => (
            <tr key={x.namn} aria-current={x.namn === nu ? "true" : undefined}>
              <th scope="row">{x.namn}</th>
              <td>{x.franOre ? `fra ${kr(x.franOre / 100)}` : "alle"}</td>
              <td>{x.rabattProcent ? `${x.rabattProcent} %` : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Rabatten gælder ikke tilbud, og på enkelte varer kan den være lavere. Prisen står altid på varen, før du køber.</p>
    </>
  );
}
