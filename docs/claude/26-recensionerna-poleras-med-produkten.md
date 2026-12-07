## Recensionerna poleras med produkten (2026-10-30)

Leonard: *"den som polerar produkterna fixar allt o sen fixar recensionerna till
produkten som ett steg"*, och sedan *"recensionerna inte kmr missas"*. Poleringsrundan har
steg 7, Recensionerna (`docs/seo-polish-runbook.md`). Workflowen **"Polering —
recensionerna till rundans produkter"** (`polish-recensioner.yml`, `las` · `torr` ·
`skriv` · `kvar`) → `/api/admin/polish-recensioner` → `lib/reviews/polering.ts`. `las`
committar `recensioner-kalla.json` till rundans katalog, och rundan beslutar varje
väntande recension i `recensioner.json` (översatt publiceras, dold avvisas).

Mätt 2026-10-30 i `FyndplatsImportedReviews`: 5 504 VEVOR-produkter med 33 306 väntande
recensioner (högst 15 per produkt) och 329 Aosom-produkter med 1 759 (högst 30). Av
Aosom-produkterna var 263 publicerade, med 1 451 väntande recensioner som ingen beslutat
om: ingen hade gått tillbaka till dem efter rundorna.

Tre spärrar mot att recensionerna missas:

1. ☠️ **"Polering — skriv en runda till Wix" prövar recensionerna för varje produkt i
   planen** innan den skriver något, och `skriv` vägrar om en produkt har väntande
   recensioner utan beslut. En saknad `recensioner.json` räknas som inga beslut. Efter
   produkterna skriver den recensionerna (också i läget `stampla`).
2. ☠️ **En VEVOR-recension bär sin artikel** (`vevorArtikel`, satt av importen sedan
   2026-10-30). Utan den läses artikeln ur avläsningarna, som bara bär sidans senaste
   recensioner, och en äldre rad blir okänd när VEVOR fått nya.
3. **Restlistan** (`kvar`): publicerade produkter med väntande recensioner att besluta,
   för en egen recensionsrunda. Den fångar recensioner som blir väntande efter poleringen.

Sex egenskaper som inte ska tas bort:

1. ☠️ **Varje väntande recension på rundans produkter får ett beslut.** Prövningen gäller
   rundans alla produkter (`produkter` i anropet), inte bara dem i `recensioner.json`.
   Annars hade en glömd produkt gått igenom.
2. ☠️ **Allt eller inget.** Faller ett beslut i prövningen skrivs ingenting i hela anropet.
3. ☠️ **Besluten gäller produktens egen rad.** Samma id kan finnas på flera produkter.
4. ☠️ **Butikens egna kunders omdömen rörs inte.** Leonard godkänner dem i `/admin/reviews`.
5. ☠️ **På en VEVOR-produkt beslutas bara recensioner om produktens egna artiklar.**
   En produkt räknas som VEVOR när en av dess recensioner kommer från VEVOR. Artikeln är
   radens egen, annars avläsningarnas (`artikelPerText`), som verktyget för recensioner
   om en annan artikel läser. En rad om en annan artikel, eller vars artikel inte går att
   avgöra, tas inte med och kan inte beslutas här. Skälet: en översättning publicerar
   raden, och det verktyget rör aldrig en publicerad rad.
6. **Svaret och loggen bär bara kort, id, antal och skäl.** Läsningen bär
   originaltexterna, som redan är publika hos leverantören, utan namn och land och med
   artikelnummerformer redigerade.
7. ☠️ **Ett namn i originaltexten redigeras bort före commit** (`utanNamn`: recensentens
   eget namn, eller ett namn efter en hälsning sist i texten), och raden kan bara döljas.
   `recensioner-kalla.json` committas till det publika repot, och husets regel sedan
   2026-09-30 är att en sådan recension stryks.

Granskningen 2026-10-30 lade till två spärrar till: återläsningen fäller en publicerad
recension vars foto ligger kvar hos leverantören (hemflytten föll), och workflowen vägrar en
`ids.tsv` där kolumn 2 inte är produktens Wix-id (29 äldre rundor har priset där, och då
hade läsningen tyst gett noll recensioner).

