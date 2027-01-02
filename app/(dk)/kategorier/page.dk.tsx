// Hele sortimentet på én side. Samme udseende som /butik i Sverige (app/butik/butik.css).

import type { Metadata } from "next";
import "../../butik/butik.css";
import Image from "next/image";
import Link from "next/link";
import { Broedkrummer } from "../../../components/dk/broedkrummer";
import { Kategoribillede } from "../../../components/dk/kategoribillede";
import { antalKategorier, antalVarer, tal } from "../../../lib/dk/antal";
import { bildAdress } from "../../../lib/dk/billede";
import { hamtaDagensFund, hamtaInstallningar, hamtaKatalog } from "../../../lib/dk/data";
import { afdelingsbillede, visasForGoogle, type Kategorirad } from "../../../lib/dk/katalog";
import { returKort } from "../../../lib/dk/retur";
import { sideMeta } from "../../../lib/dk/seo";
import { tilbud } from "../../../lib/dk/tilbud";
import { radenFallsUt, storstForst } from "../../../lib/register-rader";
import { daNod } from "../../../lib/dk/tekst-nod";

export const revalidate = 86400;

const BESKRIVELSE = "Se alle afdelinger og kategorier hos Fyndplats: møbler, bolig, køkken, have, værktøj, bil, kæledyr og fritid. Leveringen er med i prisen.";

export async function generateMetadata(): Promise<Metadata> {
  const { lage } = await hamtaInstallningar();
  return sideMeta({ sti: "/kategorier", titel: "Alle kategorier", beskrivelse: BESKRIVELSE, lage });
}

