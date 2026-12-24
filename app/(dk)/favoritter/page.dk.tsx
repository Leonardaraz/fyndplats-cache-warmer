import type { Metadata } from "next";
import { Broedkrummer } from "../../../components/dk/broedkrummer";
import { Favoritliste } from "../../../components/dk/favoritter";
import { hamtaInstallningar } from "../../../lib/dk/data";
import { sideMeta } from "../../../lib/dk/seo";

export async function generateMetadata(): Promise<Metadata> {
  return sideMeta({ sti: "/favoritter", titel: "Dine favoritter", beskrivelse: "De varer, du har gemt.", lage: (await hamtaInstallningar()).lage, vis: false });
}

export default function Favoritter() {
  return (
    <section className="sec dk-flade">
      <div className="container">
        <Broedkrummer led={[{ navn: "Favoritter" }]} />
        <h1 className="dk-h1">Dine favoritter</h1>
        <Favoritliste />
      </div>
    </section>
  );
}
