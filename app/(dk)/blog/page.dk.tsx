import type { Metadata } from "next";
import { Blogkort } from "../../../components/dk/blogkort";
import { Broedkrummer } from "../../../components/dk/broedkrummer";
import { hamtaBlog, hamtaInstallningar } from "../../../lib/dk/data";
import { sideMeta } from "../../../lib/dk/seo";

export const revalidate = 86400;

export async function generateMetadata(): Promise<Metadata> {
  const [indlaeg, inst] = await Promise.all([hamtaBlog(), hamtaInstallningar()]);
  return sideMeta({ sti: "/blog", titel: "Guider og gode råd", beskrivelse: "Købsguider og gode råd om møbler, drivhuse, havemøbler, kæledyr og værktøj. Læs, hvad du skal måle, og hvad du kan vælge fra.", lage: inst.lage, vis: indlaeg.length > 0 });
}

export default async function Blog() {
  const indlaeg = await hamtaBlog();
  return (
    <section className="sec dk-flade">
      <div className="container">
        <Broedkrummer led={[{ navn: "Guider" }]} />
        <h1 className="dk-h1">Guider og gode råd</h1>
        <p className="dk-led">Mål, materialer og de fejl, det er lettest at undgå, før du køber.</p>
        <div className="prodgrid">
          {indlaeg.map((p, i) => (
            <Blogkort key={p.slug} p={p} foerst={i < 2} titel="h2" />
          ))}
        </div>
      </div>
    </section>
  );
}
