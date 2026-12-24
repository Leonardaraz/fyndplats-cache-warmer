import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Kurvside } from "../../../components/dk/kurvside";
import { farskaInstallningar, hamtaInstallningar } from "../../../lib/dk/data";
import { tillatelser } from "../../../lib/dk/lage";
import { sideMeta } from "../../../lib/dk/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { lage } = await hamtaInstallningar();
  return sideMeta({ sti: "/kurv", titel: "Din kurv", beskrivelse: "Varerne i din kurv hos Fyndplats.", lage, vis: false });
}

export default async function Side() {
  if (!tillatelser((await farskaInstallningar()).lage).kop) notFound();
  return (
    <section className="sec">
      <div className="container dk-smal">
        <Kurvside />
      </div>
    </section>
  );
}