Grinden för översättningen är `validateTranslation` (samma som `/admin/reviews`) och
husets stil (`stilfel`): inga tankstreck, semikolon, citattecken, tre punkter eller
AI-fraser, och inga marknadsplatser, leverantörer, budfirmor, priser, säljare eller
artikelnummer. Skrivningen läser tillbaka varje rad och säger till butiken
(`meddelaButikenOmRecensioner`), så att produktsidan visar recensionerna direkt.

Restlistan läser de väntande per produkt i ett anrop (`vantandePerProdukt`, Wix
aggregering sorterad på grupperingsfälten) och synligheten bara för de produkterna,
hundra åt gången. ☠️ Den kastar om Wix svarar om en produkt utanför frågan: ett filter
som inte bet hade gett en restlista som är tom av fel skäl.

**Första rundan över de publicerade produkterna (`runda-recensioner-1`, 2026-12-04).** `kvar`
räknade 1 920 väntande recensioner på 482 publicerade produkter. Rundan tog de 20 produkter
som hade flest (312 recensioner, på tyska, franska, italienska, spanska, portugisiska,
rumänska och engelska): 278 översattes och 34 dolde. `las` 22:48:53 (51 s), `torr` 23:05:37
(41 s) och skrivning 23:06:48 till 23:10:22 (körning 47444015190) gav 0 fel och 0 avvikelser
på alla 20 produkterna. Det som lärdes:

1. **Skriv om en fras som grinden kallar AI-fras innan du pushar.** *Förhållandet mellan pris
   och kvalitet* och *sammantaget* är på listan, så skriv *bra värde för pengarna* och *allt
   som allt*. En enstaka engelsk markör går igenom (*fast* är också svenska), två fäller.
2. **Översättningen måste vara minst 0,4 gånger originalets längd.** En lång recension som
   mest handlar om leveransen eller om butiken går därför inte att korta till produktdelen:
   dölj den. Kör `python3 tools/polish-kedja/rec_langd.py <rundkatalog>` före pushen, som
   räknar kvoten (golv 0,45) och kör husets stilregler på `recensioner.json`.
3. **Dölj det som låter som reklamtext, inte som en kund.** Två nästan likadana tyska
   recensioner av samma fåtölj och två av en trädgårdsbänk nämnde märket och skrev som en
   produktbeskrivning (*ein wahres Schmuckstück*, *die Bank vereint Design und
   Funktionalität*). Skäl i loggen: *låter som reklamtext, inte som en kund*.
4. **Dölj en recension med en signatur eller hälsouppgift även när `namn: true` saknas.**
   En avslutande signatur utan hälsning (*M.Hodgson*) fångas inte av `utanNamn`, och en
   diagnos (diskbråck) eller en graviditet bär hälsouppgifter.
5. **Dölj en recension som säger emot sidan.** En fåtöljs recension talade om hjul på en
   snurrfot som sidan säger saknar hjul (foten är av böjt trä med halkskydd).
6. **Dölj det som bara är butiken eller leveransen.** En recension om sökning, beställning,
   pris och fri frakt, en om en misslyckad leverans med budfirman och en fråga om en order
   eller en faktura är inga omdömen om varan.

**Runda 2 (`runda-recensioner-2`, 2026-12-04).** De 20 nästa produkterna (195 recensioner, 160
översatta och 35 dolda): `las` 23:23:50, `torr` 23:32:54 (75 s) och skrivning 23:34:17 till
23:36:44 (körning 47447807939) gav 0 fel och 0 avvikelser. Det nya:

1. **Läs sidans fakta före besluten.** Ett kort läsanrop mot Wix (`GET /stores/v3/products/<id>`
   med `fields=PLAIN_DESCRIPTION`, som returnerar namn, val och de meningar som matchar ett
   uttryck som *kg*, *hjul*, *färg* eller *termostat*) fångade tolv recensioner som säger emot
   sidan: en hundvagn med högst 20 kg som en 25 kilos spaniel och fem pudlar fick plats i, en
   husdjurssoffa med högst 4,5 kg som två recensioner kallade lagom för medelstora hundar, en
   grillvagn med 15 kg på skivan och 10 kg i skåpet vars ägare tänkte ställa in en 11 kilos
   gasolflaska, en elkamin utan termostat som en kund berömde för termostaten och en etanolbrasa
   på 0,9 liter som en kund ville ha 1,5 liter av. De döljs och står i `FLAGGADE.md` åt Leonard.
