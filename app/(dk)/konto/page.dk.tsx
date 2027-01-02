// Min konto: login, niveauet og ordrerne. Samme udseende som Mina sidor i Sverige: kortet og
// klasserne er de samme (app/konto/medlemskort.tsx og konto.module.css).
import Image from "next/image";
import Link from "next/link";
import s from "../../konto/konto.module.css";
import { Medlemskort } from "../../konto/medlemskort";
import { KoebIgen } from "../../../components/dk/koeb-igen";
import { KontoLogin, LogUd } from "../../../components/dk/konto-login";
import { Ikon, Svg } from "../../../components/kundservice-ikoner";
import { NamnText } from "../../../components/namn-text";
import { bildAdress } from "../../../lib/dk/billede";
import type { Ordre, Ordrestatus } from "../../../lib/dk/kasse/flow";
import { minKonto, session } from "../../../lib/dk/konto-deps";
import { REGLER_DK } from "../../../lib/dk/niveau";
import { kr } from "../../../lib/dk/pris";
import { daNod } from "../../../lib/dk/tekst-nod";
import { maskeradEpost } from "../../../lib/medlem/inloggning";
import { dagTillDatum, type Nivalage } from "../../../lib/medlem/niva";

export const dynamic = "force-dynamic";
export const metadata = { title: "Min konto", robots: { index: false, follow: true }, referrer: "no-referrer" as const };

const STATUS: Record<Ordrestatus, { tekst: string; tone?: "ok" | "varning" }> = {
  paabegyndt: { tekst: "Påbegyndt" },
  afbrudt: { tekst: "Afbrudt" },
  reserveret: { tekst: "Vi gør den klar" },
  trukket: { tekst: "Sendt", tone: "ok" },
  annulleret: { tekst: "Annulleret", tone: "varning" },
  udloebet: { tekst: "Reservationen er udløbet", tone: "varning" },
};
/** Niveauernes farver, i niveauernes rækkefølge (lib/medlem/niva-nyckel.ts). */
const FARVER = ["brons", "silver", "guld", "platina", "diamant", "vip"];
const nummer = (navn: string) => REGLER_DK.nivaer.findIndex((x) => x.namn === navn);

const dato = (iso: string) => new Intl.DateTimeFormat("da-DK", { dateStyle: "long", timeZone: "Europe/Copenhagen" }).format(new Date(iso));
const dag = (d: number) => dato(`${dagTillDatum(d)}T12:00:00Z`);
const kroner = (oere: number) => kr(oere / 100);

