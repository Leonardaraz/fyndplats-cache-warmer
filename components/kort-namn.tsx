// Produktkortets namn i två delar: vad varan är står fett, detaljerna i grått
// under (lib/kort-namn.ts). Samma del i varje lands butik.
import { delaNamn, radDelar } from "../lib/kort-namn";

/** Namnets text: "2-i-1" står på en rad, och bara ett ord som är bredare än kortet avstavas. */
const Rader = ({ text }: { text: string }) => radDelar(text).map((del, i) => (del.sort ? <span className={del.sort} key={i}>{del.text}</span> : del.text));

/** ☠️ .pname ska läsas som varans namn, tecken för tecken: hjärtat hämtar
 *  namnet härifrån (components/wishlist.tsx) och länkens text är det Google
 *  läser. Därför ligger skiljetecknet kvar, dolt för ögat. */
export function KortNamn({ namn }: { namn: string }) {
  const { rubrik, skilje, detalj } = delaNamn(namn);
  return (
    <div className="pname">
      <span className="pname-rubrik"><Rader text={rubrik} /></span>
      {detalj && (
        <>
          <span className="sr-only">{skilje}</span>
          <span className="pname-detalj"><Rader text={detalj} /></span>
        </>
      )}
    </div>
  );
}