2. **Dölj ett säkerhetspåstående som sidan inte bekräftar**, till exempel att en kamins ovansida
   förblir kall så att man kan ställa en kopp på den, eller att en etanolbrasa används på camping.
3. **Ta bort tredjepartsmärken i översättningen** (en grill, en kamera och ett möbelhus nämndes),
   fast grinden bara känner leverantörernas märken.
4. **Dölj det som inte är ett omdöme:** en returfråga, en produkt som inte packats upp ännu, och
   beröm av en namngiven medarbetare (*bär ett namn*).
5. **Ta bort ett husdjurs namn och initialer sist i texten** i översättningen. Det stör inte
   grinden men är personuppgifter i en publik logg.

**Runda 3 (`runda-recensioner-3`, 2026-12-04).** De 20 nästa (180 recensioner, 153 översatta och
27 dolda): `torr` 23:45 och skrivning 23:46:14 till 23:48:32 (körning 47449361747) gav 0 fel och
0 avvikelser. Samma regler gäller, och tre mönster återkom:

1. **Kontorsstolar och gungstolar drar till sig nästan likadana tyska recensioner** med samma
   uppbyggnad: beröm, *Dank verstellbarer ...*, ett litet minus som *Einziger Wermutstropfen* eller
   *Kleiner Kritikpunkt* och ett avslut med *Aber sonst ...*. Två till fem per sida döljs som
   *låter som reklamtext, inte som en kund*, medan konkreta recensioner på samma sida står kvar.
2. **En signatur med namn och hemort sist i en text** (förnamn, initial och stad efter en
   hälsning) och en brevsignatur med fullt namn döljs, också när `namn: true` saknas.
3. **Sidans storleksgräns för husdjur** är en källa till motsägelser: en klöstunna för katter under
   4,5 kg hade två recensioner om stora katter, och två hundvagnar hade recensioner om hundar över
   sidans gräns. De döljs och listas åt Leonard i `FLAGGADE.md`.

**Runda 4 (`runda-recensioner-4`, 2026-12-04).** De 20 nästa (161 recensioner, 128 översatta och
33 dolda): `torr` 23:54 och skrivning (körning 47450476154, 126 s) gav 0 fel och 0 avvikelser.
Nytt i rundan: (1) en recension som inte gäller varan, till exempel om något man *tar på sig* på
en massagefåtölj eller en trumma som rullas ihop på en solsäng, döljs som *gäller en annan vara*.
(2) En recension som använder en hundgrind som barngrind döljs, eftersom sidans användning är en
hundgrind med 5 cm mellan spjälorna. (3) Ett pris i euro skrivs om utan siffra (*sämre stolar som
kostat mycket mer*), eftersom grinden fäller en siffra följd av *€* eller *euro*. (4) En smilis
som `;0)` fäller semikolonregeln, så skriv `;)`.

**Runda 5 (`runda-recensioner-5`, 2026-12-05).** De 20 nästa (135 recensioner, 99 översatta och
36 dolda): `torr` (58 s, körning 47452617931) och skrivning (140 s, körning 47452757551) gav 0 fel
och 0 avvikelser. `rec_langd.py` fällde det första utkastet på fyra sätt, och torrkörningen hade
fällt samma fyra: (1) tre punkter gäller också tecknet `…` och en uppräkning som *kvalitet!... ett
bra köp* (byt mot punkt eller komma), (2) ett tankstreck i ett spann som *15–30 minuter* (skriv
*15 till 30 minuter*), (3) *kan varmt rekommenderas* är en AI-fras (skriv *rekommenderas starkt*)
och (4) en översättning under 0,45 gånger källans längd. För (4) gäller regeln i skriptets
rubrik: säg mer om varan med kundens egna ord, och finns inget mer att säga döljs omdömet (en
recension som mest handlade om en transport med problem och om supporten dolde vi, i stället för
att fylla ut den). Nytt i rundan:

