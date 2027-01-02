import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Kurvside } from "../../../components/dk/kurvside";
import { farskaInstallningar, hamtaInstallningar } from "../../../lib/dk/data";
import { tillatelser } from "../../../lib/dk/lage";
import { sideMeta } from "../../../lib/dk/seo";
import { Broedkrummer } from "../../../components/dk/broedkrummer";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { lage } = await hamtaInstallningar();
  return sideMeta({ sti: "/kurv", titel: "Din kurv", beskrivelse: "Varerne i din kurv hos Fyndplats.", lage, vis: false });
}

export default async function Side() {
  const inst = await farskaInstallningar();
  if (!tillatelser(inst.lage).kop) notFound();
  return (
    <section className="dk-side">
      <div className="container dk-smal">
        <Broedkrummer led={[{ navn: "Kurv" }]} />
        <Kurvside leveranstid={inst.leveranstid} returdage={inst.returdage} />
      </div>
    </section>
  );
}
