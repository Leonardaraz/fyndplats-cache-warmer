import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Blogtekst } from "../../../../components/dk/blogtekst";
import { Broedkrummer, Schema } from "../../../../components/dk/broedkrummer";
import { bildAdress } from "../../../../lib/dk/billede";
import { sporgsmaal } from "../../../../lib/dk/blog";
import { hamtaBlog, hamtaIndlaeg, hamtaInstallningar, hamtaKatalog } from "../../../../lib/dk/data";
import { artikelSchema, sideMeta, sporgsmaalSchema } from "../../../../lib/dk/seo";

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
  const [alle, butik] = await Promise.all([hamtaBlog(), hamtaKatalog()]);
  const nr = alle.findIndex((x) => x.slug === p.slug);
  // De to næste i rækken, rundt om hjørnet: så har hvert indlæg links ind fra andre.
  const flere = alle.length > 2 ? [1, 2].map((n) => alle[(nr + n) % alle.length]) : [];
  const spoerg = sporgsmaal(p.tekst);
  return (
    <article className="dk-side dk-blog">
      <Schema data={artikelSchema(p)} />
      <div className="container dk-smal">
        <Broedkrummer led={[{ navn: "Guider", sti: "/blog" }, { navn: p.titel }]} />
        <h1 className="dk-h1">{p.overskrift}</h1>
        <p className="dk-led">{p.beskrivelse}</p>
        {p.billede && (
          <div className="dk-blogbillede">
            <Image src={bildAdress(p.billede)} alt="" fill sizes="(min-width: 800px) 760px, 100vw" style={{ objectFit: "cover" }} priority />
          </div>
        )}
        <div className="prose">
          <Blogtekst tekst={p.tekst} kort={(a) => butik.kort.get(butik.adresser.get(a) ?? "")} />
          {spoerg.length > 0 && (
            <>
              <h2>Spørgsmål og svar</h2>
              {spoerg.map(([q, a]) => (
                <div key={q}>
                  <h3>{q}</h3>
                  <p>{a}</p>
                </div>
              ))}
              <Schema data={sporgsmaalSchema(spoerg)} />
            </>
          )}
          {flere.length > 0 && (
            <>
              <h2>Læs også</h2>
              <ul>
                {flere.map((x) => (
                  <li key={x.slug}>
                    <Link href={`/blog/${x.slug}`}>{x.overskrift}</Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
