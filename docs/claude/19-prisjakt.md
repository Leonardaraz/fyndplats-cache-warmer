## Prisjakt: artikelnummer och märke till butikens hemliga flöde (2026-10-28)

Prisjakt matchade 9 av 6 818 erbjudanden. Deras produktsidor för Aosom-varor
heter märke plus Aosoms artikelnummer. ☠️ **Leonards beslut 2026-10-28: i
Prisjakt-flödet, och bara där, är `g:brand` varans riktiga märke och `g:mpn`
Aosoms artikelnummer.** Det är ett medvetet undantag från två husregler (märket
är Fyndplats, artikelnumret når aldrig kunden), och flödet med uppgifterna finns
bara på en hemlig adress i butiken. Adressen och koden står inte här; se
butikens `CLAUDE.md` (grenen `headless-site`).

`GET /api/prisjakt-artiklar` → `lib/feed/prisjakt-artiklar.ts` ger butiken
Wix-variant-id → `{ mpn, marke }` för alla Aosom- och VEVOR-rader, när flödet byggs.

**VEVOR är med sedan 2026-12-28 (Leonards ja samma dag).** Butiken visar redan
märket VEVOR, också i flödena, men artikelnumret saknades. Mätt i Business Center
samma dag: 16 730 erbjudanden, 789 matchade. Av 160 avlästa matchningar var 60
VEVOR-varor, alla med EAN, och bara 590 av 10 125 VEVOR-varianter har en. Av 149
slumpvis valda omatchade VEVOR-varor hade 37 (25 %) en produktsida hos Prisjakt
med samma artikelnummer, 33 av dem med ändelsen (V0, V2 …) kvar, så hela numret
skickas. De 37 och två Aosom-varor matchades för hand i Business Center, och
Prisjakt godkände alla 39 inom en minut. Av 82 slumpvis valda omatchade
Aosom-varor hade tre en sida med rätt märke: där är det produktsidorna hos
Prisjakt som saknas. Butiken behöver ingen ändring, den läser posten per
variant-id.

Kvittot, nästa flödesbygge samma natt (01:38 svensk tid): 16 362 varor i flödet
och `g:mpn` på 15 529 av dem, mot 6 324 bygget före. Motorn gav 20 999 poster ur
5 896 Aosom-rader och 11 726 VEVOR-rader på 23 sekunder.

Fem egenskaper som inte ska tas bort:

1. ☠️ **Bara `REVIEW_INGEST_SECRET`, inte `CRON_SECRET`.** Svaret bär numren i
   klartext. CRON_SECRET finns i GitHub Actions, vars loggar är publika, och en
   workflow som anropade rutten hade kunnat skriva numren dit. Jämförelsen tar
   lika lång tid oavsett var en fel nyckel skiljer sig.
2. ☠️ **`Cache-Control: no-store`, och loggraden bär bara antal.** Inget nummer,
   ingen adress, och inget felmeddelande från Aosom-flödet, vars adress är hemlig
   (`flodetFel` i svaret i stället).
3. **Per variant, ur `aosomArtikelbild`.** En sida med en artikel nycklas på
   mappningens enda `wixVariantId`, och på produkten när det saknas. En
   sammanslagen sida ger varje färg sin egen artikel. En tvetydig sida, ett
   nummer som inte ser ut som ett och en nyckel som två rader ger olika svar får
   ingenting.
4. ☠️ **Märket gissas aldrig.** Det tas ur adressen till Aosoms egen produktsida
   (`markeUrAosomUrl`, samma som GPSR-fliken): Aosom-flödets adress för
   artikeln först, mappningens `sourceUrl` bara när den slutar på samma artikel
   (`~<artikel>.html`, en ommappad rad kan bära en gammal adress), sist
   `lib/gpsr/aosom-data.json`. Utan träff blir märket `null`, och butiken låter
   Fyndplats stå. ☠️ "Aosom" räknas inte som märke (Leonard 2026-10-28,
   oavsett stora eller små bokstäver): nästa källa prövas, annars `null`, och
   artikelnumret följer med ändå. Regeln bor i `markeFor`, inte i
   `markeUrAosomUrl`, som produktsidornas GPSR-flik också läser.
5. **Ett Aosom-flöde som faller stoppar inte svaret.** Numren kommer ur
   mappningarna, och märket ur de två reservkällorna.

`rakning` i svaret säger hur många rader, märken (per källa), tvetydiga sidor och
krockar körningen gav. Testerna använder bara påhittade nummer (`TEST-…`).

### Felaktiga matchningar: så hittas och rättas de (2026-12-28)

Leonard samma dag: "fixa felen". Alla 828 matchningar jämfördes med Prisjakts
produktsidor. 49 låg fel: fyra olika soffbord på en och samma sida, fem
kontorsstolar på en annan, en garderob på ett plåtskåp.

- **Så hittas de.** Produktsöket i Business Center träffar också artikelnummer och
  EAN som inte syns på produktsidan, och våra egna uppgifter hamnar inte där bara
  för att varan är kopplad. Sök på varans artikelnummer, sedan på dess EAN. Kommer
  sidan varan ligger på inte upp är matchningen misstänkt, och då avgör namn, mått
  och färg. 695 av 828 stämde på artikelnumret.
- **Finns rätt sida: matcha om.** En ny matchning flyttar varan också när den redan
  är kopplad, klart inom någon minut. Sex varor flyttades så, och tre omatchade
  kopplades på exakt artikelnummer.
- ☠️ **En matchning går inte att ta bort.** Business Center har ingen sådan
  funktion. Finns ingen rätt sida återstår "Föreslå ny produkt" med märke,
  artikelnummer, EAN och det som skiljer varorna åt. 43 förslag är skickade.
  Panelen visar dem inte efteråt, så kvittot är att varan byter sida. Texten har en
  gräns: 287 tecken nekades ("Invalid additional informations"), 216 gick.
- **Vår egen kod kan vara orsaken.** Tre EAN i butikens `lib/feed/prisjakt-gtin.ts`
  står hos Prisjakt på andra varors sidor. De tas bort i butikens #1005. En kod som
  hamnar på fel sida ska alltid bort därifrån, annars drar flödet tillbaka varan.
- Produkter från märket Northio är samma varor under ett annat märke. Matcha inte
  mot dem.

### Matchningen för hand: 4 169 av 16 411 varor (2026-12-28)

Leonard samma dag: "Kan du matcha alla manuellt". Före var 840 matchade.

- **Prisjakt själva tog omkring 500.** De läste flödet med VEVOR-numren 08:19 och
  var klara sju minuter senare, med 1 356 matchade.
- **Resten söktes en och en på artikelnummer och EAN** i Business Center, och
  kopplades när numret stod på en sida av rätt märke. 3 002 skickades, och 2 999 låg
  på rätt sida vid kontrollen 09:06. Tre var inte klara.
- **VEVOR:** hela numret först, sedan utan `V` och siffran sist. **Aosom:** numret
  och märket i sidans namn. Saknar numret färgkod avgör mått och färg, och är något
  av dem fel kopplas varan inte.
- ⚠️ **De 12 242 som är kvar har ingen säker sida hos Prisjakt.** 6 214 VEVOR- och
  5 206 Aosom-varor gav ingen säker träff, och omkring 800 saknar artikelnummer. Ny
  matchning ger inget förrän Prisjakt lägger upp fler sidor.
- 142 av dem finns bara under märket Northio och är inte kopplade.
- Business Center visar inte artikelnumren. De lästes ur vårt eget flöde i samma
  webbläsare. Adressen hämtas ur panelen och skrivs aldrig ut.
