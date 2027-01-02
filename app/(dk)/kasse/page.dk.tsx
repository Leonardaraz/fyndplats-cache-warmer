import type { Metadata } from "next";
import { notFound } from "next/navigation";
import s from "../../kassa/kassa.module.css";
import { Kasse, Kassefod, Kassehoved } from "../../../components/dk/kasse";
import { bolag } from "../../../lib/dk/butik";
import { farskaInstallningar, hamtaInstallningar } from "../../../lib/dk/data";
import { betalkonfig } from "../../../lib/dk/kasse/stripe-felt";
import { session } from "../../../lib/dk/konto-deps";
import { tillatelser } from "../../../lib/dk/lage";
import { sideMeta } from "../../../lib/dk/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { lage } = await hamtaInstallningar();
  return sideMeta({ sti: "/kasse", titel: "Kasse", beskrivelse: "Betal din ordre hos Fyndplats.", lage, vis: false });
}

export default async function Side() {
  const inst = await farskaInstallningar();
  if (!tillatelser(inst.lage).kop) notFound();
  const { mejl, telefon, namn } = bolag();
  const konto = await session().catch(() => null);
  return (
    <div className={s.sida}>
      <Kassehoved trin />
      <Kasse stripeNoegle={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.trim() || null} stripeKonfig={betalkonfig(process.env.STRIPE_PMC)} leveranstid={inst.leveranstid} returdage={inst.returdage} kontoMejl={konto?.email ?? null} />
      <Kassefod mejl={mejl} telefon={telefon} navn={namn} />
    </div>
  );
}
