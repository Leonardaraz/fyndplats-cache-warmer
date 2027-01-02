import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BloggBild } from "../../../../components/blogg-bild";
import { BloggKort } from "../../../../components/blogg-kort";
import { Blogtekst } from "../../../../components/dk/blogtekst";
import { Schema } from "../../../../components/dk/broedkrummer";
import { bind, lasMinuter } from "../../../../lib/blogg-amnen";
import { blogkort, danskDato, emneFor, hovedkategori, laesMere, omslag, sporgsmaal } from "../../../../lib/dk/blog";
import { hamtaBlog, hamtaIndlaeg, hamtaInstallningar, hamtaKatalog } from "../../../../lib/dk/data";
import { returKort } from "../../../../lib/dk/retur";
import { artikelSchema, broedkrummer, sideMeta, sporgsmaalSchema } from "../../../../lib/dk/seo";
import "../../../blogg/blogg.css";
import { daNod } from "../../../../lib/dk/tekst-nod";

export const revalidate = 86400;
export const generateStaticParams = () => [];
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [p, inst] = await Promise.all([hamtaIndlaeg((await params).slug), hamtaInstallningar()]);
  return p ? sideMeta({ sti: `/blog/${p.slug}`, titel: p.titel, beskrivelse: p.beskrivelse, lage: inst.lage, bild: p.billede }) : {};
}

export default async function Indlaegside({ params }: Props) {
  const p = await hamtaIndlaeg((await params).slug);
  if (!p) notFound();
  const [alle, butik, inst] = await Promise.all([hamtaBlog(), hamtaKatalog(), hamtaInstallningar()]);
  const emne = emneFor(p.slug);
  const spoerg = sporgsmaal(p.tekst);
  const billede = omslag(p);
  const minutter = lasMinuter(p.tekst);
  // Vejen til varerne: den kategori, guiden henviser mest til, når den har varer.
  const id = hovedkategori(p.tekst);
  const kategori = butik.listor.get(id)?.length ? butik.kategorier.get(id) : undefined;
  return daNod(
    <div className="blogg2">
      <Schema data={artikelSchema(p)} />
      <Schema data={broedkrummer([{ navn: "Guider", sti: "/blog" }, { navn: p.titel }])} />
      <section className={billede ? "sidtopp bi-topp" : "sidtopp bi-topp utan-bild"}>
        <div className="container bi-bredd">
          <nav className="crumbs" aria-label="Brødkrummer">
            <Link href="/">Forside</Link> <span aria-hidden="true">/</span> <Link href="/blog" prefetch={false}>Guider</Link>
            {emne.id && <> <span aria-hidden="true">/</span> <Link href={`/blog#${emne.id}`} prefetch={false}>{emne.navn}</Link></>}
          </nav>
          <h1 className={p.overskrift.length > 56 ? "lang" : undefined}>{bind(p.overskrift)}</h1>
          <p className="bi-ingress">{bind(p.beskrivelse)}</p>
          <p className="bi-meta">
            <span><time dateTime={p.dato}>{danskDato(p.dato)}</time></span>
            {minutter && <span>{minutter} min. læsning</span>}
          </p>
        </div>
      </section>
      <div className="container bi-bredd">
        {billede && (
          <figure className="bi-omslag">
            <div className="bi-omslag-bild">
              <BloggBild cover={billede} alt="" prio sizes="(max-width:600px) calc(100vw - 32px), (max-width:1092px) calc(100vw - 52px), 1040px" />
            </div>
          </figure>
        )}
        <div className="bi-yta">
          <article className="prose bi-text dk-guide">
            <Blogtekst tekst={p.tekst} kort={(a) => butik.kort.get(butik.adresser.get(a) ?? "")} />
            {spoerg.length > 0 && (
              <>
                <h2>Spørgsmål og svar</h2>
                <div className="faq">
                  {spoerg.map(([q, a]) => (
                    <details key={q}>
                      <summary>{q}</summary>
                      <div className="ans"><p>{a}</p></div>
                    </details>
                  ))}
                </div>
                <Schema data={sporgsmaalSchema(spoerg)} />
              </>
            )}
          </article>
          <aside className="bi-butik">
            <div>
              <h2>{kategori ? kategori.namn : "Find det, du mangler"}</h2>
              <p>Priserne er med moms og levering. {returKort(inst.returdage)}.</p>
            </div>
            <Link href={kategori ? `/kategori/${kategori._id}` : "/kategorier"} prefetch={false}>{kategori ? "Se alle varer" : "Se alle kategorier"}</Link>
          </aside>
        </div>
      </div>
      <section className="bi-fler">
        <div className="container">
          <div className="bi-fler-topp">
            <h2>Læs videre</h2>
            <Link href="/blog" prefetch={false} className="blogg-tillbaka">Alle guider</Link>
          </div>
          <div className="bi-fler-rad">
            {laesMere(alle, p.slug).map((x) => (
              <BloggKort key={x.slug} kort={blogkort(x)} rubrik="h3" ingress={false} sizes="(max-width:980px) min(78vw, 320px), 266px" />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
