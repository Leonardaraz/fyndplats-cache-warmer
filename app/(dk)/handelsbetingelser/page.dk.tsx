import { Side, tekstMeta } from "../../../components/dk/side";
import { Vilkaarstekst } from "../../../components/dk/vilkaarstekst";
import { hamtaInstallningar } from "../../../lib/dk/data";

export const generateMetadata = tekstMeta("/handelsbetingelser", "Handelsbetingelser", "Betingelserne for køb hos Fyndplats: priser, betaling, levering, fortrydelsesret, returnering og reklamation.");

export default async function Handelsbetingelser() {
  const inst = await hamtaInstallningar();
  return (
    <Side
      maerke="Information"
      titel="Handelsbetingelser"
      led="Betingelserne gælder, når du som forbruger handler på fyndplats.dk."
      knapper={[["Skriv til os", "/kundeservice#skriv"], ["Fortryd et køb", "/returnering"]]}
      fakta={[
        { tal: "0 kr.", tekst: "Levering på alle varer" },
        { tal: "25 %", tekst: "Moms er med i prisen" },
        { tal: `${inst.returdage} dage`, tekst: "Til at fortryde eller returnere" },
        { tal: "2 år", tekst: "Reklamationsret" },
      ]}
    >
      {/* Kaldt som funktion: så kan rammen holde tal og enheder sammen i teksten (lib/dk/tekst-nod.ts). */}
      {Vilkaarstekst({ inst })}
    </Side>
  );
}
