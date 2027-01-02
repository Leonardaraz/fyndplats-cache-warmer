// Nyhedsbrevet: tilmelding, og siden bag linkene i mailene (?bekraeft= og ?afmeld=).
import { Nyhedsbrev, Nyhedssvar } from "../../../components/dk/nyhedsbrev";
import { bolag } from "../../../lib/dk/butik";
import { vorTekst } from "../../../lib/dk/nyhedsbrev-deps";
import { Broedkrummer } from "../../../components/dk/broedkrummer";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nyhedsbrev", robots: { index: false, follow: true }, referrer: "no-referrer" as const };

export default async function Nyhedsbrevside({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = await searchParams;
  const handling = typeof s.bekraeft === "string" ? "bekraeft" : typeof s.afmeld === "string" ? "afmeld" : null;
  return (
    <section className="dk-side">
      <div className="container dk-smal">
        <Broedkrummer led={[{ navn: "Nyhedsbrev" }]} />
        <h1 className="dk-h1">Nyhedsbrev</h1>
        {handling ? <Nyhedssvar handling={handling} id={String(s[handling])} mejl={bolag().mejl} samtykke={vorTekst()} /> : <Nyhedsbrev samtykke={vorTekst()} sted="side" />}
      </div>
    </section>
  );
}
