// Samme opbygning som /kundtjanst i Sverige: emnerne, formularen, svarene og virksomheden.
import Link from "next/link";
import s from "../../kundtjanst/kundtjanst.module.css";
import { Schema } from "../../../components/dk/broedkrummer";
import { Fakta, Hoved, tekstMeta } from "../../../components/dk/side";
import { Spoerg } from "../../../components/dk/spoerg";
import { Ikon, Svg } from "../../../components/kundservice-ikoner";
import { Ikon as Vilkaarsikon } from "../../../components/villkor-ikoner";
import { mobilnavn } from "../../../lib/dk/betalsaet";
import { adresselinje, bolag } from "../../../lib/dk/butik";
import { hamtaInstallningar } from "../../../lib/dk/data";
import { returKort } from "../../../lib/dk/retur";
import { broedkrummer, sporgsmaalSchema } from "../../../lib/dk/seo";
import { kundeserviceSpoergsmaal } from "../../../lib/dk/spoergsmaal";
import { daNod } from "../../../lib/dk/tekst-nod";

export const generateMetadata = tekstMeta("/kundeservice", "Kundeservice", "Få svar om levering, betaling, fortrydelse og reklamation hos Fyndplats, og se, hvordan du kontakter os.");

export default async function Kundeservice() {
  const inst = await hamtaInstallningar();
  const fragor = kundeserviceSpoergsmaal(inst);
  const b = bolag();
  const emner: { ikon: React.ReactNode; titel: string; tekst: string; sti: string; link: string }[] = [
    { ikon: Ikon.paket, titel: "Hvor er min pakke?", tekst: "Når varen er sendt, får du en e-mail med et nummer, så du kan følge pakken. Ordren står også på Min konto.", sti: "/konto", link: "Se dine ordrer" },
    { ikon: Ikon.retur, titel: "Returnering", tekst: `${returKort(inst.returdage)}. Se, hvordan du pakker varen, og hvem der betaler fragten.`, sti: "/returnering", link: "Læs om returnering" },
    { ikon: Ikon.angra, titel: "Fortryd et køb", tekst: "Skriv dit ordrenummer, og bekræft. Du får straks en kvittering på e-mail med dato og tidspunkt.", sti: "/fortryd-aftale", link: "Fortryd aftale" },
    { ikon: Vilkaarsikon.verktyg, titel: "Skadet eller forkert vare", tekst: "Det er en reklamation, og så betaler vi fragten. Send os gerne et par billeder.", sti: "/reklamation", link: "Læs om reklamation" },
    { ikon: Ikon.frakt, titel: "Levering", tekst: `Gratis på alle varer, normalt ${inst.leveranstid}. Vi leverer til hele Danmark undtagen Bornholm, Grønland og Færøerne.`, sti: "/levering", link: "Læs om levering" },
    { ikon: Ikon.betalning, titel: "Betaling", tekst: `${mobilnavn()}, kort, Apple Pay, Google Pay eller Klarna. Vi trækker først pengene, når hele ordren er sendt.`, sti: "/handelsbetingelser", link: "Læs betingelserne" },
  ];
  return daNod(
    <>
      <Schema data={broedkrummer([{ navn: "Kundeservice" }])} />
      <Schema data={sporgsmaalSchema(fragor)} />
      {Hoved({
        maerke: "Kundeservice",
        titel: "Hvad kan vi hjælpe med?",
        led: "Her er svar om levering, fortrydelse og betaling. Finder du ikke svaret, så skriv til os på dansk.",
        knapper: [["Skriv til os", "#skriv"], ["Se dine ordrer", "/konto"]],
        kort: (
          <aside className={s.heroKort} aria-label="Kontakt">
            <span className="om-ikon">
              <Svg d={Ikon.service} />
            </span>
            <h2>Kontakt</h2>
            <p>
              <a href={`mailto:${b.mejl}`}>{b.mejl}</a>
              <br />
              <a href={`tel:${b.telefon.replace(/ /g, "")}`} style={{ whiteSpace: "nowrap" }}>
                {b.telefon}
              </a>
            </p>
            <p className={s.heroNot}>Skriv dit ordrenummer, hvis du har et. Er noget skadet, så send et par billeder med.</p>
          </aside>
        ),
      })}
      {Fakta({
        fakta: [
          { tal: "0 kr.", tekst: "Levering på alle varer" },
          { tal: inst.leveranstid, tekst: "Normal leveringstid" },
          { tal: `${inst.returdage} dage`, tekst: "Til at fortryde eller returnere" },
          { tal: "1–2 hverdage", tekst: "Så hurtigt svarer vi normalt" },
        ],
      })}
      <section className="om-sektion">
        <div className="container">
          <div className="om-rubrikrad">
            <div>
              <div className="eyebrow">Emner</div>
              <h2>Vælg det, du har brug for hjælp til</h2>
            </div>
          </div>
          <div className={s.arendeGrid}>
            {emner.map((e) => (
              <div className="om-lofte" key={e.sti}>
                <span className="om-ikon">
                  <Svg d={e.ikon} />
                </span>
                <h3>{e.titel}</h3>
                <p>{e.tekst}</p>
                <Link className="btn-quiet" href={e.sti} prefetch={false}>
                  {e.link}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className={`dk-side dk-hjaelp ${s.merSek}`}>
        <div className="container dk-hjaelp-grid">
          <div className="prose dk-formkort">
            <Spoerg mejl={b.mejl} />
          </div>
          <div className="prose">
            <h2>Spørgsmål og svar</h2>
            <div className="pdp-flikar">
              {fragor.map(([q, a]) => (
                <details key={q} className="pdp-flik">
                  <summary>{q}</summary>
                  <div className="pdp-flik-body">
                    <p>{a}</p>
                  </div>
                </details>
              ))}
            </div>
            <h2>Virksomheden</h2>
            <p>
              {b.namn}, {adresselinje()}
              <br />
              {b.registrering}
              <br />
              {b.moms}
            </p>
            <p>Send ikke returvarer hertil. Du får returadressen på e-mail, når du har skrevet til os.</p>
          </div>
        </div>
      </section>
    </>,
  );
}
