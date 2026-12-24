import type { Metadata } from "next";
import Link from "next/link";
import { Broedkrummer } from "../../../components/dk/broedkrummer";
import { Vareliste } from "../../../components/dk/vareliste";
import { hamtaInstallningar, hamtaKatalog } from "../../../lib/dk/data";
import { visasForGoogle } from "../../../lib/dk/katalog";
import { sideMeta } from "../../../lib/dk/seo";
import { tilbud } from "../../../lib/dk/tilbud";

export const revalidate = 86400;
/** Flere har ingen brug for på én side, og siden skal være let. */
const FLEST = 120;

export async function generateMetadata(): Promise<Metadata> {
  const [butik, inst] = await Promise.all([hamtaKatalog(), hamtaInstallningar()]);
  const lista = tilbud(butik.kort.values());
  return sideMeta({ sti: "/tilbud", titel: "Tilbud – varer med nedsat pris", beskrivelse: "Se, hvad der er sat ned lige nu. Den gamle pris er altid vores laveste i de 30 dage før. Priserne er med moms og levering.", lage: inst.lage, vis: visasForGoogle(lista), bild: lista[0]?.bild });
}

export default async function Tilbudsside() {
  const lista = tilbud((await hamtaKatalog()).kort.values()).slice(0, FLEST);
  return (
    <>
      <section className="sidtopp">
        <div className="container">
          <Broedkrummer led={[{ navn: "Tilbud" }]} />
          <h1 className="dk-h1">Tilbud lige nu</h1>
          <p className="dk-led">Prisen før er altid vores laveste i de 30 dage, før den blev sat ned. Efter højst ti dage er den nye pris bare prisen.</p>
        </div>
      </section>
      <section className="sec kat-lista dk-katliste">
        <div className="container">
          {lista.length ? (
            <Vareliste kort={lista} />
          ) : (
            <p>
              Lige nu er ingen varer sat ned. <Link href="/">Se hele udvalget</Link>
            </p>
          )}
        </div>
      </section>
    </>
  );
}
