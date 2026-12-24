import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Broedkrummer, Schema } from "../../../../components/dk/broedkrummer";
import { Underkategorier } from "../../../../components/dk/underkategorier";
import { Vareliste } from "../../../../components/dk/vareliste";
import { bildAdress } from "../../../../lib/dk/billede";
import { hamtaInstallningar, hamtaKatalog } from "../../../../lib/dk/data";
import { visasForGoogle } from "../../../../lib/dk/katalog";
import { sideMeta, sporgsmaalSchema } from "../../../../lib/dk/seo";

export const revalidate = 86400;
export const generateStaticParams = () => [];

type Props = { params: Promise<{ slug: string }> };

async function hent(slug: string) {
  const [butik, inst] = await Promise.all([hamtaKatalog(), hamtaInstallningar()]);
  const kategori = butik.kategorier.get(slug);
  return kategori ? { butik, inst, kategori, kort: butik.listor.get(slug) ?? [] } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const x = await hent((await params).slug);
  if (!x) return {};
  const { kategori, kort, inst } = x;
  return sideMeta({ sti: `/kategori/${kategori._id}`, titel: kategori.titel, beskrivelse: kategori.beskrivning, lage: inst.lage, vis: visasForGoogle(kort), bild: kategori.bild ?? kort[0]?.bild });
}

export default async function Kategoriside({ params }: Props) {
  const x = await hent((await params).slug);
  if (!x) notFound();
  const { butik, kategori, kort } = x;
  const afdeling = kategori.avdelning ? butik.kategorier.get(kategori.avdelning) : undefined;
  const gren = butik.avdelningar.find((a) => a._id === (kategori.avdelning ?? kategori._id));
  const naboer = (gren?.kategorier ?? []).filter((k) => k._id !== kategori._id && (butik.listor.get(k._id)?.length ?? 0) > 0);
  const billede = kategori.bild ?? kort.find((k) => k.bild2)?.bild2 ?? kort[0]?.bild;
  const fragor = kategori.text?.fragor ?? [];
  return (
    <>
      <section className="kat-hero">
        <div className="container">
          <Broedkrummer led={[...(afdeling ? [{ navn: afdeling.namn, sti: `/kategori/${afdeling._id}` }] : []), { navn: kategori.namn }]} />
          <div className="kat-hero-grid">
            <div className="kat-hero-text">
              <h1>{kategori.namn}</h1>
              <p>{kategori.beskrivning}</p>
            </div>
            {billede && (
              <div className="kat-hero-img">
                <Image src={bildAdress(billede)} alt="" fill sizes="(min-width: 900px) 340px, 100vw" priority />
              </div>
            )}
          </div>
        </div>
      </section>
      <section className="sec dk-katliste">
        <div className="container">
          {naboer.length > 0 && (
            <Underkategorier
              navn={afdeling ? `Mere i ${afdeling.namn}` : `Kategorier i ${kategori.namn}`}
              alle={!afdeling}
              liste={naboer.map((k) => {
                const l = butik.listor.get(k._id)!;
                return { adresse: k._id, navn: k.namn, antal: l.length, billede: l[0]?.bild?.id };
              })}
            />
          )}
          <Vareliste kort={kort} />
          {(kategori.text?.stycken?.length ?? 0) > 0 && (
            <div className="dk-kattekst">
              {kategori.text!.stycken!.map(([overskrift, afsnit]) => (
                <section key={overskrift}>
                  <h2>{overskrift}</h2>
                  {afsnit.split("\n").map((a) => (
                    <p key={a}>{a}</p>
                  ))}
                </section>
              ))}
            </div>
          )}
          {fragor.length > 0 && (
            <div className="dk-kattekst">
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
              <Schema data={sporgsmaalSchema(fragor)} />
            </div>
          )}
        </div>
      </section>
    </>
  );
}
