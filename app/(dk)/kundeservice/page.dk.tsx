import Link from "next/link";
import { Schema } from "../../../components/dk/broedkrummer";
import { Side, tekstMeta } from "../../../components/dk/side";
import { Spoerg } from "../../../components/dk/spoerg";
import { adresselinje, bolag } from "../../../lib/dk/butik";
import { hamtaInstallningar } from "../../../lib/dk/data";
import { sporgsmaalSchema } from "../../../lib/dk/seo";
import { kundeserviceSpoergsmaal } from "../../../lib/dk/spoergsmaal";

export const generateMetadata = tekstMeta("/kundeservice", "Kundeservice", "Få svar om levering, betaling, fortrydelse og reklamation hos Fyndplats, og se, hvordan du kontakter os.");

export default async function Kundeservice() {
  const fragor = kundeserviceSpoergsmaal(await hamtaInstallningar());
  const b = bolag();
  return (
    <Side titel="Kundeservice" led="Skriv til os på dansk. Vi svarer normalt inden for 1–2 hverdage.">
      <Schema data={sporgsmaalSchema(fragor)} />
      <div className="callout">
        <p>
          E-mail: <a href={`mailto:${b.mejl}`}>{b.mejl}</a>
          <br />
          Telefon: <a href={`tel:${b.telefon.replace(/ /g, "")}`}>{b.telefon}</a>
          <br />
          Adresse: {b.namn}, {adresselinje()}
          <br />
          {b.registrering} · {b.moms}
        </p>
        <p>Skriv dit ordrenummer, hvis du har et. Er noget skadet, så send et par billeder med.</p>
        <p>Send ikke returvarer hertil. Du får returadressen på e-mail, når du har skrevet til os.</p>
      </div>
      <div className="dk-genveje">
        <Link href="/levering">Levering</Link>
        <Link href="/returnering">Fortrydelse og returnering</Link>
        <Link href="/fortryd-aftale">Fortryd aftale</Link>
        <Link href="/reklamation">Reklamation</Link>
      </div>
      <Spoerg mejl={b.mejl} />
      <h2>Spørgsmål og svar</h2>
      <div className="pdp-flikar">
        {fragor.map(([q, a]) => (
          <details key={q} className="pdp-flik">
            <summary>{q}</summary>
            <div className="pdp-flik-body">
              <p>{a}</p>
            </div>
          </details>
        ))}
      </div>
    </Side>
  );
}
