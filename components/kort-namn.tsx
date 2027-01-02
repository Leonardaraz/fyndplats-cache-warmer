// Produktkortets namn i två delar: vad varan är står fett, detaljerna i grått
// under (lib/kort-namn.ts). Samma del i varje lands butik.
import { delaNamn } from "../lib/kort-namn";
import { NamnText } from "./namn-text";

/** ☠️ .pname ska läsas som varans namn, tecken för tecken: hjärtat hämtar
 *  namnet härifrån (components/wishlist.tsx) och länkens text är det Google
 *  läser. Därför ligger skiljetecknet kvar, dolt för ögat. */
export function KortNamn({ namn }: { namn: string }) {
  const { rubrik, skilje, detalj } = delaNamn(namn);
  return (
    <div className="pname">
      <span className="pname-rubrik"><NamnText text={rubrik} /></span>
      {detalj && (
        <>
          <span className="sr-only">{skilje}</span>
          <span className="pname-detalj"><NamnText text={detalj} /></span>
        </>
      )}
    </div>
  );
}
