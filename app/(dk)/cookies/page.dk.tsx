import { Side, tekstMeta } from "../../../components/dk/side";

export const generateMetadata = tekstMeta("/cookies", "Cookies", "Fyndplats bruger kun det, der er nødvendigt for kurven og betalingen. Se, hvad der bliver gemt i din browser.");

export default function Cookies() {
  return (
    <Side maerke="Dine oplysninger" titel="Cookies" led="Vi bruger ingen cookies til reklame eller statistik. Derfor får du heller ikke en boks, du skal klikke væk.">
      <h2>Det gemmer vi i din browser</h2>
      <ul>
        <li>
          <strong>Din kurv</strong> (fp-kurv): hvilke varer du har lagt i kurven, og hvor mange. Den bliver kun gemt hos dig og bliver, til du tømmer kurven eller sletter data i browseren.
        </li>
        <li>
          <strong>Dine favoritter</strong> (fp_favoritter): de varer, du har trykket på hjertet ved. Listen bliver kun gemt hos dig, til du fjerner varerne eller sletter data i browseren.
        </li>
        <li>
          <strong>Din betaling</strong> (fp-kasse): et nummer, der hører til din betaling, og det, du har skrevet i kassen. Så får du ikke to ordrer, og du skal ikke skrive det hele igen, hvis du afbryder betalingen. Det bliver slettet, når ordren er færdig, eller når du lukker fanen.
        </li>
        <li>
          <strong>Dine oplysninger</strong> (fp-oplysninger): kun hvis du selv sætter kryds i kassen. Navn, adresse, e-mail og telefonnummer bliver gemt i din browser til næste gang. De forsvinder, når du køber uden krydset eller sletter data i browseren.
        </li>
        <li>
          <strong>Dit login</strong> (fp_medlem og fp_medlem_inne): kun når du logger ind på Min konto. De husker, hvem du er, i 90 dage, og bliver slettet, når du logger ud.
        </li>
        <li>
          <strong>Stripe</strong> sætter cookies i kassen (__stripe_mid i et år og __stripe_sid i 30 minutter). De beskytter mod svindel med betalinger og er nødvendige for at kunne betale.
        </li>
      </ul>
      <p>Det er nødvendigt for det, du beder siden om, og kræver derfor ikke samtykke. Du kan slette det hele i browserens indstillinger.</p>
      <h2>Statistik uden cookies</h2>
      <p>Vi tæller, hvilke sider der bliver vist, uden cookies og uden at gemme noget i din browser. Vi kan ikke se, hvem du er.</p>
    </Side>
  );
}
