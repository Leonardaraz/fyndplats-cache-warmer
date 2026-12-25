import Link from "next/link";
import { Schema } from "../../../components/dk/broedkrummer";
import { Side, tekstMeta } from "../../../components/dk/side";
import { mobilnavn } from "../../../lib/dk/betalsaet";
import { adresselinje, bolag } from "../../../lib/dk/butik";
import { virksomhed } from "../../../lib/dk/seo";

export const generateMetadata = tekstMeta("/om-os", "Om os", "Fyndplats sælger møbler, drivhuse, værktøj og udstyr til hjem, have og bil. Læs, hvem der står bag, og hvordan du får fat i os.");

export default function OmOs() {
  const b = bolag();
  return (
    <Side titel="Om os" led="Fyndplats er en webshop med møbler, værktøj, ting til haven og udstyr til bil, kæledyr og fritid.">
      <Schema data={virksomhed()} />
      <p>Vi begyndte i Sverige i 2021 og sælger i dag også til Danmark. Vi vælger varer, der gør hverdagen lettere, og skriver mål, materialer og vægt ved hver vare, så du kan se, om den passer hos dig.</p>
      <h2>Sådan handler du hos os</h2>
      <ul>
        <li>Priserne er i danske kroner med moms og levering.</li>
        <li>Du betaler med {mobilnavn()}, kort, Apple Pay, Google Pay eller Klarna. Vi trækker først pengene, når ordren er sendt.</li>
        <li>Varerne bliver sendt fra et lager i EU.</li>
        <li>
          Du kan fortryde købet, og du har 2 års reklamationsret. Læs mere under <Link href="/returnering">Fortrydelse og returnering</Link> og <Link href="/reklamation">Reklamation</Link>.
        </li>
      </ul>
      <h2>Hvem står bag?</h2>
      <p>
        {b.namn}
        <br />
        {adresselinje() ?? "[adressen mangler]"}
        <br />
        {b.registrering}
        <br />
        Momsnummer {b.momsnrILandet ?? b.momsnr}
        <br />
        <a href={`mailto:${b.mejl}`}>{b.mejl}</a>
        <br />
        {b.telefon}
      </p>
    </Side>
  );
}