1. **Ta inte med uppgifter som sidan inte bekräftar, men behåll resten.** En ljudplanka som styrs
   med kundens egen tv-fjärrkontroll och *passar de flesta tv-apparater*, en ringgravör som
   *levererades med allt man behöver* (innehållet är gravören, teckenskivan och bruksanvisningen)
   och en barnfåtölj som sidan mäter för ett och ett halvt till tre år men som en recension ger
   ett barn på fjorton månader: uppgiften stryks i översättningen.
2. **Ta bort en släktings exakta ålder** (*min 83-åriga mamma* blir *min mamma*).
3. **Dölj hälsouppgifter**, till exempel skribentens ryggproblem tillsammans med att värmen
   hjälper mot ryggvärk, som *innehåller hälsouppgifter om skribenten*.
4. **Ett omdöme som nämner leverantören vid namn hör till de dolda**: grinden fäller namnet i en
   översättning, och resten av texten handlade om transport och service.
5. **Tre dolda recensioner säger emot sidan** och står i `FLAGGADE.md`: ett pulpettak mot sidans
   sadeltak, ett slätt sammetsöverdrag mot sidans teddyfleece och tre övningsringar som sidan inte
   listar.

**Runda 6 (`runda-recensioner-6`, 2026-12-05).** De 20 nästa (124 recensioner, 99 översatta och
25 dolda): första `torr` vägrades av *artikelnummerform* (en översättning med *2x4-reglar*), och
efter omskrivningen gav `torr` (66 s, körning 47454356409) och skrivning (126 s, körning
47454502096) 0 fel och 0 avvikelser. Nytt i rundan:

1. **Artikelnummerformen fäller också ett mått med bindestreck**: tre tecken, bindestreck och
   minst tre till med en siffra, till exempel *2x4-reglar* eller *100-pack*. Skriv *furureglar
   (2x4)*. `rec_langd.py` kontrollerar den nu (kod 4), så den fälls före pushen.
2. **Citattecken fäller**, också en tumbeteckning som 2"x4": skriv 2x4.
3. **En uppgift om vad som ingår som sidan säger nej till** döljer omdömet och listas i
   `FLAGGADE.md`: batterierna som följde med en fjärrkontroll vars sida anger att batteri inte
   ingår.
4. **En värmeuppgift eller en lystid över sidans** döljs: en etanolbrasa med uppvärmningsyta 20 m²
   som två recensioner säger värmer ett rum på 22 m² till 29 grader och två rum samtidigt, och en
   solcellslampa som sidan ger sex timmar och som en recension säger lyser till morgonen.
5. **Ett omdöme som handlar om en annan vara på samma sida döljs** (*snabb mörkläggning* och
   *sensorer* hör till en svetshjälm, inte till skyddslinserna i paketet).
6. **Stryk det som sidan inte bekräftar, men behåll omdömet:** att en odlingslåda eller en lykta
   *klarar storm*, att en sågbock förstärkts av skribenten och används som byggställning, att
   en skyddslins passar en namngiven hjälmserie och att en ljudplanka styrs med en tv-fjärrkontroll.
7. **Ett omdöme som källan märkt `namn: true` hör till de dolda** (*bär ett namn*), också när
   texten i övrigt är en vanlig recension.

**Runda 7 och 8 (`runda-recensioner-7` och `-8`, 2026-12-05).** 40 produkter och 196 recensioner
(149 översatta och 47 dolda). Runda 7: `torr` (48 s, körning 47455520023) och skrivning (100 s,
körning 47455618030). Runda 8: `torr` (48 s, körning 47456352209) och skrivning (83 s, körning
47456453572). Båda gav 0 fel och 0 avvikelser, och `rec_langd.py` med artikelnummerkontrollen
fällde inget före pushen. Det nya:

1. **Vattenfilter:** ett påstående om vattenkvalitet som sidan inte bekräftar (*tog bort
   svavellukten ur brunnsvattnet*, *vattnet testades perfekt*) stryks ur översättningen eller
   döljer omdömet, eftersom sidan bara säger att tillverkaren anger att patronen minskar klor och
   vissa tungmetaller.
2. **Hälsouppgifter gäller också skribentens barn eller släkting** (autism, sensoriska behov,
   en mor på vårdhem, ryggen efter en operation). Är det omdömets innehåll döljs det som
   *innehåller hälsouppgifter*, annars stryks uppgiften och resten översätts.
