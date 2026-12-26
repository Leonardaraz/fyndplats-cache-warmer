import { redirect } from "next/navigation";
import s from "../../../kassa/kassa.module.css";
import { Faerdig } from "../../../../components/dk/faerdig";
import { Kassefod, Kassehoved } from "../../../../components/dk/kasse";
import { bolag } from "../../../../lib/dk/butik";

export const dynamic = "force-dynamic";
export const metadata = { title: "Bekræfter betalingen", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function Side({ searchParams }: { searchParams: Promise<{ o?: string; k?: string }> }) {
  const { o, k } = await searchParams;
  if (typeof o !== "string" || typeof k !== "string") redirect("/kasse");
  const { mejl, telefon, namn } = bolag();
  return (
    <div className={s.sida}>
      <Kassehoved />
      <Faerdig ordre={o} noegle={k} />
      <Kassefod mejl={mejl} telefon={telefon} navn={namn} />
    </div>
  );
}
