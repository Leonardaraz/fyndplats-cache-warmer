// Orderns sida: länken i orderbekräftelsen, och dit kunden kommer efter betalningen.
// Nyckeln i länken är hemlig, så sidan visar orderns innehåll men aldrig mejl och telefon.
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { KoebIgen } from "../../../components/dk/koeb-igen";
import { Tak } from "../../../components/dk/tak";
import { SkrivOmtale } from "../../../components/dk/skriv-omtale";
import { egneForOrdre } from "../../../lib/dk/anmeldelse-deps";
import { bildAdress } from "../../../lib/dk/billede";
import { hamtaInstallningar } from "../../../lib/dk/data";
import { kassedeps } from "../../../lib/dk/kasse/deps";
import { ordrebesked } from "../../../lib/dk/kasse/ordrebesked";
import { kr } from "../../../lib/dk/pris";
import { sporingslink } from "../../../lib/dk/sporing";
import { NamnText } from "../../../components/namn-text";
import { daNod } from "../../../lib/dk/tekst-nod";

export const dynamic = "force-dynamic";
export const metadata = { title: "Din ordre", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function Ordreside({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { o: id, k, tak } = await searchParams;
  const [o, inst] = await Promise.all([typeof id === "string" ? kassedeps.hent(id) : null, hamtaInstallningar()]);
  if (!o || o.noegle !== k || !ordrebesked(o, 0)) notFound();
  const wix = o.wixOrdre ? await kassedeps.wixHent(o.wixOrdre).catch(() => null) : null;
  const skrevet = o.status === "trukket" ? await egneForOrdre(o) : new Map();
  const pakker = (wix?.forsendelser ?? []).filter((f) => f.nummer);
  const besked = ordrebesked(o, pakker.length)!;
  if (tak && o.status === "reserveret") return daNod(Tak({ o, leveranstid: o.leveranstid || inst.leveranstid, titel: besked.titel, tekst: besked.tekst }));
  return daNod(
    <section className="dk-side">
      <div className="container dk-smal dk-ordre">
        <h1 className="dk-h1">{tak ? `Tak for din ordre, ${o.kunde.fornavn}!` : `Ordre ${o._id}`}</h1>
        {tak && <p className="dk-led">Vi har sendt ordrebekræftelsen til din e-mail. Se i mappen med uønsket post, hvis den ikke er kommet om et par minutter.</p>}
        <div className="callout">
          <p>
            <strong>{besked.titel}</strong>
            <br />
            {besked.tekst}
          </p>
          {besked.tilbage.map((t) => (
            <p key={t}>{t}</p>
          ))}
          <p>
            Ordrenummer: <strong>{o._id}</strong>
          </p>
          {o.status === "reserveret" && !pakker.length && <p>Levering normalt {o.leveranstid || inst.leveranstid}. Du får en e-mail, når varen er sendt.</p>}
          {pakker.map((f) => (
            <p key={f.id}>
              {f.transportoer ? `${f.transportoer}: ` : "Pakke: "}
              <a href={sporingslink(f)} target="_blank" rel="noopener noreferrer">
                {f.nummer}
              </a>
            </p>
          ))}
        </div>
        <ul className="dk-kurvrader">
          {o.linjer.map((l) => (
            <li key={`${l.v}${l.t}`} className="li">
              {l.billede ? <Image className="li-img" src={bildAdress({ id: l.billede })} alt="" width={56} height={56} sizes="56px" /> : <span className="li-img" />}
              <div className="li-info">
                <Link className="li-name li-lank" href={`/produkt/${l.adresse}`} prefetch={false}>
                  <NamnText text={l.navn} />
                </Link>
                {l.val.length > 0 && <div className="li-val">{l.val.join(", ")}</div>}
                <div className="li-meta">
                  {l.antal} × {kr(l.prisOre / 100)}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <dl className="drawer-sum">
          <div>
            <dt>Levering</dt>
            <dd className="fri">Gratis</dd>
          </div>
          <div className="tot">
            <dt>
              I alt<small>inkl. moms</small>
            </dt>
            <dd>{kr(o.sumOre / 100)}</dd>
          </div>
        </dl>
        {!tak && (
          <div className="dk-knapper">
            <KoebIgen linjer={o.linjer.map((l) => ({ v: l.v, t: l.t, n: l.antal }))} />
          </div>
        )}
        {o.status === "trukket" && (
          <>
            <h2>Hvad synes du om varen?</h2>
            <p>Din omtale hjælper andre med at vælge.</p>
            <div className="dk-omtalevalg">
              {[...new Map(o.linjer.map((l) => [l.v, l] as const)).values()].map((l) => (
                <div key={l.v}>
                  {o.linjer.length > 1 && <p><NamnText text={l.navn} /></p>}
                  <SkrivOmtale o={o._id} k={o.noegle} v={l.v} navn={l.navn} forrige={skrevet.get(l.v)} />
                </div>
              ))}
            </div>
          </>
        )}
        <h2>Leveringsadresse</h2>
        <p>
          {o.kunde.fornavn} {o.kunde.efternavn}
          <br />
          {o.kunde.adresse}
          <br />
          {o.kunde.adresse2 && (
            <>
              {o.kunde.adresse2}
              <br />
            </>
          )}
          {o.kunde.postnr} {o.kunde.by}
        </p>
        <div className="prose dk-ordre-links">
          <p>
            {besked.stoppet ? (
              <>
                Har du spørgsmål om ordren, så skriv til os på <Link href="/kundeservice">kundeservice</Link>.
              </>
            ) : (
              <>
                {besked.kanFortryde && (
                  <>
                    Har du fortrudt? Brug <Link href={`/fortryd-aftale#${o._id}`}>Fortryd aftale</Link>.{" "}
                  </>
                )}
                Er noget skadet, så se <Link href="/reklamation">Reklamation</Link>.
              </>
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
