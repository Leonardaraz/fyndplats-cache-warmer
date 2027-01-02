import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Broedkrummer } from "../../../../../components/dk/broedkrummer";
import { Prislinks } from "../../../../../components/dk/prislinks";
import { Vareliste } from "../../../../../components/dk/vareliste";
import { hamtaInstallningar, hamtaKatalog } from "../../../../../lib/dk/data";
import { facetter, INGEN } from "../../../../../lib/dk/filter";
import { graenseAf, graenser, midtI, prissideTekst, stiAf, under } from "../../../../../lib/dk/prissider";
import { sideMeta } from "../../../../../lib/dk/seo";
import { daNod } from "../../../../../lib/dk/tekst-nod";

export const revalidate = 86400;
export const generateStaticParams = () => [];

const MED_SIDEN = 120;
const FORSTE = 48;
type Props = { params: Promise<{ slug: string; pris: string }> };

async function hent({ params }: Props) {
  const { slug, pris } = await params;
  const graense = graenseAf(pris);
  const butik = await hamtaKatalog();
  const kategori = butik.kategorier.get(slug);
  const hele = butik.listor.get(slug) ?? [];
  const gyldige = graenser(hele);
  if (!kategori || !graense || !gyldige.includes(graense)) return null;
  return { butik, kategori, graense, gyldige, kort: under(hele, graense), tekst: prissideTekst(kategori.namn, hele, graense) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const [x, inst] = await Promise.all([hent(props), hamtaInstallningar()]);
  if (!x) return {};
  return sideMeta({ sti: `/kategori/${x.kategori._id}/${stiAf(x.gyldige.at(-1)!)}`, titel: x.tekst.titel, beskrivelse: x.tekst.beskrivelse, lage: inst.lage, bild: x.kort[0]?.bild });
}

export default async function Prisside(props: Props) {
  const x = await hent(props);
  if (!x) notFound();
  const { butik, kategori, graense, gyldige, kort, tekst } = x;
  const afdeling = kategori.avdelning ? butik.kategorier.get(kategori.avdelning) : undefined;
  return daNod(
    <>
      <section className="sidtopp">
        <div className="container">
          <Broedkrummer led={[...(afdeling ? [{ navn: afdeling.namn, sti: `/kategori/${afdeling._id}` }] : []), { navn: kategori.namn, sti: `/kategori/${kategori._id}` }, { navn: tekst.titel }]} />
          <h1 className="dk-h1">{tekst.titel}</h1>
          <p className="dk-led">{tekst.beskrivelse}</p>
        </div>
      </section>
      <section className="sec kat-lista dk-katliste">
        <div className="container">
          <Vareliste
            kort={kort.length > MED_SIDEN ? kort.slice(0, FORSTE) : kort}
            total={kort.length}
            grund={kort.length > MED_SIDEN ? facetter(kort, INGEN) : undefined}
            hent={`/api/liste/${kategori._id}?under=${graense}`}
          />
          <Prislinks kategori={kategori} graenser={gyldige.filter((g) => g !== graense)} />
          <p className="dk-tilbage">
            <Link href={`/kategori/${kategori._id}`}>Se alle {midtI(kategori.namn)}</Link>
          </p>
        </div>
      </section>
    </>
  );
}