3. **Ett omdöme som redan är på svenska** skrivs som `oversatt` med den svenska texten, rättad
   för stavning och förkortningar.
4. **Fot och tum** (*5 fot 1 tum*) skrivs om till centimeter, eftersom citattecken fäller.
5. **Ett omdöme med ‹REDIGERAT› och tekniska råd** (en kvävgastest för en vakuumpump) döljs.
6. **Ett antal platser, ett mått eller en höjd som säger emot sidan** döljs och står i
   `FLAGGADE.md`: åtta personer vid ett bord för fyra, och ett arbetsbord som en recension kallar
   några tum under 36 tum när sidan anger 914 mm.
7. **Handlar det mesta om ett leveransproblem eller kundtjänst** (en bruten sats, en skadad
   ismaskin) och produktdelen blir kortare än 0,45 gånger källan, döljs omdömet i stället för
   att fyllas ut.

**Runda 9 och 10 (`runda-recensioner-9` och `-10`, 2026-12-05).** 40 produkter och 154 recensioner
(118 översatta och 36 dolda). Runda 9: `torr` (48 s, körning 47457117459) och skrivning (83 s,
körning 47457211917). Runda 10: `torr` (57 s, körning 47457821704) och skrivning (83 s, körning
47457941370). Båda gav 0 fel och 0 avvikelser. Det nya:

1. **En användning som sidan inte bekräftar döljer omdömet**: en skribent som själv bytt ut en
   bärande del på en vattenskotervagn mot reglar och förstärkt den, och sågbockar som används för
   att klyva ved. Det går inte att stryka uppgiften, eftersom omdömet då blir tomt.
2. **Egna ändringar stryks och resten behålls**: att ta bort sex gummirep på en trampolin så att
   den blir hårdare, och att bygga om ett vedställ i höjd.
3. **Hälsouppgiften stryks i en mening om vem produkten passar** (*för dem med problem med
   benen*), och en äldre persons ålder stryks (*en person på 90 år*).
4. **Tredjepartsmärken och butiker tas bort även när de bara är exempel** (ett smörjmedel, en
   kanadensisk kedja, en jetskitillverkare, ett möbelhus). Ett omdöme som nämner en annan butik
   och inte går att tyda döljs som *går inte att tyda*.
5. **Antal steg på ett trappräcke** som en recension använt för fler steg än sidans fyra eller
   fem döljs och står i `FLAGGADE.md`.
6. **Handlar det mesta om en tjänst, en återbetalning eller en försenad leverans** döljs omdömet
   när produktdelen blir kortare än 0,45 gånger källan, i stället för att fyllas ut.

**Runda 11 till 14 (`runda-recensioner-11` till `-14`, 2026-12-05).** 80 produkter och 214
recensioner (175 översatta och 39 dolda). `torr` och skrivning: runda 11 körning 47458525598 och
47458659042, runda 12 körning 47459134204 och 47459251649, runda 13 körning 47460140455 och
47460241608, runda 14 körning 47460575910 och 47460671743. Alla gav 0 avvikelser. Det nya:

1. **Grinden *engelska-kvar* räknar det svenska ordet *fast* som engelskt.** Markörorden i
   `lib/reviews/translate.ts` är *the, and, very, good, quality, shipping, delivery, product,
   received, recommend, thanks, fast*, och två träffar fäller hela rundan. Runda 13 fälldes av
   *skruvade fast den ... skruva fast den* i ett långt omdöme om serverhyllor. Skriv *fäste den*,
   *skruvade i den* eller *få i skruvarna*. `rec_langd.py` kontrollerar markörorden sedan runda 13.
2. **Förkortningen *UPS* (avbrottsfri strömförsörjning) träffar budfirmaregeln.** Skriv
   *strömförsörjning* eller *enheten*.
3. **Användningar som sidan inte anger döljs**: ett varmt gevärspipa som täcks med svetsärmar,
   en fristående elkamin som hängs upp eller sätts i en öppen spis, barn som använder en
   hundsoffa, polering av smycken i en stentumlare och en inomhusväxt som sägs passa ute.
