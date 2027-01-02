import { Side, tekstMeta } from "../../../components/dk/side";
import { hamtaInstallningar } from "../../../lib/dk/data";

export const generateMetadata = tekstMeta("/levering", "Levering", "Levering hos Fyndplats er gratis på alle varer. Se leveringstid, hvor vi leverer, og hvordan du følger din pakke.");

export default async function Levering() {
  const { leveranstid } = await hamtaInstallningar();
  return (
    <Side
      maerke="Levering"
      titel="Gratis levering på alle varer"
      led="Prisen ved varen er den, du betaler. Når varen er sendt, får du en e-mail, så du kan følge pakken."
      knapper={[["Se dine ordrer", "/konto"], ["Skriv til os", "/kundeservice#skriv"]]}
      fakta={[
        { tal: "0 kr.", tekst: "Levering, også på store varer" },
        { tal: leveranstid, tekst: "Normal leveringstid" },
        { tal: "EU", tekst: "Sendt fra et lager i EU, uden told" },
        { tal: "1–2 hverdage", tekst: "Så hurtigt svarer vi normalt" },
      ]}
    >
      <h2>Hvor lang tid tager det?</h2>
      <p>Normalt {leveranstid} fra ordrebekræftelsen. Når varen er sendt, får du en e-mail med et nummer, så du kan følge pakken. Bestiller du flere varer, kan de komme hver for sig.</p>
      <h2>Hvor leverer I?</h2>
      <p>Vi leverer til hele Danmark undtagen Bornholm, Grønland og Færøerne. Kassen siger til, før du betaler, hvis vi ikke kan levere til din adresse.</p>
      <h2>Store varer</h2>
      <p>Store og tunge varer bliver leveret til kantstenen eller til døren. Transportøren kan ringe eller sende en SMS om tidspunktet, så skriv et telefonnummer, du tager. Sørg gerne for, at I er to til at bære.</p>
      <h2>Kommer der told på?</h2>
      <p>Nej. Varerne bliver sendt fra et lager i EU, og momsen er med i prisen.</p>
      <h2>Pakken er skadet eller mangler noget</h2>
      <p>Tag et billede af pakken og varen, og skriv til os med dit ordrenummer. Vi finder en løsning, og det koster dig ikke noget.</p>
      <h2>Pakken er ikke kommet</h2>
      <p>Se først, hvor den er, med nummeret i e-mailen. Står den stille i flere dage, så skriv til os. Vi kontakter transportøren for dig.</p>
    </Side>
  );
}
