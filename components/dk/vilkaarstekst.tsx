// Handelsbetingelserne. Samma text på sidan och i orderbekräftelsen, för lagen kräver
// att kunden får den på ett varaktigt medium (forbrugeraftaleloven § 13).
//
// Punkterna följer § 8 i lagen (LBK nr. 1184 af 28/09/2025, med ändringarna i lov nr.
// 723 af 20/06/2025). Ändras en regel här, ändra också Vilkaarsdato.

import { mobilnavn, mobilnavnLangt } from "../../lib/dk/betalsaet";
import { bolag, adresselinje } from "../../lib/dk/butik";
import type { Installningar } from "../../lib/dk/lage";
import { FRADRAG_PROCENT, harReturret, LOVENS_DAGE, RETURLAGER, returOpsummering } from "../../lib/dk/retur";
import { STOR_REGEL, STOR_RETUR } from "../../lib/dk/returfragt";

export const VILKAAR_DATO = "24. december 2026";

/** Sidans länkar är relativa. I ett mejl måste de vara hela adresser (`rod`). */
export function Vilkaarstekst({ inst, rod = "" }: { inst: Pick<Installningar, "leveranstid" | "returdage">; rod?: string }) {
  const b = bolag();
  const adresse = adresselinje() ?? "[adressen mangler]";
  return (
    <>
      <h2 id="saelger">1. Sælger</h2>
      <p>
        Fyndplats drives af {b.namn}, en svensk virksomhed.
        <br />
        Adresse: {adresse}
        <br />
        Svensk organisationsnummer: {b.orgnr} (registreret hos Bolagsverket)
        <br />
        Momsnummer: {b.momsnr}
        {b.momsnrILandet && (
          <>
            <br />
            Dansk momsnummer: {b.momsnrILandet}
          </>
        )}
        <br />
        E-mail: <a href={`mailto:${b.mejl}`}>{b.mejl}</a>
        <br />
        Telefon: {b.telefon}
      </p>
      <h2 id="priser">2. Priser</h2>
      <p>Alle priser er i danske kroner og med 25 % dansk moms. Leveringen er med i prisen, så du betaler det beløb, der står ved varen. Den samlede pris står i kassen, før du betaler.</p>
      <p>Er en pris åbenlyst forkert, kontakter vi dig, før vi sender varen. Du vælger så, om du vil købe til den rigtige pris eller annullere uden omkostninger.</p>
      <h2 id="bestilling">3. Bestilling og aftale</h2>
      <p>
        Sådan bestiller du: Læg varen i kurven, gå til kassen, skriv din adresse, vælg betaling, og tryk på knappen med det samlede beløb. Du kan rette antal, adresse og betaling, indtil du trykker på knappen.
      </p>
      <p>Aftalen er indgået, når du har fået vores ordrebekræftelse på e-mail. Den indeholder din ordre og disse betingelser. Vi gemmer ordren, og du kan altid få den tilsendt igen. Aftalen indgås på dansk.</p>
      <p>Du skal være fyldt 18 år for at handle hos os.</p>
      <h2 id="betaling">4. Betaling</h2>
      <p>Du kan betale med {mobilnavnLangt()}, Visa, Mastercard, Apple Pay, Google Pay og Klarna. Betalingen håndteres af Stripe. Vælger du Klarna, ser du Klarnas betalingsmuligheder og vilkår, før du godkender.</p>
      <p>
        <strong>Vi trækker først pengene, når hele ordren er sendt.</strong> Når du bestiller, bliver beløbet reserveret på dit kort, i {mobilnavn()} eller hos Klarna. Bliver ordren annulleret, før den er sendt, bliver reservationen ophævet.
      </p>
      <p>Der er ingen gebyrer, uanset hvordan du betaler.</p>
      <h2 id="levering">5. Levering</h2>
      <p>
        Leveringen er gratis og tager normalt {inst.leveranstid} fra ordrebekræftelsen. Du får en e-mail med et nummer til at følge pakken, når varen er sendt. Varerne bliver sendt fra et lager i EU, så der kommer ingen told oveni.
      </p>
      <p>Vi leverer til hele Danmark undtagen Bornholm, Grønland og Færøerne. En ordre med en adresse der kan ikke gennemføres i kassen.</p>
      <p>
        Bliver varen forsinket, kan du give os en rimelig ekstra frist. Kommer varen ikke inden for den, kan du hæve købet og få alle pengene tilbage. Du kan hæve med det samme, hvis vi meddeler, at vi ikke kan levere, eller hvis du
        før købet har fortalt os, at levering på en bestemt dag var afgørende. Har du ikke fået varen senest 30 dage efter købet, kan du altid henvende dig og hæve købet.
      </p>
      <p>Er en vare udsolgt, efter at du har bestilt, får du besked med det samme. Du vælger så, om du vil vente eller annullere og få reservationen ophævet.</p>
      <h2 id="modtagelse">6. Når pakken kommer</h2>
      <p>
        Se pakken efter, når du modtager den. Er emballagen skadet, så tag et billede og skriv det gerne på fragtsedlen. Du mister ingen rettigheder, hvis du først opdager en skade senere.
      </p>
      <p>
        Hentes pakken ikke, eller kan den ikke afleveres, bliver den sendt tilbage til lageret. Vi betaler så dit beløb tilbage og trækker det, som returfragten faktisk har kostet. Vi viser gerne regningen. Var det vores eller
        transportørens fejl, betaler du ingenting.
      </p>
      <h2 id="fortrydelse">7. Fortrydelsesret{harReturret(inst.returdage) ? " og returret" : ""}</h2>
      <p>{returOpsummering(inst.returdage)}</p>
      <h3>Lovens fortrydelsesret, dag 1–{LOVENS_DAGE}</h3>
      <p>
        Fristen udløber {LOVENS_DAGE} dage efter den dag, du får varen. Har du bestilt flere varer i én ordre, regnes fristen fra den dag, du får den sidste. Falder fristens sidste dag på en lørdag, en helligdag, den 5. juni, den 24.
        december eller den 31. december, kan du vente til næste hverdag. Du kan også fortryde, før varen er kommet.
      </p>
      <p>
        <strong>Sådan fortryder du:</strong> Brug funktionen <a href={`${rod}/fortryd-aftale`}>Fortryd aftale</a>, som ligger nederst på alle sider. Du får straks en kvittering på e-mail. Du kan også skrive til{" "}
        <a href={`mailto:${b.mejl}`}>{b.mejl}</a> eller bruge <a href={`${rod}/returnering#formular`}>standardformularen</a>. Du skal ikke give en grund. Det er nok, at du sender beskeden, før fristen udløber. Det er ikke nok kun at
        nægte at modtage pakken.
      </p>
      <p>Du skal sende varen tilbage uden unødig forsinkelse og senest {LOVENS_DAGE} dage efter, at du har meddelt os, at du fortryder. {RETURLAGER}</p>
      <h3>Du betaler returfragten</h3>
      <p>
        Du betaler selv for at sende varen tilbage, og du har ansvaret for pakken, til den er fremme. Send den med et nummer, der kan spores, og gem kvitteringen. {STOR_REGEL} Så bestiller du selv en transport til returlageret, og den koster cirka{" "}
        {STOR_RETUR} Det står ved varen, om den er for stor til almindelig pakke.
      </p>
      <h3>Varens stand</h3>
      <p>
        Du må pakke varen ud og prøve den på samme måde som i en butik. Har du brugt den mere end det, og er den blevet mindre værd, kan vi trække værditabet fra beløbet. Send gerne varen i den originale emballage, og husk alle dele.
      </p>
      <h3>Tilbagebetaling</h3>
      <p>
        Du får alle beløb tilbage, som du har betalt, senest 14 dage efter, at du har meddelt os, at du fortryder. Vi kan vente med at betale, til vi har fået varen, eller til du har vist, at den er sendt. Pengene går tilbage samme vej,
        som du betalte. Er beløbet kun reserveret, bliver reservationen ophævet.
      </p>
      {harReturret(inst.returdage) && (
        <>
          <h3>
            Vores returret, dag {LOVENS_DAGE + 1}–{inst.returdage}
          </h3>
          <p>
            Efter lovens frist kan du stadig returnere en vare, der er ubrugt, komplet og i den originale emballage. Skriv til os, før du sender den, og send den senest 7 dage efter, at du har fået returadressen. Vi betaler varens pris
            tilbage og trækker {FRADRAG_PROCENT} % for håndtering. Fradraget gælder aldrig inden for lovens {LOVENS_DAGE} dage.
          </p>
        </>
      )}
      <h3>Undtagelser</h3>
      <p>Du kan ikke fortryde køb af varer, der er lavet efter dine mål, eller forseglede varer, der af hygiejniske grunde ikke kan returneres, når du har brudt forseglingen.</p>
      <h2 id="reklamation">8. Reklamationsret</h2>
      <p>
        Købelovens regler om mangler gælder, når du handler hos os. Du har 2 års reklamationsret. Er der en fejl ved varen, som var der, da du fik den, kan du efter omstændighederne få den repareret, få en ny, få et afslag i prisen eller
        få pengene tilbage. En fejl, der viser sig det første år, regnes normalt for at have været der fra starten.
      </p>
      <p>
        Skriv til os inden for rimelig tid, efter at du har opdaget fejlen. Skriver du inden for 2 måneder, er det altid i tide. Send ordrenummer, en kort beskrivelse og gerne billeder til <a href={`mailto:${b.mejl}`}>{b.mejl}</a>. Vent
        med at sende varen, til du har hørt fra os. Er din reklamation berettiget, betaler vi fragten og andre rimelige udgifter.
      </p>
      <p>
        EU har en fælles meddelelse om den lovbestemte garanti. Du finder den ved hver vare, i kassen og på siden <a href={`${rod}/reklamation`}>Reklamation</a>.
      </p>
      <h2 id="personoplysninger">9. Personoplysninger</h2>
      <p>
        Vi bruger dine oplysninger til at gennemføre købet. Læs mere i vores <a href={`${rod}/privatlivspolitik`}>privatlivspolitik</a>.
      </p>
      <h2 id="klage">10. Klage</h2>
      <p>
        Skriv først til os på <a href={`mailto:${b.mejl}`}>{b.mejl}</a>. Vi svarer normalt inden for 1–2 hverdage. Kan vi ikke finde en løsning sammen, kan du få gratis hjælp hos Forbruger Europa, som hjælper danske forbrugere med klager
        over virksomheder i andre EU-lande: <a href="https://www.forbrugereuropa.dk">forbrugereuropa.dk</a>.
      </p>
      <p>
        Vi er en svensk virksomhed. Du kan derfor også klage til Allmänna reklamationsnämnden, Box 174, 101 23 Stockholm, Sverige: <a href="https://www.arn.se">arn.se</a>. Vi følger nævnets afgørelser.
      </p>
      <h2 id="lov">11. Lovvalg</h2>
      <p>Køb foretaget af forbrugere i Danmark er omfattet af dansk ret, og en sag kan anlægges ved en dansk domstol.</p>
      <h2 id="aendringer">12. Ændringer</h2>
      <p>De betingelser, der gjaldt, da du bestilte, gælder for din ordre. Betingelserne er senest ændret den {VILKAAR_DATO}</p>
    </>
  );
}

/** Lagens standardformular (forbrugeraftalelovens bilag 3). Orden är lagens egna. */
export function Fortrydelsesformular() {
  const b = bolag();
  return (
    <>
      <p>
        <strong>Standardfortrydelsesformular</strong>
        <br />
        (denne formular udfyldes og returneres kun, hvis fortrydelsesretten gøres gældende)
      </p>
      <ul>
        <li>
          Til {b.namn}, Fyndplats, {adresselinje() ?? "[adressen mangler]"}, {b.mejl}:
        </li>
        <li>Jeg/vi (*) meddeler herved, at jeg/vi (*) ønsker at gøre fortrydelsesretten gældende i forbindelse med min/vores (*) købsaftale om følgende varer (*)</li>
        <li>Bestilt den (*)/modtaget den (*)</li>
        <li>Forbrugerens navn (Forbrugernes navne)</li>
        <li>Forbrugerens adresse (Forbrugernes adresse)</li>
        <li>Forbrugerens underskrift (Forbrugernes underskrifter) (kun hvis formularens indhold meddeles på papir)</li>
        <li>Dato</li>
      </ul>
      <p>(*) Det ikke relevante udstreges</p>
    </>
  );
}