4. **Kritik mot det sidan lovar döljs och listas i `FLAGGADE.md`** (runda 14): kantlister som inte
   går att böja så lätt som sidan säger, en tumlare vars motor sägs vara för svag för trummorna och
   en växt som sidan anger för inomhusbruk. Ett omdöme på svenska går inte att lämna som det är,
   eftersom grinden vägrar en oöversatt text, så det döljs eller skrivs om.
5. **Ett omdöme om en vara som köparen inte hunnit prova döljs** (*köparen har inte provat varan än*).
6. **Leveransraden står kvar när omdömet också gäller varan** (*snabb leverans, kom väl förpackad,
   kom dagen efter beställningen*), och ett omdöme som bara gäller leveransen, förpackningen eller
   transportören döljs. *Service* i ett kort omdöme stryks som kundtjänst, och det som blir kvar
   får inte fyllas ut om det hamnar under 0,45 gånger källan.
7. **Husdjurets namn och exakt ålder stryks** (*Lucy*, *13 år*), likaså ett tredjepartsmärke i en
   jämförelse (*min förra* i stället för en namngiven verktygstillverkare).

**Runda 15 till 18 (`runda-recensioner-15` till `-18`, 2026-12-05).** 80 produkter och 126
recensioner (99 översatta och 27 dolda). `torr` och skrivning: runda 15 körning 47461839886 och
47461994204, runda 16 körning 47462193003 och 47462300664, runda 17 körning 47463100217 och
47463200888, runda 18 körning 47463318198 och 47463427165. Alla gav 0 avvikelser. Det nya:

1. **Ett omdöme om en vara som köparen inte hunnit prova eller sätta ihop döljs** (*köparen har
   inte provat varan än*), likaså ett som är en fråga eller säger att köparen inte själv tagit emot
   varan. Från runda 17 har produkter med en enda recension tagit över, och en produkt kan då
   sakna väntande recensioner när rundan läses in: den får ingen rad.
2. **En användning av en bärande eller lyftande del som sidan inte anger döljs**: en lastplattform
   som sägs passa en truck när sidan anger teleskoplastare, en stödstolpe som ersätter en bärande
   stolpe i ett gammalt hus, och en vattentank på bilens sida med hållare som en metallbyggare
   gjort. I ett omdöme om en portalkran stryks rådet att flytta kranen med last och berättelsen om
   hur den restes med en minigrävare, och resten står kvar.
3. **Ett omdöme som låter som reklam döljs**: *storleken anpassar sig till olika föremål*, en
   uppräkning av ismaskinens egenskaper och en hyllning *för pensionärerna*. Ett omdöme som inte
   gäller varan alls döljs också (*fungerar med andra enheter och är helt säkert för daglig
   användning* om ett sedimentfilter).
4. **Märken stryks även som jämförelse eller exempel**: ett svetsmärke, ett verktygsmärke, ett
   flygbolag och en bilmodell som bar en hållare. *Frapochino* blir *frappé*, eftersom den
   stavningen är ett varumärke. En bilmodell som sidan själv anger för passformen (*RAV4* på ett
   lastskydd) får stå kvar.
5. **Pris mot kvalitet på andra språk blir *bra värde för pengarna***, aldrig *förhållandet mellan
   pris och kvalitet* (*Relación calidad/precio*, *Preis Leistung*, *rapport qualité prix*,
   *qualità prezzo*), och *Insgesamt* blir *överlag*, aldrig *sammantaget*.
6. **En mening riktad till säljaren stryks** (*sluta inte ha den i lager*), liksom ett tack till
   teamet, kundtjänst och service. Handlar omdömet mest om leveransen, ett returärende eller
   transportören döljs det (*handlar mest om leveransen*), och en kort rad som *snabb leverans*
   står kvar när omdömet också gäller varan.
7. **Ett omdöme på svenska måste ändras något för att grinden ska ta det**: *Detta var* blir *Det
   här var*. Ett långt svenskt omdöme med ett klagomål på en transportör får klagomålet struket och
   resten kvar.
8. **Ett omdöme som säger emot sidan döljs och står i `FLAGGADE.md`** (runda 17): en ismaskin som
   enligt köparen gör is ungefär var 13:e minut, medan sidan anger 8 till 10 minuter.

