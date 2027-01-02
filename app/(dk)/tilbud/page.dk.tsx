import type { Metadata } from "next";
import { Broedkrummer } from "../../../components/dk/broedkrummer";
import { Vareliste } from "../../../components/dk/vareliste";
import { hamtaInstallningar, hamtaKatalog } from "../../../lib/dk/data";
import { visasForGoogle } from "../../../lib/dk/katalog";
import { sideMeta } from "../../../lib/dk/seo";
import { tilbud } from "../../../lib/dk/tilbud";
import { Tomt } from "../../../components/dk/tomt";
import { daNod } from "../../../lib/dk/tekst-nod";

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
  return daNod(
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
            <Tomt
              ikon={
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 12V4h8l9.5 9.5-8 8zM7.5 8.5h.01" />
                </svg>
              }
              titel="Lige nu er ingen varer sat ned"
            >
              Priserne på alle varer er med moms og levering.
            </Tomt>
          )}
        </div>
      </section>
    </>
  );
}
