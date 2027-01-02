import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Broedkrummer } from "../../../components/dk/broedkrummer";
import { Fundur } from "../../../components/dk/fundur";
import { Varekort } from "../../../components/dk/varekort";
import { hamtaDagensFund, hamtaFund, hamtaInstallningar } from "../../../lib/dk/data";
import { MINST_FOR_GOOGLE } from "../../../lib/dk/katalog";
import { kr } from "../../../lib/dk/pris";
import { sideMeta } from "../../../lib/dk/seo";
import { NamnText } from "../../../components/namn-text";
import { daNod } from "../../../lib/dk/tekst-nod";

/** Jobbet bygger siden om efter hvert fald. Fem minutter er nettet, hvis det udebliver. */
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const [fund, inst] = await Promise.all([hamtaFund(), hamtaInstallningar()]);
  return sideMeta({ sti: "/dagens-fund", titel: "Dagens fund – prisen falder hver time", beskrivelse: "Nye fund hver dag kl. 7. Prisen falder en gang i timen, til nogen køber. Vent på en bedre pris, eller køb, før en anden gør det.", lage: inst.lage, vis: fund.length >= MINST_FOR_GOOGLE });
}

/** Siden findes først, når der har været fund: 31 dage efter åbningen. */
export default async function DagensFund() {
  const { aktive, solgte, nogen } = await hamtaDagensFund();
  if (!nogen) notFound();
  return daNod(
    <>
      <section className="sidtopp">
        <div className="container">
          <Broedkrummer led={[{ navn: "Dagens fund" }]} />
          <h1 className="dk-h1">Prisen falder hver time, til nogen køber</h1>
          <p className="dk-led">Hver dag kl. 7 starter nye fund til deres almindelige pris. Så falder prisen en gang i timen frem til kl. 19. Venter du, bliver det billigere. Venter du for længe, når en anden først.</p>
        </div>
      </section>
      <section className="sec dk-fundliste">
        <div className="container">
          {aktive.length > 0 ? (
            <div className="prodgrid listgrid">
              {aktive.map(({ kort, til, naeste }, i) => (
                <div key={kort.id} className="dk-fundkort">
                  <Varekort k={kort} forst={i < 2} />
                  <p className="dk-fund">
                    <Fundur til={til} naeste={naeste} />
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p>
              Der er ingen fund lige nu. De næste starter kl. 7. <Link href="/">Se hele udvalget</Link>
            </p>
          )}
        </div>
      </section>
      <section className="sec">
        <div className="container dk-fundregler">
          <h2>Sådan fungerer det</h2>
          <ol>
            <li>Kl. 7 starter fundene til den almindelige pris.</li>
            <li>Hver time falder prisen lidt. Kl. 18 er den lavest.</li>
            <li>Den første, der køber, får fundet. Derefter koster varen det samme som før.</li>
          </ol>
          <p>Den overstregede pris er startprisen. Det er vores laveste pris i de 30 dage før. Medlemsrabatten gælder ikke oven i et fund.</p>
        </div>
      </section>
      {solgte.length > 0 && (
        <section className="sec">
          <div className="container">
            <h2>Senest solgt</h2>
            <ul className="dk-fundsolgt">
              {solgte.map(({ kort, pris }) => (
                <li key={kort.id}>
                  <Link href={`/produkt/${kort.adress}`} prefetch={false}>
                    <NamnText text={kort.namn} />
                  </Link>
                  , solgt for {kr(pris)}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
