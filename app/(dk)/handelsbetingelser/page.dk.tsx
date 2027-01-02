import { Side, tekstMeta } from "../../../components/dk/side";
import { Vilkaarstekst } from "../../../components/dk/vilkaarstekst";
import { hamtaInstallningar } from "../../../lib/dk/data";

export const generateMetadata = tekstMeta("/handelsbetingelser", "Handelsbetingelser", "Betingelserne for køb hos Fyndplats: priser, betaling, levering, fortrydelsesret, returnering og reklamation.");

export default async function Handelsbetingelser() {
  return (
    <Side titel="Handelsbetingelser" led="Betingelserne gælder, når du som forbruger handler på fyndplats.dk.">
      {/* Kaldt som funktion: så kan rammen holde tal og enheder sammen i teksten (lib/dk/tekst-nod.ts). */}
      {Vilkaarstekst({ inst: await hamtaInstallningar() })}
    </Side>
  );
}
