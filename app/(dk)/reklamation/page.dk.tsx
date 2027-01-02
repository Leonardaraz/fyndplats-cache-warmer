import { Side, tekstMeta } from "../../../components/dk/side";
import { bolag } from "../../../lib/dk/butik";

export const generateMetadata = tekstMeta("/reklamation", "Reklamation", "Du har 2 års reklamationsret hos Fyndplats. Se, hvad du gør, hvis varen er skadet, mangler en del eller går i stykker.");

export default function Reklamation() {
  const { mejl } = bolag();
  return (
    <Side
      maerke="Kundeservice"
      titel="Reklamation"
      led="Du har 2 års reklamationsret efter købeloven. Er der en fejl ved varen, hjælper vi dig, og en berettiget reklamation koster dig ingenting."
      knapper={[["Skriv til os", "/kundeservice#skriv"], ["Det har du ret til", "#rettigheder"]]}
      fakta={[
        { tal: "2 år", tekst: "Reklamationsret efter købeloven" },
        { tal: "0 kr.", tekst: "Koster en berettiget reklamation" },
        { tal: "2 måneder", tekst: "Så længe er det altid i tide at skrive" },
        { tal: "1–2 hverdage", tekst: "Så hurtigt svarer vi normalt" },
      ]}
    >
      <h2>Sådan gør du</h2>
      <ol>
        <li>
          Skriv til <a href={`mailto:${mejl}`}>{mejl}</a> med dit ordrenummer, en kort beskrivelse af fejlen og gerne et par billeder.
        </li>
        <li>Vent med at sende varen, til du har hørt fra os. Ofte kan vi sende en reservedel, så du slipper for at sende noget.</li>
        <li>Vi svarer normalt inden for 1–2 hverdage og fortæller, hvad der skal ske.</li>
      </ol>
      <h2 id="rettigheder">Hvad har jeg ret til?</h2>
      <p>Er fejlen der, da du fik varen, kan du efter omstændighederne få den repareret, få en ny, få et afslag i prisen eller få pengene tilbage. En fejl, der viser sig det første år, regnes normalt for at have været der fra starten.</p>
      <p>Skriv til os inden for rimelig tid, efter at du har opdaget fejlen. Skriver du inden for 2 måneder, er det altid i tide.</p>
      <p>Fejl, der kommer af almindeligt slid eller forkert brug, er ikke dækket.</p>
      <h2>EU-meddelelsen om den lovbestemte garanti</h2>
      <p>
        {/* eslint-disable-next-line @next/next/no-img-element -- kommissionens fil ska visas oförändrad */}
        <img className="dk-eu-meddelelse" src="/dk/retlig-garanti.svg" width={595} height={842} loading="lazy" alt="EU’s harmoniserede meddelelse om retlig garanti: mindst to år for varer, der sælges i EU." />
      </p>
      <p>
        Læs mere på <a href="https://europa.eu/youreurope/garantier">europa.eu/youreurope/garantier</a>.
      </p>
      <h2>Vi er ikke enige</h2>
      <p>
        Forbruger Europa hjælper gratis danske forbrugere, der har handlet i et andet EU-land: <a href="https://www.forbrugereuropa.dk">forbrugereuropa.dk</a>. Vi er en svensk virksomhed, så du kan også klage til Allmänna
        reklamationsnämnden, Box 174, 101 23 Stockholm, Sverige: <a href="https://www.arn.se">arn.se</a>.
      </p>
    </Side>
  );
}
