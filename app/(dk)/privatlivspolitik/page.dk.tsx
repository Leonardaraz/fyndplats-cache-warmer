import Link from "next/link";
import { Side, tekstMeta } from "../../../components/dk/side";
import { mobilnavn } from "../../../lib/dk/betalsaet";
import { adresselinje, bolag } from "../../../lib/dk/butik";

export const generateMetadata = tekstMeta("/privatlivspolitik", "Privatlivspolitik", "Sådan bruger Fyndplats dine personoplysninger: hvad vi gemmer, hvorfor, hvor længe, hvem der får dem, og dine rettigheder.");

export default function Privatlivspolitik() {
  const b = bolag();
  return (
    <Side maerke="Dine oplysninger" titel="Privatlivspolitik" led="Vi bruger kun dine oplysninger til at gennemføre dit køb, hjælpe dig bagefter og følge loven. Vi sælger dem aldrig, og vi sender ikke reklame, uden at du har bedt om det.">
      <h2>Hvem har ansvaret?</h2>
      <p>
        {b.namn}, {adresselinje() ?? "[adressen mangler]"}, {b.registrering}, er dataansvarlig for dine oplysninger på fyndplats.dk. Skriv til <a href={`mailto:${b.mejl}`}>{b.mejl}</a>, hvis du har spørgsmål.
      </p>
      <h2>Hvad bruger vi, og hvorfor?</h2>
      <ul>
        <li>
          <strong>Når du køber:</strong> navn, adresse, e-mail, telefonnummer, varer, beløb og betalingsmåde. Vi bruger dem til at levere varen, sende ordrebekræftelse og besked om pakken og betale penge tilbage. Grundlaget er aftalen med dig
          (databeskyttelsesforordningens artikel 6, stk. 1, litra b).
        </li>
        <li>
          <strong>Når du skriver til os:</strong> det, du skriver, og dine kontaktoplysninger. Vi bruger dem til at svare dig. Grundlaget er vores legitime interesse i at hjælpe kunderne (litra f), eller aftalen, hvis det handler om et køb.
        </li>
        <li>
          <strong>Når du beder om besked om en udsolgt vare:</strong> din e-mail. Vi sender én mail, når varen er på lager igen, og så sletter vi adressen. Kommer varen ikke igen, sletter vi den efter et år (litra b).
        </li>
        <li>
          <strong>Når du tilmelder dig nyhedsbrevet:</strong> din e-mail, teksten, du sagde ja til, og tidspunktet. Vi sender tilbud, nye varer og gode råd, og en påmindelse, når du efterlader varer i kurven. Til påmindelsen gemmer vi kurven i højst et døgn,
          fra du har skrevet din e-mail i kassen. Grundlaget er dit samtykke (litra a), og du kan trække det tilbage med linket i hver mail. Derefter gemmer vi beviset for samtykket i to år, så vi kan vise, at du sagde ja (litra f). Er du ikke
          tilmeldt, gemmer vi ikke din e-mail i kassen, før du trykker på Betal.
        </li>
        <li>
          <strong>Når du skriver en omtale:</strong> dine initialer, karakteren, teksten og ordrenummeret. Vi viser initialerne, karakteren og teksten på varen, så andre kan vælge rigtigt (litra f). Skriv til os, hvis du vil have din omtale fjernet.
        </li>
        <li>
          <strong>Når du logger ind på Min konto:</strong> din e-mail, dine ordrer hos os og dit medlemsniveau. Vi sender en kode til adressen, og der er ingen adgangskode. Koden og din IP-adresse gemmer vi kun i omskrevet form, og de bliver slettet efter
          to døgn (litra b).
        </li>
        <li>
          <strong>Når du fortryder:</strong> navn, e-mail, ordrenummer og tidspunktet. Loven kræver, at vi modtager meddelelsen og kvitterer for den (litra c).
        </li>
        <li>
          <strong>Regnskab:</strong> svensk lov kræver, at vi gemmer oplysninger om køb i syv år (litra c).
        </li>
        <li>
          <strong>Når du besøger siden:</strong> hvilke sider der bliver vist, land, type af enhed og hvor besøget kom fra. Tallene bliver samlet uden cookies og uden at vi kan se, hvem du er. Vi bruger dem til at gøre siden bedre (litra f).
        </li>
        <li>
          <strong>Sikkerhed:</strong> din IP-adresse, i kort tid, så vi kan stoppe misbrug (litra f).
        </li>
      </ul>
      <h2>Hvem får oplysningerne?</h2>
      <ul>
        <li>
          <strong>Stripe</strong> håndterer betalingen. Betaler du med {mobilnavn()} eller Klarna, får de også de oplysninger, betalingen kræver. De har selv ansvaret for, hvordan de bruger dem. Vi ser aldrig dit kortnummer.
        </li>
        <li>
          <strong>Vores leverandør og lager i EU</strong> og <strong>transportøren</strong> får navn, adresse, telefonnummer og e-mail, så varen kan komme frem.
        </li>
        <li>
          <strong>Wix</strong> (ordrer), <strong>Vercel</strong> (websted) og <strong>Resend</strong> (e-mail) behandler oplysninger for os efter databehandleraftaler.
        </li>
        <li>
          <strong>Myndigheder</strong>, når loven kræver det.
        </li>
      </ul>
      <p>Nogle af dem ligger uden for EU, for eksempel i USA. Så bliver oplysningerne beskyttet af EU-Kommissionens standardkontrakter eller en afgørelse om tilstrækkelig beskyttelse.</p>
      <h2>Hvor længe gemmer vi dem?</h2>
      <p>Oplysninger om køb bliver gemt i syv år, fordi loven kræver det. E-mails til kundeservice sletter vi senest tre år efter, at sagen er slut. Oplysninger om misbrug sletter vi efter 30 dage.</p>
      <h2>Dine rettigheder</h2>
      <p>
        Du kan få at vide, hvilke oplysninger vi har om dig, få dem rettet eller slettet, få brugen begrænset, få dem udleveret og gøre indsigelse. Skriv til <a href={`mailto:${b.mejl}`}>{b.mejl}</a>, så svarer vi inden for en måned.
        Oplysninger, som loven kræver, at vi gemmer, kan vi ikke slette før tid.
      </p>
      <p>
        Er du utilfreds med vores svar, kan du klage til Datatilsynet i Danmark, <a href="https://www.datatilsynet.dk">datatilsynet.dk</a>, eller til den svenske myndighed Integritetsskyddsmyndigheten, <a href="https://www.imy.se">imy.se</a>.
      </p>
      <p>
        Læs også om <Link href="/cookies">cookies</Link>.
      </p>
    </Side>
  );
}
