import type { Metadata } from "next";
import "../startsida.css";
import Image from "next/image";
import Link from "next/link";
import { Schema } from "../../components/dk/broedkrummer";
import { Blogkort } from "../../components/dk/blogkort";
import { Kategoribillede } from "../../components/dk/kategoribillede";
import { Nyhedsbrev } from "../../components/dk/nyhedsbrev";
import { Varekort } from "../../components/dk/varekort";
import { antalVarer } from "../../lib/dk/antal";
import { mobilnavn } from "../../lib/dk/betalsaet";
import { bildAdress } from "../../lib/dk/billede";
import { hamtaBlog, hamtaDagensFund, hamtaInstallningar, hamtaKatalog } from "../../lib/dk/data";
import { afdelingsbillede, startsidansVaror, visasForGoogle, type Kort } from "../../lib/dk/katalog";
import { vorTekst } from "../../lib/dk/nyhedsbrev-deps";
import { kr } from "../../lib/dk/pris";
import { returKort } from "../../lib/dk/retur";
import { tillatelser } from "../../lib/dk/lage";
import { sideMeta, virksomhed } from "../../lib/dk/seo";
import { tilbud } from "../../lib/dk/tilbud";
import { daNod } from "../../lib/dk/tekst-nod";

export const revalidate = 86400;

const TITEL = "Fyndplats – møbler, havemøbler, drivhuse og mere";
const BESKRIVELSE = "Møbler, drivhuse, værktøj og udstyr til bil, hund, kat og fritid. Priser i danske kroner, og leveringen er med i prisen.";

export async function generateMetadata(): Promise<Metadata> {
  const { lage } = await hamtaInstallningar();
  return sideMeta({ sti: "/", titel: TITEL, beskrivelse: BESKRIVELSE, lage, helTitel: true, svensk: "/" });
}

