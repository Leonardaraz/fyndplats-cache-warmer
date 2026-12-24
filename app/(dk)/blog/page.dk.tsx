import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Broedkrummer } from "../../../components/dk/broedkrummer";
import { bildAdress } from "../../../lib/dk/billede";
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
    <section className="sec dk-blog">
      <div className="container">
        <Broedkrummer led={[{ navn: "Guider" }]} />
        <h1 className="dk-h1">Guider og gode råd</h1>
        <p className="dk-led">Mål, materialer og de fejl, det er lettest at undgå, før du køber.</p>
        <div className="prodgrid">
          {indlaeg.map((p, i) => (
            <Link key={p.slug} className="prod blogg-kort" href={`/blog/${p.slug}`} prefetch={false}>
              <div className="pimg">{p.billede && <Image src={bildAdress(p.billede)} alt="" fill sizes="(min-width: 1000px) 267px, 46vw" style={{ objectFit: "cover" }} priority={i < 2} />}</div>
              <div className="pbody">
                <h2 className="pname">{p.overskrift}</h2>
                <p className="dk-blog-kort">{p.beskrivelse}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
