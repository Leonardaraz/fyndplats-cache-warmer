// Samme udseende som /omoss i Sverige (klasserne om-… i app/globals.css). Alle tal er
// butikkens egne, og virksomhedens oplysninger kommer fra lib/land.ts.

import Image from "next/image";
import Link from "next/link";
import { Schema } from "../../../components/dk/broedkrummer";
import { tekstMeta } from "../../../components/dk/side";
import { antalVarer, tal } from "../../../lib/dk/antal";
import { mobilnavn } from "../../../lib/dk/betalsaet";
import { bildAdress } from "../../../lib/dk/billede";
import { adresselinje, bolag } from "../../../lib/dk/butik";
import { hamtaInstallningar, hamtaKatalog } from "../../../lib/dk/data";
import { afdelingsbillede } from "../../../lib/dk/katalog";
import { LOVENS_DAGE, returOpsummering } from "../../../lib/dk/retur";
import { broedkrummer, virksomhed } from "../../../lib/dk/seo";
import { daNod } from "../../../lib/dk/tekst-nod";
import { pressFor } from "../../../lib/press";

export const revalidate = 86400;
export const generateMetadata = tekstMeta("/om-os", "Om os", "Fyndplats sælger møbler, drivhuse, værktøj og udstyr til hjem, have og bil. Læs, hvem der står bag, og hvordan du får fat i os.");

/** 9.637 → "9.600+". Nedad, så tallet aldrig lover for meget. */
const rundt = (n: number) => (n < 100 ? tal(n) : `${tal(Math.floor(n / 100) * 100)}+`);

const Ikon = ({ d }: { d: string }) => (
  <span className="om-ikon">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  </span>
);