const Ikon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export default async function Forside() {
  const [butik, inst, indlaeg, { aktive }] = await Promise.all([hamtaKatalog(), hamtaInstallningar(), hamtaBlog(), hamtaDagensFund()]);
  const fund = aktive.slice(0, 4);
  const guider = indlaeg.slice(0, 4);
  const temaer = [...butik.kategorier.values()].filter((k) => k.samler && visasForGoogle(butik.listor.get(k._id) ?? [])).sort((a, b) => a.ordning - b.ordning);
  const { kop } = tillatelser(inst.lage);
  // En vara ur varje avdelnings första kategorier, så att raden visar bredden.
  const fraAfdeling = (id: string, antal: number): Kort[] => {
    const grene = butik.avdelningar.find((a) => a._id === id)?.kategorier ?? [];
    const lister = grene.map((k) => (butik.listor.get(k._id) ?? []).filter((v) => v.iLager));
    const ud = new Map<string, Kort>();
    for (let r = 0; r < 3 && ud.size < antal; r++) for (const l of lister) if (l[r] && ud.size < antal) ud.set(l[r].id, l[r]);
    return [...ud.values()];
  };
  const paaTilbud = tilbud(butik.kort.values());
  const nedsat = visasForGoogle(paaTilbud) ? paaTilbud.slice(0, 4) : [];
  const afdelinger = butik.avdelningar.filter((a) => (butik.listor.get(a._id)?.length ?? 0) > 0);
  const mosaik = startsidansVaror(butik, inst.startsida, afdelinger.flatMap((a) => fraAfdeling(a._id, 1)), 4);
  const iMosaikken = new Set(mosaik.map((m) => m.id));
  return daNod(
    <div className="hem2">
      <Schema data={virksomhed()} />
      <section className="hero">
        <div className="container">
          <div className="herogrid">
            <div className="heroinner">
              <span className="badge">Gratis levering på alle varer</span>
              <h1>
                Alt til hjem <em>og have</em>
              </h1>
              <p>Møbler, drivhuse og værktøj. Udstyr til bil, hund, kat og fritid. Prisen, du ser, er med moms og levering.</p>
              <div className="btns">
                <Link className="btn btn-primary" href="/kategori/moebler">
                  Se møbler
                </Link>
                <Link className="btn-quiet" href="/kategori/have">
                  Se alt til haven
                </Link>
              </div>
            </div>
            <div className="heromosaic">
              {[0, 1].map((kol) => (
                <div key={kol} className={kol ? "mcol mcol-offset" : "mcol"}>
                  {mosaik
                    .filter((_, i) => i % 2 === kol)
                    .map((k, i) => (
                      <Link key={k.id} className={kol === 0 && i === 0 ? "herotile herotile-stor" : "herotile"} href={`/produkt/${k.adress}`} prefetch={false}>
                        <span className="sr-only">{k.namn} </span>
                        <span className="hbild">{k.bild && <Image src={bildAdress(k.bild)} alt="" fill sizes="(min-width: 881px) 300px, 41vw" priority={i === 0} />}</span>
                        <span className="hinfo">
                          {kol === 0 && i === 0 && <span className="hnamn" aria-hidden="true">{k.namn}</span>}
                          <span className="hrad">
                            <span className="htag">{kr(k.pris)}</span>
                          </span>
                        </span>
                      </Link>
                    ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <div className="usp">
        <div className="container usprow">
          <Link className="uspitem" href="/levering" prefetch={false}>
            <Ikon d="M3 6.5h11v9H3zM14 9.5h3.6L21 13v2.5h-7z" />
            Gratis levering
          </Link>
          <Link className="uspitem" href="/kundeservice" prefetch={false}>
            <Ikon d="M3 6h18v12H3zM3 10h18" />
            {mobilnavn()}, kort og Klarna
          </Link>
          <Link className="uspitem" href="/returnering" prefetch={false}>
            <Ikon d="M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-4" />
            {returKort(inst.returdage)}
          </Link>
          <Link className="uspitem" href="/reklamation" prefetch={false}>
            <Ikon d="M12 3l7 3v5.5c0 4.3-2.9 7.7-7 9.5-4.1-1.8-7-5.2-7-9.5V6z" />2 års reklamationsret
          </Link>
        </div>
      </div>
      <section className="homecat-sec" id="kategorier">
        <div className="container">
          <div className="h2rad">
            <h2>Find det, du mangler</h2>
            <Link className="h2lank" href="/kategorier" prefetch={false}>
              Se alle<span className="sr-only"> kategorier</span> <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="katrad">
            {afdelinger.map((a) => {
              const b = afdelingsbillede(butik, a._id, iMosaikken);
              return (
                <Link key={a._id} className="kat" href={`/kategori/${a._id}`} prefetch={false}>
                  <span className="kat-bild">{b && <Image src={bildAdress(b)} alt="" fill sizes="(min-width: 900px) 280px, 148px" loading="lazy" />}</span>
                  <span className="kat-text">
                    <span className="kat-namn">{a.namn}</span>
                    <span className="kat-antal">{antalVarer(butik.listor.get(a._id)!.length)}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>
      {fund.length === 4 && (
        <section className="sec dk-raekke">
          <div className="container">
            <div className="h2rad">
              <h2>Dagens fund</h2>
              <Link className="h2lank" href="/dagens-fund" prefetch={false}>
                Se alle <span aria-hidden="true">→</span>
              </Link>
            </div>
            <p className="dk-fund">Prisen falder hver time, til nogen køber.</p>
            <div className="prodgrid listgrid">
              {fund.map(({ kort }) => (
                <Varekort key={kort.id} k={kort} />
              ))}
            </div>
          </div>
        </section>
      )}
      {nedsat.length === 4 && (
        <section className="sec dk-raekke">
          <div className="container">
            <div className="h2rad">
              <h2>Sat ned lige nu</h2>
              <Link className="h2lank" href="/tilbud" prefetch={false}>
                Se alle <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="prodgrid listgrid">
              {nedsat.map((k) => (
                <Varekort key={k.id} k={k} />
              ))}
            </div>
          </div>
        </section>
      )}
      {afdelinger.map((a) => {
        const varer = fraAfdeling(a._id, 4);
        return (
          varer.length === 4 && (
            <section key={a._id} className="sec dk-raekke">
              <div className="container">
                <div className="h2rad">
                  <h2>{a.namn}</h2>
                  <Link className="h2lank" href={`/kategori/${a._id}`} prefetch={false}>
                    Se alle <span aria-hidden="true">→</span>
                  </Link>
                </div>
                <div className="prodgrid listgrid">
                  {varer.map((k) => (
                    <Varekort key={k.id} k={k} />
                  ))}
                </div>
              </div>
            </section>
          )
        );
      })}
      {temaer.length > 0 && (
        <section className="sec dk-temaer">
          <div className="container">
            <div className="h2rad">
              <h2>Find efter behov</h2>
            </div>
            <nav className="dk-prislinks" aria-label="Find efter behov">
              {temaer.map((t) => (
                <Link key={t._id} href={`/kategori/${t._id}`} prefetch={false}>
                  <Kategoribillede id={t._id} />
                  {t.namn}
                </Link>
              ))}
            </nav>
          </div>
        </section>
      )}
      {guider.length === 4 && (
        <section className="sec dk-blog">
          <div className="container">
            <div className="h2rad">
              <h2>Guider og gode råd</h2>
              <Link className="h2lank" href="/blog" prefetch={false}>
                Se alle <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="prodgrid dk-guider">
              {guider.map((p) => (
                <Blogkort key={p.slug} p={p} />
              ))}
            </div>
          </div>
        </section>
      )}
      {!kop && (
        <section className="sec">
          <div className="container dk-aabner-boks">
            <h2>Vi åbner {inst.oppnar}</h2>
            <p>Se dig omkring allerede nu. Du kan handle, når butikken åbner.</p>
          </div>
        </section>
      )}
      <section className="sec dk-nyhedsektion">
        <div className="container">
          <Nyhedsbrev samtykke={vorTekst()} sted="forside" />
        </div>
      </section>
    </div>
  );
}