export default async function Kategorier() {
  const [butik, inst, { aktive }] = await Promise.all([hamtaKatalog(), hamtaInstallningar(), hamtaDagensFund()]);
  const antal = (id: string) => butik.listor.get(id)?.length ?? 0;
  const gren = (k: Kategorirad) => ({ id: k._id, name: k.namn, count: antal(k._id) });
  const afdelinger = butik.avdelningar.filter((a) => antal(a._id) > 0).map((a) => ({ ...gren(a), kategorier: storstForst(a.kategorier.map(gren).filter((k) => k.count > 0)) }));
  const temaer = [...butik.kategorier.values()].filter((k) => k.samler && visasForGoogle(butik.listor.get(k._id) ?? [])).sort((a, b) => a.ordning - b.ordning).map(gren);
  const iAlt = afdelinger.reduce((s, a) => s + a.kategorier.length, 0);
  const genveje = [
    ...(visasForGoogle(tilbud(butik.kort.values())) ? [{ href: "/tilbud", tekst: "Tilbud" }] : []),
    ...(aktive.length ? [{ href: "/dagens-fund", tekst: "Dagens fund" }] : []),
    ...(temaer.length ? [{ href: "#behov", tekst: "Find efter behov" }] : []),
    { href: "/blog", tekst: "Guider og gode råd" },
  ];
  return daNod(
    <div className="butik2">
      <section className="b2-hjalte">
        <div className="container">
          <Broedkrummer led={[{ navn: "Alle kategorier" }]} klasse="butik-crumbs" />
          <div className="b2-hjalte-rad">
            <div className="b2-hjalte-text">
              <div className="eyebrow">Hele sortimentet</div>
              <h1>Alle kategorier</h1>
              <p className="b2-ingress">Møbler, have, værktøj, bil, kæledyr og fritid. Vælg en afdeling, eller gå direkte til det, du leder efter.</p>
            </div>
          </div>
          <div className="b2-hjalte-fot">
            <ul className="b2-fakta" aria-label="Sortimentet i tal">
              <li>
                <span className="b2-tal">{tal(butik.kort.size)}</span>
                <span className="b2-etikett">varer</span>
              </li>
              <li>
                <span className="b2-tal">{afdelinger.length}</span>
                <span className="b2-etikett">afdelinger</span>
              </li>
              <li>
                <span className="b2-tal">{tal(iAlt)}</span>
                <span className="b2-etikett">kategorier</span>
              </li>
            </ul>
            <nav className="b2-genvagar" aria-label="Genveje">
              {genveje.map((g) => (
                <a key={g.href} href={g.href}>
                  {g.tekst}
                </a>
              ))}
            </nav>
          </div>
        </div>
      </section>
      <section className="sec b2-avdsek" id="afdelinger">
        <div className="container">
          <div className="h2rad">
            <h2>Vælg afdeling</h2>
          </div>
          <div className="b2-avdrad">
            {afdelinger.map((a, i) => {
              const b = afdelingsbillede(butik, a.id);
              return (
                <Link className="b2-avd" key={a.id} href={`/kategori/${a.id}`} prefetch={false}>
                  <span className="b2-avd-bild" aria-hidden="true">
                    {b && <Image src={bildAdress(b)} alt="" fill sizes="(max-width:1100px) 30vw, 270px" quality={60} loading={i < 4 ? "eager" : undefined} />}
                  </span>
                  <span className="b2-avd-text">
                    <span className="b2-avd-namn">{a.name}</span>
                    <span className="b2-avd-antal">{antalVarer(a.count)}</span>
                  </span>
                </Link>
              );
            })}
            <a className="b2-avd b2-avd-alla" href="#kategorier">
              <span className="b2-avd-bild b2-alla-yta" aria-hidden="true">
                <span className="b2-alla-bilder">
                  {afdelinger.slice(0, 9).map((a) => (
                    <Kategoribillede key={a.id} id={a.id} px={68} />
                  ))}
                </span>
                <span className="b2-alla-tal">{tal(iAlt)}</span>
                <span className="b2-alla-text">kategorier i alle afdelinger</span>
              </span>
              <span className="b2-avd-text">
                <span className="b2-avd-namn">Alle kategorier</span>
                <span className="b2-avd-antal">
                  Se listen <span aria-hidden="true">↓</span>
                </span>
              </span>
            </a>
          </div>
        </div>
      </section>
      <section className="sec b2-registersek" id="kategorier">
        <div className="container">
          <div className="h2rad">
            <h2>Alle {antalKategorier(iAlt)}</h2>
          </div>
          <div className="b2-register b2-rader">
            {afdelinger.map((a) => {
              const falder = radenFallsUt(a.kategorier.length);
              return (
                <div className="b2-grupp" key={a.id}>
                  <h3 className="b2-grupp-rubrik">
                    <a href={`/kategori/${a.id}`}>{a.name}</a>
                    <span className="b2-grupp-antal">
                      {tal(a.count)}
                      <span className="b2-grupp-ord"> varer</span>
                    </span>
                  </h3>
                  {falder && <input className="b2-vaxla" type="checkbox" id={`flere-${a.id}`} aria-label={`Vis alle ${antalKategorier(a.kategorier.length)} i ${a.name}`} />}
                  <ul className="b2-grupp-lista">
                    {a.kategorier.map((k) => (
                      <li key={k.id}>
                        <a href={`/kategori/${k.id}`}>
                          <Kategoribillede id={k.id} />
                          <span className="b2-sub-namn">{k.name}</span>
                          <span className="b2-sub-antal">{tal(k.count)}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                  {falder && (
                    <label className="b2-fler" htmlFor={`flere-${a.id}`} aria-hidden="true">
                      Alle {a.kategorier.length}
                      <svg viewBox="0 0 24 24" width="14" height="14" fill="none">
                        <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
      {temaer.length > 0 && (
        <section className="sec dk-temaer" id="behov">
          <div className="container">
            <div className="h2rad">
              <h2>Find efter behov</h2>
            </div>
            <nav className="dk-prislinks" aria-label="Find efter behov">
              {temaer.map((t) => (
                <a key={t.id} href={`/kategori/${t.id}`}>
                  <Kategoribillede id={t.id} />
                  {t.name}
                </a>
              ))}
            </nav>
          </div>
        </section>
      )}
      <section className="b2-tryggt" aria-label="Godt at vide">
        <div className="container">
          <ul>
            {[
              { href: "/levering", titel: "Gratis levering", tekst: "På alle varer, uanset hvad du køber for." },
              { href: "/returnering", titel: returKort(inst.returdage), tekst: "Læs, hvordan du sender en vare tilbage." },
              { href: "/reklamation", titel: "2 års reklamationsret", tekst: "Er der noget galt med varen, retter vi det." },
              { href: "/kundeservice", titel: "Skriv til os på dansk", tekst: "Vi svarer normalt inden for 1–2 hverdage." },
            ].map((l) => (
              <li key={l.href}>
                <a href={l.href}>
                  <span className="b2-tryggt-rubrik">{l.titel}</span>
                  <span className="b2-tryggt-text">{l.tekst}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