export default async function Konto({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [inde, { t }] = await Promise.all([session(), searchParams]);
  if (!inde)
    return daNod(
      <section className="dk-konto">
        <div className={`container ${s.ram}`}>
          <div className={s.inloggYta}>
            <div>
              <div className="eyebrow">Fyndplats medlem</div>
              <h1 className={`${s.rubrik} ${s.display}`}>Log ind eller bliv medlem</h1>
              <p className={s.ingress}>Du logger ind med en kode, vi sender på e-mail, uden adgangskode. Det, du har købt med samme adresse det sidste år, tæller med. Det er gratis.</p>
              <KontoLogin token={typeof t === "string" ? t : undefined} />
            </div>
            <aside className={s.formaner} aria-label="Det får du som medlem">
              <div className={s.kortfacka} aria-hidden="true">
                {["Sølv", "Guld", "VIP"].map((navn) => (
                  <div key={navn} className={s.fackaKort}>
                    <Medlemskort niva={navn} nyckel={FARVER[nummer(navn)]} liten id={`mk-${navn}`} />
                  </div>
                ))}
              </div>
              <ul className={s.formanLista}>
                <li>
                  <strong>Dine ordrer</strong> samlet ét sted, så du kan følge pakken.
                </li>
                <li>
                  <strong>Medlemspris</strong> på de fleste varer, når du har handlet for 1.500 kr. på et år.
                </li>
                <li>
                  <strong>Køb igen</strong> med ét tryk fra en tidligere ordre.
                </li>
              </ul>
            </aside>
          </div>
          {Niveauer({})}
        </div>
      </section>,
    );
  const { ordrer, niveau } = await minKonto(inde.email);
  const adresse = maskeradEpost(inde.email);
  return daNod(
    <section className="dk-konto">
      <div className={`container ${s.ram}`}>
        <div className={s.portal}>
          <div className={s.huvud}>
            <div>
              <div className="eyebrow">Fyndplats medlem</div>
              <h1 className={s.rubrik}>Min konto</h1>
              <p className={s.vem}>Logget ind som {adresse}</p>
            </div>
            <LogUd />
          </div>
          <div className={s.topp}>
            <section aria-label="Dit medlemskort" className={s.kortyta}>
              <Medlemskort niva={niveau.niva.namn} nyckel={FARVER[nummer(niveau.niva.namn)]} rad1={adresse} />
            </section>
            {Handlet({ n: niveau })}
          </div>
          <h2 className={s.underrubrik}>Mine ordrer</h2>
          {ordrer.length === 0 ? (
            <div className={`${s.kort} ${s.tomt}`}>
              <p className={s.tomRubrik}>Ingen ordrer endnu</p>
              <p className={s.tom}>Ordrer, du lægger med {adresse}, står her. Har du handlet med en anden e-mail, så log ind med den.</p>
            </div>
          ) : (
            <ul className={s.ordrar}>{ordrer.map((o) => Ordrekort({ o }))}</ul>
          )}
          {Niveauer({ nu: nummer(niveau.niva.namn) })}
          <p className={s.hjalp}>
            Vil du have din konto slettet, så skriv til os på <Link href="/kundeservice">kundeservice</Link>. Ordrerne skal vi gemme efter bogføringsloven.
          </p>
        </div>
      </div>
    </section>,
  );
}

/** Det seneste år i kroner, og hvor langt der er til næste niveau. */
function Handlet({ n }: { n: Nivalage }) {
  const fra = n.niva.franOre;
  const procent = n.nasta ? Math.round(Math.min(1, Math.max(0, (n.kOre - fra) / Math.max(1, n.nasta.niva.franOre - fra))) * 100) : 100;
  return (
    <section className={`${s.kort} ${s.summakort}`} aria-labelledby="dit-beloeb">
      <p className={s.liten_etikett} id="dit-beloeb">
        Handlet de sidste 365 dage
      </p>
      <p className={s.summa}>{kroner(n.kOre)}</p>
      {n.nasta ? (
        <>
          <div className={s.stapel} role="progressbar" aria-label={`På vej til ${n.nasta.niva.namn}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={procent}>
            <div className={s.stapelFyllning} style={{ width: `${Math.max(procent, 3)}%` }} />
          </div>
          <div className={s.stapelEtiketter}>
            <span>
              {n.niva.namn} · {kroner(fra)}
            </span>
            <span>
              {n.nasta.niva.namn} · {kroner(n.nasta.niva.franOre)}
            </span>
          </div>
          <p className={s.kvarStor}>
            <strong>{kroner(n.nasta.kvarOre)}</strong> til {n.nasta.niva.namn}
          </p>
        </>
      ) : (
        <p className={s.kvarStor}>Du har det højeste niveau. Tak, fordi du handler hos os.</p>
      )}
      {n.sankning && (
        <p className={s.not}>
          Handler du ikke mere, bliver du {n.sankning.niva.namn} den {dag(n.sankning.dag)}.
        </p>
      )}
      <p className={s.snart} data-pa={n.niva.rabattProcent > 0 ? "" : undefined}>
        <span className={s.snartPrick} aria-hidden="true" />
        {n.niva.rabattProcent > 0 ? `Du får ${n.niva.rabattProcent} % medlemsrabat på de fleste varer.` : `Du får medlemspris fra niveau ${REGLER_DK.nivaer[1].namn}.`}
      </p>
    </section>
  );
}

function Ordrekort({ o }: { o: Ordre }) {
  const billeder = o.linjer.flatMap((l) => l.billede ?? []).slice(0, 3);
  const [foerste, ...resten] = o.linjer;
  const mere = [foerste.antal > 1 ? `${foerste.antal} stk.` : "", resten.length ? `og ${resten.length} ${resten.length === 1 ? "vare" : "varer"} mere` : ""].filter(Boolean).join(" · ");
  const { tekst, tone } = STATUS[o.status];
  return (
    <li key={o._id} className={s.order}>
      <div className={s.orderBilder} data-antal={billeder.length || 1}>
        {billeder.length ? (
          billeder.map((b, i) => <Image key={i} src={bildAdress({ id: b })} alt="" width={64} height={64} className={s.orderBild} />)
        ) : (
          <span className={s.orderIkon}>
            <Svg d={Ikon.paket} />
          </span>
        )}
      </div>
      <div className={s.orderInfo}>
        <div className={s.orderRad}>
          <span className={s.orderNr}>Ordre {o._id}</span>
          <span className={s.orderSumma}>{kroner(o.sumOre)}</span>
        </div>
        <div className={s.orderRad2}>
          <span>{dato(o.oprettet)}</span>
          <span className={s.chip} data-ton={tone}>
            {tekst}
          </span>
        </div>
        <p className={s.orderVaror}>
          <span className={s.orderVaraNamn}>
            <NamnText text={foerste.navn} />
          </span>
          {mere && <span className={s.orderVaraFler}>{mere}</span>}
        </p>
        <div className={s.orderKnappar}>
          <Link className={s.sparknapp} href={`/ordre?o=${o._id}&k=${o.noegle}`} prefetch={false} aria-label={`Se ordren ${o._id}`}>
            Se ordren
          </Link>
          <KoebIgen klasse={s.kopIgen} linjer={o.linjer.map((l) => ({ v: l.v, t: l.t, n: l.antal }))} navn={o._id} />
        </div>
      </div>
    </li>
  );
}

function Niveauer({ nu = -1 }: { nu?: number }) {
  return (
    <>
      <h2 className={s.underrubrik}>Sådan virker medlemskabet</h2>
      <p>Alle, der logger ind, er medlem. Vi lægger sammen, hvad du har betalt for varer de sidste 365 dage, og niveauet følger med af sig selv. Penge, du får tilbage, tæller ikke med.</p>
      <ol className={s.stege}>
        {REGLER_DK.nivaer.map((x, i) => (
          <li key={x.namn} className={s.steg} data-niva={FARVER[i]} data-tillstand={i < nu ? "uppnadd" : i === nu ? "din" : "kommande"} aria-current={i === nu ? "true" : undefined}>
            <span className={s.medalj} aria-hidden="true" />
            <span className={s.stegNamn}>
              {x.namn}
              {i === nu && <span className={s.dinNiva}>Dit niveau</span>}
            </span>
            <span className={s.stegFran}>{x.franOre ? `Fra ${kroner(x.franOre)}` : "Alle medlemmer"}</span>
            <span className={s.stegRabatt}>{x.rabattProcent ? `${x.rabattProcent} % medlemsrabat` : "Her begynder du"}</span>
          </li>
        ))}
      </ol>
      <p className={s.not}>Rabatten gælder ikke tilbud, og på enkelte varer kan den være lavere. Prisen står altid på varen, før du køber.</p>
    </>
  );
}
