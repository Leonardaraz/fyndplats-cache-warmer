import { TOTAL_SUMMARY, RETURLAGER, RETURADRESS_NAR, EJ_UTHAMTAT_AVGIFT_KR } from "../../lib/retur-policy";
import { SKRYMMANDE_RETURKOSTNAD } from "../../lib/retur-frakt";
import { delaIStycken } from "../../lib/stycken";

// Köpvillkorens text, punkt 1–12. EN text för två läsare: sidan /kopvillkor och
// pdf:en som följer med orderbekräftelsen (lib/villkorsbilagor.ts). Lagen kräver
// att kunden får villkoren i en form som går att spara, så de får aldrig säga
// olika saker.
//
// Pdf:en läser elementen med lib/pdf-block.ts, som kan h2, p, div, ul, li,
// strong, a och br. Ett annat element stoppar provet i lib/villkorsbilagor.test.ts:
// lägg till det i läsaren, annars skickas mejlet utan bilagor.

/** Datumet på sidan och i pdf:en. Ändras när villkorstexten ändras. */
export const VILLKOR_DATUM = "23 december 2026";

export function Villkorstext({ ankare }: { ankare?: string }) {
  return (
    <>
      <p>Genom att slutföra ett köp hos Fyndplats godkänner du dessa villkor. Vi rekommenderar att du läser igenom dem innan beställning. Har du frågor är du alltid välkommen att <a href="/kontaktaoss">kontakta oss</a>.</p>

      <h2 id="saljare" className={ankare}>1. Säljare</h2>
      <div className="callout">
        <p>
          <strong>Fyndplats</strong><br />
          Bergviksgatan 10<br />
          152 44 Södertälje, Sverige<br />
          Organisationsnummer: 950914-4037<br />
          Momsregistreringsnummer: SE950914403701<br />
          E-post: <a href="mailto:info@fyndplats.com">info@fyndplats.com</a><br />
          Telefon: +46 73 663 09 90
        </p>
      </div>

      <h2 id="priser" className={ankare}>2. Priser och moms</h2>
      <p>Alla priser anges i svenska kronor (SEK) inklusive moms (25 %). Eventuella fraktkostnader tillkommer och redovisas alltid tydligt i kassan innan du slutför ditt köp.</p>
      <p>Vi reserverar oss för uppenbara prisfel. Har en vara fått ett pris som tydligt är fel kontaktar vi dig innan vi skickar den, och du väljer om du vill köpa till rätt pris eller avbryta utan kostnad.</p>
      <p>Skulle en vara visa sig vara slut efter att du fått orderbekräftelsen meddelar vi dig direkt. Du väljer då om du vill vänta på en ny leverans eller häva köpet och få tillbaka hela beloppet. Dina övriga rättigheter enligt konsumentköplagen, till exempel rätt till skadestånd, påverkas inte.</p>

      <h2 id="bestallning" className={ankare}>3. Beställning och avtal</h2>
      <p>Avtal mellan dig och Fyndplats ingås när vi bekräftat din beställning via e-post. För att handla hos oss ska du vara minst 18 år, alternativt ha målsmans godkännande.</p>
      <p>Du ansvarar för att de uppgifter du lämnar vid beställning är korrekta. Felaktig adress eller kontaktinformation kan medföra att paketet inte når fram – se även punkt 6 om ej uthämtade paket.</p>

      <h2 id="betalning" className={ankare}>4. Betalning</h2>
      <p>Du kan betala med kort (Visa, Mastercard, American Express), Apple Pay, Google Pay eller <strong>Klarna</strong>. Kort, Apple Pay och Google Pay hanteras av vår betaltjänstleverantör <strong>Stripe</strong>. Väljer du Klarna visar Klarna i kassan vilka betalsätt du kan välja och villkoren för dem, innan du godkänner köpet.</p>
      <p>Klarnas fullständiga villkor hittar du på <a href="https://www.klarna.com/se/" target="_blank" rel="noopener noreferrer">klarna.com/se</a>. När du betalar med Klarna sker betalningen direkt till Klarna, och eventuell återbetalning hanteras också av Klarna. Har du betalat med kort, Apple Pay eller Google Pay går en återbetalning tillbaka till samma kort.</p>

      <h2 id="leverans" className={ankare}>5. Leverans och leveranstid</h2>
      <p>Normal leveranstid är <strong>3–6 arbetsdagar</strong> från det att beställningen bekräftats. Leveranstiden kan variera beroende på produkt, lager och säsong. Aktuell leveranstid visas i kassan och uppdaterad status skickas via e-post.</p>
      <p>Fri frakt erbjuds vid köp över <strong>499 kr</strong>. Vid mindre köp är frakten <strong>19 kr</strong>, och den visas alltid i kassan innan du betalar.</p>
      <p><strong>EU-lager:</strong> samtliga produkter vi säljer skickas från lager <strong>inom EU</strong>. Din beställning omfattas därför inte av EU:s nya importtull eller förtullningsavgift för paket som skickas in i EU utifrån (gäller från och med 1 juli 2026). Detta avser import-/förtullningsavgifter – moms (25 %) ingår alltid i priset och frakt redovisas enligt ovan. Mer information finns på sidan <a href="/eu-lager-garanti">EU-lager &amp; tull</a>.</p>
      <p><strong>Om leveransen dröjer:</strong> levererar vi inte i tid kan du ge oss en skälig extra tid. Kommer varan inte inom den kan du häva köpet.</p>
      <p>Du kan häva direkt om vi meddelar att vi inte kan leverera, om du före köpet sagt till oss att leverans senast en viss dag var avgörande, eller om förseningen annars har väsentlig betydelse för dig. Har du inte fått varan inom <strong>30 dagar</strong> från beställningen kan du alltid häva utan att först ge oss extra tid. Vid hävning får du tillbaka hela beloppet, inklusive frakt. Du kan också använda ångerrätten redan innan varan levererats. Kontakta oss på <a href="mailto:info@fyndplats.com">info@fyndplats.com</a>.</p>

      <h2 id="ej-uthamtade" className={ankare}>6. Ej uthämtade paket</h2>
      <p>Du ansvarar för att hämta ut ditt paket inom angiven tid (normalt 7–14 dagar hos ombud) och för att ta emot det vid hemleverans. Hämtas paketet inte ut, eller tas det inte emot, går det i retur till leverantörens lager och köpet räknas som hävt. Vi betalar då tillbaka det du betalat, minus den <strong>faktiska returfrakten</strong> (det fraktbolaget tar för att skicka tillbaka paketet) och en <strong>hanteringsavgift på {EJ_UTHAMTAT_AVGIFT_KR} kr</strong>. Vi visar gärna vad returfrakten kostade.</p>
      <p>Har du meddelat att du ångrar köpet (se punkt 7) innan paketet gick i retur gäller ångerrätten: då drar vi bara av returfrakten och tar <strong>ingen</strong> hanteringsavgift. Kom paketet för sent från oss, eller berodde det på oss att det inte gick att hämta ut, tar vi inte ut något.</p>

      <h2 id="angerratt" className={ankare}>7. Ångerrätt och öppet köp</h2>
      <p>{TOTAL_SUMMARY}</p>
      <p>Du har <strong>14 dagars ångerrätt</strong> enligt lag om distansavtal (2005:59), räknat från den dag du tog emot produkten. Vill du ångra ditt köp meddelar du oss inom 14 dagar och returnerar varan inom ytterligare 14 dagar. Ångerrätten gäller <strong>även innan varan hunnit levereras</strong> – du kan ångra dig så snart beställningen lagts.</p>
      <p>Under ångerfristen har du rätt att undersöka produktens egenskaper och funktion på motsvarande sätt som du skulle kunna göra i en fysisk butik. Har produkten hanterats i större omfattning än vad som varit nödvändigt för att fastställa dess egenskaper och funktion kan ett skäligt <strong>värdeminskningsavdrag</strong> göras på återbetalningen. Vi rekommenderar att originalförpackningen sparas och används vid retur när det är möjligt.</p>
      <p>Du utövar enklast din ångerrätt via vår <strong>ångerfunktion</strong> på sidan <a href="/angra-kop">Ångra köp</a> – ange din e-postadress och ditt ordernummer, välj vilka artiklar du vill ångra och skicka. Du får då direkt ett <strong>automatiskt mottagningskvitto</strong> med ärendenummer. Du kan även meddela oss via e-post till <a href="mailto:info@fyndplats.com">info@fyndplats.com</a> eller använda <a href="#angerblankett">ångerblanketten</a>, som också följer med din orderbekräftelse.</p>
      <p>Utöver den lagstadgade ångerrätten erbjuder Fyndplats frivilligt <strong>30 dagars öppet köp</strong> på alla produkter, räknat från den dag du tog emot leveransen. Det innebär att du har 30 dagar på dig att meddela oss att du vill returnera varan.</p>
      <p>För öppet köp under <strong>dag 15–30</strong> ska produkten vara oanvänd, komplett och i säljbart skick, och originalförpackningen ska finnas kvar när den utgör en del av produkten eller behövs för säker retur. Returen ska anmälas skriftligt med ordernummer innan varan skickas tillbaka, och skickas spårbart med spårningsnummer meddelat till oss.</p>
      <p>Under dag 15–30 återbetalas produktens pris; vad kunden betalat för leveransen till sig återbetalas inte. Returen ska postas inom <strong>7 dagar</strong> från att du fått returadressen; den lagstadgade fristen på 14 dagar under ångerrätten påverkas inte. På returer under dag 15–30 dras en <strong>bearbetningsavgift på 10 %</strong> av vad kunden betalat för produkten — avgiften gäller aldrig under den lagstadgade ångerfristen dag 1–14.</p>
      <p>Är produkten ofullständig eller inte längre i säljbart skick kan avdrag göras på återbetalningen. Lagens undantag – till exempel förseglade hygienartiklar och specialtillverkade produkter – gäller även här (se sidan <a href="/returer">Returer</a>).</p>
      <p><strong>Returfrakten betalas av kunden.</strong> {RETURLAGER}</p>
      <p>Du anmäler returen via vår <a href="/angra-kop">ångerfunktion</a> eller via mejl till <a href="mailto:info@fyndplats.com">info@fyndplats.com</a>. {RETURADRESS_NAR} Du bokar själv hos valfri transportör som tar emot varans storlek och vikt (vi rekommenderar spårbar leverans).</p>
      {/* Samma upplysning, ord för ord, i två stycken i stället för ett på 98 ord
          (lib/stycken.ts). Regeln först, sedan vad returen kostar. */}
      {delaIStycken(SKRYMMANDE_RETURKOSTNAD).map((t, i) => <p key={i}>{t}</p>)}
      <p><strong>Om returpaketet försvinner:</strong> packa varan väl, skicka spårbart och spara inlämningskvittot. Kan du visa att du lämnat in paketet står Fyndplats för risken om det försvinner eller skadas på vägen, om det inte beror på bristfällig förpackning eller fel adress. Det gäller returer du anmält inom den lagstadgade ångerfristen på 14 dagar.</p>
      <p>Under det frivilliga öppna köpet dag 15–30 står du själv för risken tills returen är framme hos returlagret. Skickar du tillbaka en <strong>felaktig eller skadad vara</strong> (reklamation, se punkt 8) står Fyndplats för både returfrakten och risken. Har varan skadats på vägen till dig, kontakta oss gärna inom 7 dagar så löser vi det snabbt. Din reklamationsrätt enligt punkt 8 påverkas inte.</p>
      <p>Återbetalning sker till ursprungligt betalmedel inom <strong>2–3 arbetsdagar</strong> efter att vi tagit emot och kontrollerat returen. Hur snabbt beloppet syns på kontot beror därefter på kundens bank. Lagens yttersta frist enligt 2 kap. 14 § distansavtalslagen gäller oavsett.</p>
      <p>Vid användning av den lagstadgade ångerrätten sker återbetalningen utan onödigt dröjsmål och senast inom den tid som följer av lag. För varor får Fyndplats hålla inne återbetalningen tills vi har fått tillbaka varan eller kunden har visat att varan har skickats tillbaka, beroende på vilket som inträffar först. Ångrar du hela köpet återbetalas även vad du betalat för vår billigaste standardleverans; har du valt ett dyrare leveranssätt återbetalas inte merkostnaden jämfört med standardleveransen.</p>
      <p>Fullständig information om hur du genomför en retur, vilka villkor som gäller och eventuella undantag (till exempel hygienprodukter) hittar du på sidan <a href="/returer">Returer &amp; ångerrätt</a>.</p>

      <h2 id="reklamation" className={ankare}>8. Reklamation och garanti</h2>
      <p>Enligt <strong>konsumentköplagen (2022:260)</strong> har du tre (3) års reklamationsrätt på fel som fanns vid leverans. Fel som visar sig inom de första två åren antas ha funnits vid leverans, om inte annat kan bevisas.</p>
      <p>Reklamationen ska göras inom <strong>skälig tid</strong> efter att felet upptäckts – ett meddelande inom <strong>två månader</strong> räknas alltid som i rätt tid. Reklamationsrätten är fristående från ångerrätten och det öppna köpet, och gäller långt efter att de 30 dagarna löpt ut. Vid godkänd reklamation åtgärdar vi felet i första hand genom reparation eller utbyte. Är det inte möjligt erbjuder vi prisavdrag eller hävning av köpet.</p>
      <p>Reklamera genom att skicka ett e-postmeddelande till <a href="mailto:info@fyndplats.com">info@fyndplats.com</a> med ordernummer, beskrivning av felet samt foton. <strong>Skicka inte tillbaka en felaktig eller skadad vara innan vi bett dig om det</strong> — vi återkommer med hur returen ska gå till, och du slipper lägga ut för en frakt i onödan. Vid godkänd reklamation står Fyndplats för returkostnaden.</p>

      <h2 id="force-majeure" className={ankare}>9. Force majeure</h2>
      <p>Fyndplats är befriat från ansvar vid omständigheter utanför vår kontroll som vi inte rimligen kunnat förutse, däribland krig, naturkatastrof, arbetskonflikt, myndighetsbeslut, störningar i kommunikation eller transport, samt liknande omständigheter som väsentligt försvårar fullgörandet av avtalet.</p>

      <h2 id="personuppgifter" className={ankare}>10. Personuppgifter</h2>
      <p>Vi hanterar dina personuppgifter i enlighet med GDPR. Mer information om vilka uppgifter vi samlar in, hur de används och dina rättigheter finns i vår <a href="/sekretesspolicy">Sekretesspolicy</a>.</p>

      <h2 id="tvistelosning" className={ankare}>11. Tvistelösning</h2>
      <p>Vi följer alltid <strong>Allmänna reklamationsnämndens (ARN)</strong> rekommendationer vid tvist. Om vi inte kommer överens i en reklamation kan du vända dig till ARN för opartisk prövning:</p>
      <div className="callout">
        <p>
          <strong>Allmänna reklamationsnämnden (ARN)</strong><br />
          Box 174, 101 23 Stockholm<br />
          Webbplats: <a href="https://www.arn.se" target="_blank" rel="noopener noreferrer">www.arn.se</a>
        </p>
      </div>
      {/* EU:s ODR-plattform låg här till 2026-09-10. Den stängde 20 juli 2025
          (förordning (EU) 2024/3228 upphävde 524/2013), och ec.europa.eu/consumers/odr
          omdirigerar numera till kommissionens egen nedläggningsnotis — vi skickade
          alltså en kund med en tvist till en sida som säger att vägen inte finns.
          Skyldigheten att länka dit föll med samma förordning. ARN ligger kvar; den
          följer av 5 § lagen (2015:671) om alternativ tvistlösning i konsument-
          förhållanden och är oförändrad. För gränsöverskridande köp pekar vi nu på
          ECC-nätverkets svenska kontor i stället. */}
      <p>Har du handlat från ett annat EU-land, Norge eller Island kan du få kostnadsfri rådgivning och hjälp med medling av <strong>Konsument Europa (ECC Sverige)</strong>, som drivs av Konsumentverket:</p>
      <p><a href="https://www.konsumenteuropa.se" target="_blank" rel="noopener noreferrer">www.konsumenteuropa.se</a></p>
      <p>Vid eventuell domstolsprövning tillämpas svensk lag och tvisten avgörs av svensk allmän domstol.</p>

      <h2 id="andring" className={ankare}>12. Ändring av villkor</h2>
      <p>Fyndplats förbehåller sig rätten att uppdatera dessa villkor. Den senaste versionen finns alltid på sidan <a href="/kopvillkor">Köpvillkor</a>. För redan lagda beställningar gäller de villkor som var i kraft vid köptillfället.</p>
    </>
  );
}