const DATO = new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function OmOs() {
  const [butik, inst] = await Promise.all([hamtaKatalog(), hamtaInstallningar()]);
  const b = bolag();
  const antal = (id: string) => butik.listor.get(id)?.length ?? 0;
  const afdelinger = butik.avdelningar.filter((a) => antal(a._id) > 0);
  const top = afdelinger[0] && afdelingsbillede(butik, afdelinger[0]._id);
  const betaling = `${mobilnavn()}, kort, Apple Pay, Google Pay eller Klarna`;
  const varer = rundt(butik.kort.size);
  const loefter = [
    { d: "M12 2l8 4v6c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-4ZM9 12l2 2 4-4", titel: "Du betaler, når varen er sendt", tekst: `Betal med ${betaling}. Vi reserverer beløbet og trækker det først, når hele ordren er på vej.`, href: "/handelsbetingelser", link: "Handelsbetingelser" },
    { d: "M9 14L4 9l5-5M4 9h11a5 5 0 0 1 5 5v1", titel: "Du kan fortryde", tekst: `${returOpsummering(inst.returdage)} Du betaler selv for at sende varen tilbage.`, href: "/returnering", link: "Fortrydelse og returnering" },
    { d: "M3 7h11v8H3zM14 10h4l3 3v2h-7zM7 18.7a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4ZM17.5 18.7a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4Z", titel: "Gratis levering", tekst: `Leveringen er med i prisen på alle varer og tager normalt ${inst.leveranstid}. Du får et nummer, så du kan følge pakken.`, href: "/levering", link: "Levering" },
    { d: "M4 13v-1a8 8 0 0 1 16 0v1M4 13h3v6H5a1 1 0 0 1-1-1v-5ZM20 13h-3v6h2a1 1 0 0 0 1-1v-5ZM17 19c0 1.5-2 2.5-5 2.5", titel: "Skriv til os på dansk", tekst: "Vi svarer normalt inden for 1–2 hverdage. Skriv dit ordrenummer, hvis du har et.", href: "/kundeservice", link: "Kundeservice" },
  ];
  const spoergsmaal: [string, string][] = [
    ["Hvem sælger varerne?", `${b.namn}, et svensk selskab. Fyndplats har solgt på nettet siden 2021. Du køber direkte af os, og det er os, du skriver til, hvis noget er galt.`],
    ["Hvor bliver varerne sendt fra?", "Fra lagre i EU hos vores leverandører. Derfor kommer der hverken told eller importgebyr oveni."],
    ["Har I en fysisk butik?", "Nej, vi er kun på nettet. Vores adresse i Sverige er ikke et lager, og du kan ikke hente eller aflevere varer der."],
    ["Leverer I til hele Danmark?", "Ja, undtagen til Bornholm, Grønland og Færøerne. Kassen siger til, før du betaler."],
  ];
  return daNod(
    <>
      <Schema data={virksomhed()} />
      <Schema data={broedkrummer([{ navn: "Om os" }])} />
      <section className="om-hero">
        <div className="container om-hero-grid">
          <div className="om-hero-text">
            <div className="eyebrow">Om Fyndplats</div>
            <h1>Gode fund, uden at tage chancer</h1>
            <p className="om-lede">Fyndplats er en webshop med møbler, værktøj, ting til haven og udstyr til bil, kæledyr og fritid. Prisen, du ser, er i danske kroner med moms og levering.</p>
            <div className="om-cta">
              <Link className="btn btn-primary" href="/kategorier">
                Se alle kategorier
              </Link>
              <Link className="btn btn-ghost" href="/kundeservice">
                Skriv til os
              </Link>
            </div>
          </div>
          {top && (
            <div className="om-hero-bild">
              <Image src={bildAdress(top)} alt="" fill sizes="(max-width:900px) 100vw, 540px" preload />
            </div>
          )}
        </div>
      </section>
      <section className="om-fakta" aria-label="Fyndplats i tal">
        <div className="container om-fakta-grid">
          {[
            ["2021", "Begyndte i Sverige"],
            [varer, "Varer i butikken"],
            ["0 kr.", "Levering på alle varer"],
            [`${Math.max(LOVENS_DAGE, inst.returdage)} dage`, "Til at fortryde eller returnere"],
          ].map(([stort, tekst]) => (
            <div className="om-fakta-kort" key={tekst}>
              <b>{stort}</b>
              <span>{tekst}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="om-sektion">
        <div className="container om-ide">
          <div>
            <div className="eyebrow">Vores idé</div>
            <h2>Du skal vide, hvad du får</h2>
          </div>
          <div className="om-ide-text">
            <p>Det skal være nemt at finde gode ting til hjemmet på nettet. Et godt fund er en vare, der er præcis det, du troede, du købte.</p>
            <div className="om-ide-punkter">
              <div>
                <Ikon d="M5 4h14v16H5zM8.5 8.5h7M8.5 12h7M8.5 15.5h4" />
                <div>
                  <h3>Mål og materialer ved hver vare</h3>
                  <p>Vi skriver, hvor stor varen er, hvad den er lavet af, og hvad der følger med. Så kan du se, om den passer hos dig, før du bestiller.</p>
                </div>
              </div>
              <div>
                <Ikon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM3.5 9h17M3.5 15h17M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9M12 3c-2.5 2.6-3.7 5.6-3.7 9s1.2 6.4 3.7 9" />
                <div>
                  <h3>Sendt fra et lager i EU</h3>
                  <p>Alle varer bliver sendt fra et lager i EU. Derfor betaler du ikke told eller importgebyr.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="om-sektion om-press">
        <div className="container">
          <div className="om-rubrikrad">
            <div>
              <div className="eyebrow">I pressen</div>
              <h2>Læs om Fyndplats</h2>
            </div>
          </div>
          <ul className="om-press-grid">
            {pressFor("da").map((p) => (
              <li key={p.url}>
                <a className="om-press-kort" href={p.url} target="_blank" rel="noopener">
                  <span className="om-press-tidning">{p.tidning}</span>
                  <span className="om-press-rubrik" lang={p.sprak}>
                    {p.rubrik.replace(/-/g, "-\u2060")}
                  </span>
                  <span className="om-press-fot">
                    <time dateTime={p.datum}>{DATO.format(new Date(p.datum))}</time>
                    {p.sprak === "sv" && <span>· på svensk</span>}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
      {afdelinger.length > 0 && (
        <section className="om-sektion om-sortiment">
          <div className="container">
            <div className="om-rubrikrad">
              <div>
                <div className="eyebrow">Sortimentet</div>
                <h2>Fra sofaen til haven</h2>
              </div>
              <Link className="btn-quiet" href="/kategorier" prefetch={false}>
                Se alle kategorier
              </Link>
            </div>
            <div className="om-kat-grid">
              {afdelinger.map((a) => {
                const billede = afdelingsbillede(butik, a._id);
                return (
                  <Link className="om-kat" key={a._id} href={`/kategori/${a._id}`} prefetch={false}>
                    <span className="om-kat-bild">{billede && <Image src={bildAdress(billede)} alt="" fill sizes="(max-width:640px) 50vw, (max-width:1100px) 33vw, 280px" />}</span>
                    <span className="om-kat-namn">{a.namn}</span>
                    <span className="om-kat-antal">{antalVarer(antal(a._id))}</span>
                  </Link>
                );
              })}
              {/* Fylder den sidste række, hvor mange afdelinger der end er (app/globals.css, --s). */}
              <Link className="om-kat om-kat-alla" href="/kategorier" prefetch={false}>
                <span className="om-kat-bild">
                  <span className="om-kat-tal">{tal(butik.kort.size)}</span>
                  <span>varer i alle afdelinger</span>
                </span>
                <span className="om-kat-namn">Hele sortimentet</span>
                <span className="om-kat-antal">
                  Se alle kategorier <span aria-hidden="true">→</span>
                </span>
              </Link>
            </div>
          </div>
        </section>
      )}
      <section className="om-sektion om-loften">
        <div className="container">
          <div className="om-rubrikrad">
            <div>
              <div className="eyebrow">Sådan handler du hos os</div>
              <h2>Trygt fra bestilling til levering</h2>
            </div>
          </div>
          <div className="om-loften-grid">
            {loefter.map((l) => (
              <div className="om-lofte" key={l.titel}>
                <Ikon d={l.d} />
                <h3>{l.titel}</h3>
                <p>{l.tekst}</p>
                <Link className="btn-quiet" href={l.href} prefetch={false}>
                  {l.link}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="om-sektion om-fragor-sek">
        <div className="container om-fragor-grid">
          <div>
            <div className="eyebrow">Spørgsmål</div>
            <h2>Spørgsmål om Fyndplats</h2>
            <p>
              Flere svar står under <Link href="/kundeservice">Kundeservice</Link>.
            </p>
          </div>
          <div className="om-fragor">
            {spoergsmaal.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <section className="om-sektion">
        <div className="container">
          <div className="om-rubrikrad">
            <div>
              <div className="eyebrow">Kontakt</div>
              <h2>Hvem står bag?</h2>
            </div>
          </div>
          <div className="om-kontakt-grid">
            <div className="om-kontakt">
              <h3>Virksomhed</h3>
              <p>
                {b.namn}
                <br />
                {adresselinje() ?? "[adressen mangler]"}
                <br />
                {b.registrering}
                <br />
                {b.moms}
              </p>
            </div>
            <div className="om-kontakt">
              <h3>Kundeservice</h3>
              <p>
                <a href={`mailto:${b.mejl}`}>{b.mejl}</a>
                <br />
                <a href={`tel:${b.telefon.replace(/ /g, "")}`} style={{ whiteSpace: "nowrap" }}>
                  {b.telefon}
                </a>
              </p>
              <p className="om-not">Vi svarer normalt inden for 1–2 hverdage.</p>
            </div>
            <div className="om-kontakt">
              <h3>Godt at vide</h3>
              <ul className="om-lankar">
                {[
                  ["/levering", "Levering"],
                  ["/returnering", "Fortrydelse og returnering"],
                  ["/reklamation", "Reklamation"],
                  ["/handelsbetingelser", "Handelsbetingelser"],
                ].map(([href, navn]) => (
                  <li key={href}>
                    <Link href={href} prefetch={false}>
                      {navn}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
