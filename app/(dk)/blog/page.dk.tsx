import type { Metadata } from "next";
import { BloggLista } from "../../../components/blogg-lista";
import { Broedkrummer } from "../../../components/dk/broedkrummer";
import { blogkort, emnerMedAntal, LISTEORD } from "../../../lib/dk/blog";
import { hamtaBlog, hamtaInstallningar } from "../../../lib/dk/data";
import { sideMeta } from "../../../lib/dk/seo";
import "../../blogg/blogg.css";
import { daNod } from "../../../lib/dk/tekst-nod";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  const [indlaeg, inst] = await Promise.all([hamtaBlog(), hamtaInstallningar()]);
  return sideMeta({ sti: "/blog", titel: "Guider og gode råd", beskrivelse: "Købsguider og gode råd om møbler, drivhuse, havemøbler, kæledyr og værktøj. Læs, hvad du skal måle, og hvad du kan vælge fra.", lage: inst.lage, vis: indlaeg.length > 0 });
}

export default async function Blog() {
  const indlaeg = await hamtaBlog();
  return daNod(
    <div className="blogg2">
      <section className="sidtopp">
        <div className="container">
          <Broedkrummer led={[{ navn: "Guider" }]} />
          <h1 className="dk-h1">Guider og gode råd</h1>
          <p className="dk-led">Mål, materialer og de fejl, det er lettest at undgå, før du køber.</p>
        </div>
      </section>
      <section className="bl-sec">
        <div className="container">
          <BloggLista kort={indlaeg.map(blogkort)} amnen={emnerMedAntal(indlaeg)} ord={LISTEORD} />
        </div>
      </section>
    </div>
  );
}
