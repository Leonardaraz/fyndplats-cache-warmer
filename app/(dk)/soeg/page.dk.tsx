import type { Metadata } from "next";
import Link from "next/link";
import { Kategoribillede } from "../../../components/dk/kategoribillede";
import { Vareliste } from "../../../components/dk/vareliste";
import { hamtaInstallningar, hamtaKatalog } from "../../../lib/dk/data";
import { sideMeta } from "../../../lib/dk/seo";
import { kategoriSlug } from "../../../lib/kategori-slug";
import { soegeside, soegKategorier } from "../../../lib/dk/soegesvar";
import { daNod } from "../../../lib/dk/tekst-nod";

type Props = { searchParams: Promise<{ q?: string | string[] }> };
const laes = async (p: Props["searchParams"]) => {
  const q = (await p).q;
  return (Array.isArray(q) ? q[0] : (q ?? "")).trim().slice(0, 120);
};

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [q, { lage }] = await Promise.all([laes(searchParams), hamtaInstallningar()]);
  return sideMeta({ sti: "/soeg", titel: q ? `Søgning: ${q}` : "Søg", beskrivelse: "Søg blandt alle varer hos Fyndplats.", lage, vis: false });
}

export default async function Soegeside({ searchParams }: Props) {
  const [q, butik] = await Promise.all([laes(searchParams), hamtaKatalog()]);
  const { varer, iAlt, besked } = soegeside(butik, q);
  const kategorier = q ? soegKategorier(butik.index, `${q} `, 8) : [];
  return daNod(
    <section className="sec dk-soeg">
      <div className="container">
        <div className="sechead">
          <h1>{q ? `Resultater for ”${q}”` : "Søg"}</h1>
        </div>
        {kategorier.length > 0 && (
          <div className="sok-kategorier dk-kategorirad">
            <span className="sok-kategorier-etikett">Kategorier</span>
            {kategorier.map((k) => (
              <Link key={k.href} href={k.href} prefetch={false}>
                <Kategoribillede id={kategoriSlug(k.href) ?? ""} />
                {k.navn} <span className="sok-kategorier-pil" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        )}
        {besked && (
          <p className="sok-besked" role="status">
            {besked}
          </p>
        )}
        {varer.length > 0 ? (
          <>
            {iAlt > varer.length && (
              <p className="sok-besked">
                Her er de {varer.length} bedste af {iAlt.toLocaleString("da-DK")} varer. Vælg en kategori, eller skriv et ord mere, så finder du den hurtigere.
              </p>
            )}
            <Vareliste key={q} kort={varer} />
          </>
        ) : (
          <>
            <p className="sok-besked">{q ? (besked ? "Søg uden prisen, eller vælg en afdeling herunder." : "Ingen varer matcher din søgning. Prøv et kortere ord, eller vælg en afdeling herunder.") : "Skriv i søgefeltet, eller vælg en afdeling herunder."}</p>
            <div className="sok-kategorier">
              {butik.avdelningar.map((a) => (
                <Link key={a._id} href={`/kategori/${a._id}`} prefetch={false}>
                  <Kategoribillede id={a._id} />
                  {a.namn} <span className="sok-kategorier-pil" aria-hidden="true">→</span>
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
