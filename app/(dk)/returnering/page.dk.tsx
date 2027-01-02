import Link from "next/link";
import { Side, tekstMeta } from "../../../components/dk/side";
import { Fortrydelsesformular } from "../../../components/dk/vilkaarstekst";
import { bolag } from "../../../lib/dk/butik";
import { hamtaInstallningar } from "../../../lib/dk/data";
import { FRADRAG_PROCENT, harReturret, LOVENS_DAGE, RETURLAGER, returOpsummering } from "../../../lib/dk/retur";
import { STOR_REGEL, STOR_RETUR } from "../../../lib/dk/returfragt";

export const generateMetadata = tekstMeta("/returnering", "Fortrydelse og returnering", "Sådan fortryder du et køb hos Fyndplats: frist, returadresse, returfragt og tilbagebetaling, og standardformularen.");

export default async function Returnering() {
  const { returdage } = await hamtaInstallningar();
  const { mejl } = bolag();
  return (
    <Side
      maerke="Kundeservice"
      titel="Fortrydelse og returnering"
      led={returOpsummering(returdage)}
      knapper={[["Fortryd aftale", "/fortryd-aftale"], ["Sådan gør du", "#saadan"]]}
      fakta={[
        { tal: `${returdage} dage`, tekst: "Til at fortryde eller returnere" },
        { tal: `Dag 1–${LOVENS_DAGE}`, tekst: "Lovens fortrydelsesret" },
        harReturret(returdage) ? { tal: `Dag ${LOVENS_DAGE + 1}–${returdage}`, tekst: "Vores frivillige returret" } : { tal: "0 kr.", tekst: "Returfragt, når varen er skadet eller forkert" },
        { tal: `${LOVENS_DAGE} dage`, tekst: "Vores frist for at betale dig tilbage" },
      ]}
    >
      <h2 id="saadan">Sådan gør du</h2>
      <ol>
        <li>
          Meddel os, at du fortryder, med funktionen <Link href="/fortryd-aftale">Fortryd aftale</Link> eller på <a href={`mailto:${mejl}`}>{mejl}</a>. Du skal ikke give en grund.
        </li>
        <li>{RETURLAGER} Send ikke varen, før du har fået adressen.</li>
        <li>Pak varen godt ind, gerne i den originale emballage, og send den senest {LOVENS_DAGE} dage efter, at du har meddelt os, at du fortryder. Brug et nummer, der kan spores, og gem kvitteringen.</li>
        <li>Vi betaler tilbage samme vej, som du betalte. Er pengene kun reserveret, ophæver vi reservationen.</li>
      </ol>
      <h2>Hvad koster det?</h2>
      <p>Du betaler selv for at sende varen til returlageret. En almindelig pakke bestiller du hos det pakkefirma, du vil bruge.</p>
      <p>
        {STOR_REGEL} Så bestiller du en transport, og den koster cirka {STOR_RETUR} Det står ved varen, om den er for stor til almindelig pakke.
      </p>
      <p>Er varen skadet eller forkert, er det en reklamation. Så betaler vi fragten. Skriv til os først, og send ikke varen, før du har hørt fra os.</p>
      <h2>Hvornår får jeg pengene?</h2>
      <p>Senest {LOVENS_DAGE} dage efter, at du har meddelt os, at du fortryder. Vi kan vente, til vi har fået varen, eller til du har vist, at den er sendt.</p>
      {harReturret(returdage) && (
        <>
          <h2>
            Returret fra dag {LOVENS_DAGE + 1} til dag {returdage}
          </h2>
          <p>
            Er lovens frist udløbet, kan du stadig returnere en vare, der er ubrugt, komplet og i den originale emballage. Skriv til os først, og send varen senest 7 dage efter, at du har fået adressen. Vi trækker {FRADRAG_PROCENT} % af
            varens pris for håndtering.
          </p>
        </>
      )}
      <h2 id="formular">Fortrydelsesformular</h2>
      <p>Du kan kopiere teksten og sende den på e-mail eller med post. Du behøver ikke bruge formularen.</p>
      <div className="callout">
        <Fortrydelsesformular />
      </div>
    </Side>
  );
}