**Runda 19 till 26 (`runda-recensioner-19` till `-26`, 2026-12-05).** 125 produkter med en
recension var (89 översatta och 36 dolda). `torr` och skrivning: runda 19 körning 47463994743 och
47464082662, runda 20 körning 47464195667 och 47464293130, runda 21 körning 47464907033 och
47465014056, runda 22 körning 47465120875 och 47465213648, runda 23 körning 47465800381 och
47465884400, runda 24 körning 47466003817 och 47466093488, runda 25 (två produkter) körning
47466354517 och 47466466170, runda 26 (tre produkter) körning 47467000744 och 47467084858. Alla gav
0 avvikelser. Med runda 25 var de 482 produkterna från mätningen 2026-12-04 klara, och
restlistan (`kvar`) gav då tre recensioner på tre produkter som kommit till efteråt: de blev
runda 26. Det nya:

1. **Samma recension kan vänta på flera produkter i en familj** (*gen-gmynnp*, om ett barnbarn och
   leksakerna, väntade på tre leksakskök). Varje produkt får ett eget beslut, och texten kan vara
   densamma.
2. **Ett barn yngre än sidans åldersgräns döljer omdömet** (ett barn på ett år mot sidans 3 till 8
   år). En sida utan åldersgräns ger ingen grund: ett omdöme om en barnklätterställning där barnet
   var tolv månader översattes, med åldern struken.
3. **Ett omdöme med ett namn döljs** (`namn: true`, ‹NAMN› i läsningen).
4. **En egenskap som sidan inte anger döljs när den rör säkerheten eller användningen**: en
   hängmatta som sägs ge *mer säkerhet*, en barngrind som sägs *stänga automatiskt*, ett tv-stativ
   som sägs luta, en inomhuskattbur som står i trädgården (den står i `FLAGGADE.md`).
5. **Ett omdöme som verkar gälla en annan vara döljs**: en *kratta* om en ogräsklippare, ett golvskydd
   som *suger* om en husdjurssoffa, *reklamgrejer med en flerfunktionsmaskin* om en koppförslutare
   och *fungerar med andra enheter* om ett sedimentfilter.
6. **Ett eget bygge eller en egen ombyggnad döljs**: en bärgningskran med hydraulventil, en motor på en
   annan tillverkares fordon med lånade batterier och en kattlucka som kapats till rätt storlek.
7. **Ett omdöme som säger att maskinen inte klarar sidans kapacitet, eller att beskrivningen hade ett
   fel, döljs och står i `FLAGGADE.md`** (runda 21 och 22).
8. **Uppgifter om tro stryks** (*som någon som inte firar jul*) och kritiken mot julmotiven på de
   medföljande stansarna står kvar. Namn på märken och transportörer stryks även som exempel
   (ett verktygsmärke, ett bilmärke, ett möbelhus, två transportörer).
9. **Kör `kvar` en sista gång (tre minuter) innan en backlog förklaras tom.** Nya importer fyller på:
   efter runda 25 fanns tre nya recensioner. VEVOR-recensioner om en annan artikel (22) och utan
   känd artikel (1 767) får inget beslut av den här vägen, och det är avsikten.
10. **Ta varje rad ur `kvar`, också ett id som stod i en tidigare runda** (2026-12-07). Av elva produkter
    hade tre redan haft ett omdöme i en äldre runda och fått ett nytt väntande efter den. Stryk inget id
    för att det redan står i en äldre `ids.tsv`. Runda 27 tog dem alla elva (11 översatta, 0 dolda).
    Det som ströks: ett märke på en barstol, ett skruvantal (10) som sidans innehållslista inte stöder
    (4 skruvar) och den andra leverantören som en köpare hittade. En gallonuppgift behåller kundens enhet
    med ungefärligt värde i liter inom parentes.
11. **Efter en omstart mitt i `kor.sh`: läs körningarna innan du kör om något.** Under runda 27 dog
    arbetsprocessen efter att besluten pushats och både `torr` och `skriv` hade körts färdigt, så
    inget skulle köras om. Listan över körningar (`gh api
    repos/Leonardaraz/fyndplats-cache-warmer/actions/workflows/polish-recensioner.yml/runs`) visade två
    lyckade körningar efter varandra, `skriv`-loggen visade `avvikelser 0` för alla elva, och en ny
    `kvar` visade 0 att besluta.
