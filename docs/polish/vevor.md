# Fyndplats – SEO-polera VEVOR-utkast

> **Startdokumentet för VEVOR-chatten** *(Leonard 2026-10-31: en egen chatt för VEVOR och
> en för Aosom)*. Läs det här först, sedan [runbooken](../seo-polish-runbook.md) från
> *Fasta regler* och *Rundan steg för steg*. Runbooken är gemensam för båda leverantörerna,
> och allt här är det som skiljer. Avsnitten som bara gäller Aosom står uppräknade nedan.
>
> **Två chattar samtidigt.** Varje chatt har en egen gren och egna rundnamn
> (`runda-vevor-<n>`). Båda skriver genom samma workflows, och GitHub kör en skrivning i
> taget per grupp: en körning som står och väntar kan avbrytas av nästa som startas (den
> visas som *cancelled* och har inte skrivit något). Kontrollera att din körning startade,
> och kör om den om den avbröts. Lärdomar skrivs i `tools/polish-gates/FLAGGADE-VEVOR.md`,
> så att de två chattarnas grenar inte krockar i samma fil.

VEVOR:s sortiment importeras sedan 2026-10-29 som osynliga utkast med leverantören `vevor`
på mappningen. Rundan går som för Aosom, med de här skillnaderna.

**Källan är svensk.** Utkastets text är VEVOR:s egen svenska från deras produktsida, utan
reklamblocken (importen tar bort dem). Fliken *Tekniska specifikationer* kommer ur sidans
specifikationstabell. Texten är maskinöversatt och har ofta fel ord och enheter. Läs den som
källa och skriv om den helt, med samma regler för påståenden och siffror som för en Aosom-sida.
På en familj (flera varianter) visar varje rad i fliken som skiljer sig varje varians värde.

**Välj inte de här utkasten:**

- **Utkast utan fliken *Tekniska specifikationer*.** Verktyget **"VEVOR — specifikationen
  på utkast som saknar den"** lade in fliken på 1 119 utkast 2026-10-31. Ett utkast som
  saknar den efter det har ingen specifikation hos VEVOR (2 st den dagen), och då finns
  ingen källa för måtten.
- **Utkast i familjeregelns plan** (**"VEVOR — familjeregeln på befintliga utkast"**, läget
  `plan`): gränsfallen tills Leonard har avgjort dem, och de raderbara (`dela` och `slaIhop`)
  tills planen visar 0 raderbara. Ett utkast som raderas och byggs om av importen tappar
  poleringen, och ett polerat utkast raderas inte alls utan blir en egen sida bredvid familjen.
- **`vevorGranskning.medicinteknik: true` i mappningsraden** (läsningen i runbookens *2. Hämta
  källan*). Flagga utkastet till Leonard. Sedan 2026-10-31 får varje vara i kategorin
  Hjälpmedel flaggan, också när namnet inte låter som vård.
- **`vevorGranskning.vapenskap` eller `vevorGranskning.spritapparat`.** Vapenskåp
  (SS 3492) och spritapparater (alkohollagen 2 kap. 1 §) publiceras aldrig, och
  publiceringsspärren vägrar dem på alla vägar. En polering av dem är bortkastad.
- **Saldo 0 i `lager.tsv`.** Prisgrindens SLUTSALD bygger på synkens stämpel. VEVOR-synken
  är påslagen sedan 2026-10-30 och går minut 50 varje timme, men en artikel vars avläsning är
  äldre än tolv timmar rörs inte (utkasten läses en gång per dygn). Kontrollera med
  **"VEVOR — synken"** (`status`) att `aktiv` är sann före en VEVOR-runda.

**Så hittar du kandidater** *(2026-11-05, `FLAGGADE-VEVOR.md` (lh))*. Läs hela VEVOR-registret
i ett enda `ExecuteWixAPI`-anrop: `FyndplatsMappings` med `supplier: vevor`, hundra rader per
sida och `fields: ["wixProductId", "seoTitle", "variants", "vevorArtiklar",
"supplierProductId", "draftStatus", "vevorGranskning", "needsAiPolish"]` i frågan. Utan
`fields` tar hundra rader omkring nio sekunder och bara 300 rader ryms i en körning, med
`fields` tar de 0,3 sekunder och alla 10 845 rader ryms på 16 sekunder. Behåll
`needsAiPolish: true`, `draftStatus: pending_review`, en variant, högst en artikel,
`supplierProductId` som börjar med `vevor:` och ingen av granskningsflaggorna ovan. ☠️ Registret har inget `visible`: en sida kan ha `needsAiPolish: true` och `draftStatus: pending_review` och ändå vara publicerad (koppförslutningsmaskinen `8e4a59a3` i runda 563 hade en ren adress, SKU `FP-helautomatisk` och en text på 1 879 tecken, och jag läste in 36 bilder innan jag såg det). Läs `visible` ur produkten före inläsningen och ta bara `visible: false` (se *Kön ljuger* i steg 1). Räkna
titelstammarna över alla rader (första ordet på minst fyra bokstäver som inte är *elektrisk*,
*kraftig*, *bärbar* och liknande) och behåll bara de som har högst två rader: en stam som
många delar är en familj, ett syskon eller en tvilling. En familj av samma vara i olika färg,
storlek, längd eller förpackning slås ihop med VEVOR-sammanslagningen (se *Varianter* nedan) och
poleras sedan som en sida; syskon med olika effekt, kapacitet eller modell är egna sidor. Läs sedan avläsningen i
`FyndplatsVevorAvlasningar` (`_id` är artikeln utan `vevor:`, och `fields` går också där):
`status: i_lager`, `saldo` minst 8, `levererasTillSe` inte falskt, minst åtta bilder och tre
specifikationsrader. **Det finns ingen prisgräns** *(Leonard 2026-11-06: alla produkter ska
poleras, så priset spelar ingen roll; filtret `prisSek` minst 450 är borttaget, och sänkningen
till 300 kr i runda 70–72 gäller inte längre)*. Sålla bort varje id8 som redan står i
`FLAGGADE-VEVOR.md` (polerade och hållna), och sök på varje kvarvarande kandidats enskilda
substantiv i hela registret (tvillingskärmen nedan) innan du väljer. ☠️ Sökningen på VEVOR-rader
hör till urvalet, inte bara sökningen på de andra feedarna: popcornmaskinen i runda 49 hade ett
svart syskonutkast med samma titel, och det såg jag först efter skrivningen. ☠️ **Tvillingfotona kontrolleras före
bildgranskningen** *(runda 525)*: kör `tools/polish-kedja/vevor/syskon_foton.js` (alla syskonrader per sökord, utan tak) och
`syskon_twin.py` på alla kandidater direkt efter inläsningen. Den gamla syskonlistan stannade på cirka hundra rader och missade i runda 524
att kanalslangen `dfcd07b2` delar alla fem foton med den publicerade `5826436c` (`FLAGGADE-VEVOR.md`, runda 525). Vill du ha
konsumentvaror först sorterar du kandidaterna på `saldo` och stryker rader vars kategori börjar
på *Bil*, *Elektrisk*, *VVS*, *Byggnadsmaterial* eller *Vitvaror* och vars titel har elektriska
ord (volt eller watt, *batteri*, *pump*, *LED*, *värme*, *kyl*, *digital*, *kommersiell*): 14:09
den 2026-11-05 gav det 417 av 1 290 kandidater i lager (`FLAGGADE-VEVOR.md` (li)).
Stryk därtill kategorier som bär *Kontors*, *Verktyg>*, *Bad>Duschar*, *Möbeltillbehör*,
*Utomhusvärme*, *Utomhusutrustning för kraft* eller *Hyllor*, och titlar med *laser*,
*nivå*, *kamera*, *sågverk*, *klätter*, *bindning*, *etikett*, *mynt*, *podium*, *backdrop*,
*banner*, *spegel*, *skruvstäd*, *fräsmaskin*, *sänglyft*, *prishjul*, *vedvagn*, *slusslåda*,
*spridare*, *ryggspruta*, *blomvägg* eller *tippvagn*: det lämnade omkring 286 kandidater
15:19 samma dag, och det var ur dem runda 56 och 57 valdes (`FLAGGADE-VEVOR.md` (lm)).

**Märket.** Skrivsteget sätter märket VEVOR i Wix. Skriv det inte i namnet eller SEO-titeln
*(Leonard 2026-10-28)*.

**Artikelnumret.** VEVOR:s nummer har 19 eller 22 tecken, versaler och siffror i ett. Det får
aldrig synas, av samma skäl som Aosoms. Sedan 2026-10-30 fäller `gatelib.ARTNR` och
skrivplanen den formen. De nummer som bär bindestreck eller punkt fångas inte: leta efter dem
med ögonen.

**Modellnumret syns aldrig hos oss** *(Leonard 2026-10-31)*. VEVOR:s specifikation bär
raden *Artikelmodellnummer* (och ibland *Modell*, *Artikelnummer*, *Produktmodell* eller
*Modellnummer*), och en sökning på numret leder till VEVOR:s egen sida med deras pris.
Importen tar bort raderna sedan samma dag, och **"VEVOR — specifikationen på utkast som saknar
den"** byter ut fliken på äldre utkast som har dem. Står raden ändå i källan skriver du inte
in den i `kallor.json` (repot är publikt) och inte i texten. Grinden `MODELLNUMMER` i
`gatelib.py` och skrivplanen fäller etiketten. ☠️ Men modellen kan stå på en rad med ett annat namn än *Modell*: runda 108 bar en rad *Maskintyp* (och en rad *Spännemodell*) med ett modellnummer i utkastets text, och `leak.py` såg det inte förrän den fick ett `MODELL`-mönster (1–4 stora bokstäver, bindestreck, siffror; runda 106 hade en modellbeteckning i utkastets namn på samma sätt). `bygg_data`-skriptets `sanera()` tar bort raderna *Maskintyp*, *Spännemodell*, *Artikelmodellnummer* och *Modellnummer* ur utkastets text, och rundans filer ska ge 0 träffar i `tools/polish-kedja/leak.py` före första pushen: en push av en modellbeteckning till det publika repot går inte att ta tillbaka utan att skriva om historiken. Vårt eget artikelnummer (`FP-…`) och en
modell med ord (*Modell: Premium*) får stå. Ett nummer i löpande text ser grinden inte: leta
efter det med ögonen.

**Bilderna.** Importen tog sex bilder enligt Leonards regel (`lib/vevor/bilder.ts`). Står
`vevorGranskning.bildgranskning` på `true` var mönstret ovanligt, och då granskar du varje
bild extra noga. Blir det färre än fem kvar efter strykningen beskär du enligt undantaget i
runbookens *3. Bilderna före texten*. Räcker inte det flaggar du produkten i
`FLAGGADE-VEVOR.md`: det finns
inget verktyg som hämtar VEVOR:s övriga bilder. Utkastets sex bilder är VEVOR:s position 9, 8, 1, 10, 11 och 12
(utkastets position 1–6), och VEVOR:s position 2–7 (funktionsbilder med engelsk text och en måttbild) ligger
aldrig i galleriet. Dubbletterna sitter nästan alltid mellan utkastets position 1, 3 och 6 (`FLAGGADE-VEVOR.md` (iv)). En familj som importerades före 2026-10-30
kan ha syskonens bilder blandade: kör **"VEVOR — rätta familjernas bilder"** (`plan`) först.
Planen visade 0 att rätta 2026-10-31.

- VEVOR-loggan på varan får stå *(Leonard 2026-10-28)*.
- **Etiketter och typskyltar på själva varan får stå kvar i fotona, också när de visar
  modellbeteckning och serienummer** *(Leonard 2026-11-02, "Ja" på frågan efter att fyra
  dieselvärmare lyfts ur runda 17 av just det skälet)*. Det gäller bilden av varan: modellnumret
  får fortfarande inte stå i texten, tabellen, namnet eller alt-texten (se ovan). Läs ändå
  nätadapterns kontakt och spänning på varje packbild och på etiketter: en amerikansk
  kontakt eller 100–120 V är en annan variant än sidans 230 V (lärdom *by* i
  `FLAGGADE-VEVOR.md`), och en sådan bild stryks eller varan flaggas.
- **Zooma på packbildens nätadapter och på husets tryckta märkning** *(runda 19)*. Kontakten
  och adapterns spänningsetikett syns bara i originalet, och kontakten ligger ofta bakom
  kabeln (a099f9b4: amerikansk kontakt, 100–120 V och en display i °F, så packbilden ströks).
  En etikett på varan som går att läsa i full storlek är en källa: märkström, startström,
  överhettningsskydd och varningstext får stå i texten, med talen i `foto-tal.txt`. Är
  etiketten snedställd eller för liten skriver du ingenting ur den.
- **Packbildens nätkontakt syns bara när kabeln förstoras** *(runda 20)*. På 5b5ae34d är
  adaptern en liten svart kloss på kontaktarket, och den amerikanska kontakten (två platta
  stift) syns först vid sju gångers förstoring. Förstora nätkabelns ände på varje packbild
  med en adapter. En amerikansk kontakt stryker bilden, och texten nämner då varken adapter,
  eluttag eller nätspänning, fastän källan gör det (frågan till Leonard om vilken adapter
  VEVOR levererar till Sverige är öppen, `FLAGGADE-VEVOR.md` lärdom *fa*).
- **Värmaren inne i fordonets kupé bredvid en människa stryks** *(runda 20)*, som värmaren i
  ett tält bredvid en sovande (lärdom *ep* och *fb*): avgaserna ska ut. Tältbilder där
  värmaren står utanför tältet behålls.
- **Nivåskalan på husets sida avgör tankstorleken** när källan säger 5 liter och 1,3 liter
  *(runda 20)*: skalan är tryckt med liter och procent (5 L vid 100 %), och *1,3* är
  gallonen. Läs skalan innan en tankstorlek utelämnas (lärdom *fc*).
- **Läs `recensioner-kalla.json` efter namn före commit** *(runda 20)*. Läsningens
  namnregel tar bara signaturer på högst två ord, så en signatur med tre ord (*Mvh* och ett
  fullständigt namn) kom med i det publika repot. Redigera bort namnet för hand, märk raden
  `namn: true` och dölj recensionen (lärdom *fd*).
- Bilder med säljtext på engelska eller tyska stryks, som Aosoms tyska *(Leonard 2026-10-30)*.
- Aosom-verktygen för bilder (bildkandidater, färgtillägg och miljöbild) läser Aosoms flöde
  och fungerar inte för VEVOR.
- Ge måttskissen en alt-text som börjar på *Måttbild*. Finns ingen sådan alt-text i
  produkten lägger `bygg-media.py` plats 3 sist, efter Aosoms gamla regel. På ett
  VEVOR-utkast är plats 3 VEVOR:s första bild och ingen måttskiss, så läs ordningen i
  utskriften. Vill du behålla VEVOR:s egen ordning lägger du VEVOR:s sista bild på etikett 3
  och flyttar de andra upp ett steg (`byt_filer`, hjälpfunktionen `galleri()` i runda
  vevor-leksak-1): slutposition i får etikett 1, 2, 4, 5, 6 och den sista etikett 3.
  `bilddubblett-ok.txt` använder etiketterna efter flytten, inte VEVOR:s positioner
  (`FLAGGADE-VEVOR.md` (he)).
- **`gate-bilddubblett.py` jämför bara rundans egna sidor, aldrig mot publicerade sidor**
  *(runda 291)*. Två syskonmodeller ur samma källa kan dela ett foto med olika fil-id:
  fyrfackstvättkorgens närbild på kardborrebandet var samma foto som bild 5 på den publicerade
  tvåfackskorgen (dHash 16 × 16 på Wix-miniatyrer, 256 bitar: avstånd 2, och samma foto ger
  högst 5), och grinden sa 0 fynd. Kör tvillingkontrollen mot de publicerade sidorna med samma
  varuslag (läs deras adresser, hämta sidorna och jämför varje utkastsbild) **innan** planen
  byggs, och stryk en delad bild. Ett miljöfoto där samma vardagsrum visar en annan ram
  (avstånd 35) är en annan bild.
- **Samma foto kommer tillbaka i en annan skala, och två mått säger olika** *(runda 293)*.
  Rörställets position 1, 8 och 9 var samma foto i olika beskärning, så med måttritningen
  (inbrända tal) som enda andra bild fanns bara fyra olika bilder och utkastet hölls.
  Flodankarets position 1 och 10 är samma uppställning i olika skala: dHash 16 × 16 gav 45
  men `gate-bilddubblett.py` gav 0,001 och stoppade bygget. Bestickens position 1 och 9 är samma
  uppställning i olika skala och med skugga: dHash gav 61 och grinden sa 0 fynd, och bara
  kontaktarket visade det. Titta på alla utkastets bilder sida vid sida även när båda måtten
  är tysta, och stryk den mindre eller mer beskurna av två lika uppställningar.
- **Spegelvända kopior, förstoringar och bilder utan tillbehör går igenom båda grindarna** *(runda 294)*.
  Hörnskyddens position 11 var position 9 spegelvänd och förstorad 1,8 gånger (korskorrelation
  0,97 på hela bilden, 0,90 på kantbilder), och degdelarens position 12 var position 9 utan bricka
  och verktyg (0,98 över maskinen, 0,94 på kantbilder). `gate-bilddubblett.py` sa 0 fynd för båda,
  eftersom den beskär varan till sin ruta och inte speglar, och dHash ser inte heller en spegling.
  Det syntes när bilderna lades bredvid varandra och den ena speglades. `gate-bildspegel.py` listar
  sådana par (kantbild, mittutsnitt, skalor 1,0 till 2,8, rak och spegelvänd) men **fäller inte**:
  två olika vyer av samma svarta, avsmalnande planteringskruka låg på 0,93, eftersom en silhuett
  ger hög korrelation hur man än vrider den. Se varje listad rad med ögonen. Efter strykningen
  höll hörnskydden bara fyra olika rena bilder (position 1 är dessutom ett montage), och de hålls
  (se (86) i *Öppet för Leonard* i (szzj)).
- **Fil-id:t som stryks efter skrivningen läser du ur `bilder.tsv`, aldrig ur en plats i `nyttolast-media.json`** *(runda 562,
  `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Nyttolasten är omsorterad: `bygg-media.py`
  lägger källposition 3 sist (och positioner i `ordning-sist.txt` efter den), så plats 6 är inte säkert utkastets foto 6.
  På växthuset var plats 6 foto 3 (timern), och dubbletten på plats 5 blev kvar när `bilder-bort.yml` tog bort fel bild; torren
  (*galleri 6 till 5, plats 6, 0 hinder*) kan inte se det. Slå upp källpositionen i `bilder.tsv`, kontrollera att filnamnet i Media
  Manager slutar på samma nummer (`site-media/v1/files/<id>`), och läs återläsningens `bildordningen skiljer` som ett fel. Rättas
  med `polish-bilder.yml` och en bildplan med den rätta listan (`bygg-bildplan.py`): filen finns kvar i Media Manager.
- **`polish-write.yml` skriver först cirka 2,5 minuter efter dispatch** *(runda 563, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (6))*. Torren dispatchades 16:18:57 och läste text 16:21:30, den skarpa körningen dispatchades 16:21:55 och skrev text 16:24:24 (text, media, kategorier och SKU tog 7 sekunder), medan `kategori-bort.yml` skrev 38 sekunder efter dispatch. Räkna in tiden mot VEVOR-synkens :50 till :54: dispatcha skrivningen senast :47 eller tidigast :52, och mot Aosoms fönster (:12 till :29 vid 00, 03 till 21) före :09 eller efter :27.
- **Indata till workflowerna är rundkatalogens namn med prefixet** *(runda 564, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. `polish-recensioner.yml` och `polish-write.yml` vill ha `runda-vevor-564`, inte `vevor-564` (*runda ska ha formen runda-<namn>*; körningen stannar efter en minut utan att skriva något), medan `kategori-bort.yml` vill ha planens namn utan prefix (`vevor-564`). `tools/polish-kedja/commit_push.sh` tar också rundkatalogens namn och inte en sökväg: med en sökväg lägger den till ingenting och skriver *nothing added to commit* trots utgångskod 0, så läs den utskrivna commit-raden.
- **Fraserna *anger ingen* och *anges ingen* fäller `gate.py` som `[LEVERANTÖR]`** *(runda 564, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. *Källan anger ingen maxlast* gav elva fynd i fem filer (mönstret `an(?:ges|ger) ingen` i `LEV` i `gatelib.py`). Skriv *Källan innehåller ingen …* eller *Källan anger inte …* från början.
- **`matt`-anteckningarna får varken bära modellradens etikett eller nämna AliExpress** *(runda 564, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3) och (4))*. `bygg_runda.py` nekar *Model No* (en beskrivning av en motormärkning på en säljbild räckte), och `leak.py` fäller ordet AliExpress i `kallor.json`: skriv *a model row*, *a brand logo* och *the register screen*.
- **Omdömesskriptets AI-frasgrind ska matcha skiftlägesokänsligt** *(runda 565, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. `rec564.py` körde mönstret `AI-fras` utan `re.I`, så *Sammantaget skulle jag rekommendera …* (versal) gick igenom lokalt och fälldes av torren med HTTP 422 (*recensioner FEL …: AI-fras*, ingenting skrevs). `rec565.py` matchar alla mönster med `re.I`: kopiera den och inte en äldre `rec5xx.py`, och skriv *Jag skulle rekommendera …* i stället för *Sammantaget …*.
- **Ett grekiskt Φ fäller `gate.py` som `[HOMOGLYF]`, och ett tal som bara står i utkastets titel behöver en `foto-tal.txt`-rad** *(runda 565, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2) och (3))*. Specifikationens *800 x Φ46 mm* skrivs *800 mm i längd och 46 mm i diameter*. *609,6 x 1066,8 cm* stod bara i titeln och gav `[SIFFRA UTAN KÄLLA]` tills två rader lades i `foto-tal.txt`; en rad delas på mellanslag, så talkolumnen får inte ha tusentalsavgränsare (*6060*, inte *6 060*).
- **`gate-superlativ.py` fäller *lägsta* när *på sidan* står i närheten** *(runda 565, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4))*. Punkten *Slaglängd 381 mm och lägsta höjd 280 mm* intill *vev på sidan* gav `[SUPERLATIV OM SORTIMENTET]`. Skriv *en höjd från 280 mm* eller *höjden i det hopskjutna läget*, och beskriv fotona utan ordningstal (*ett av fotona*) när `ordning-sist.txt` ändrar galleriets ordning.
- **`gate.py` fäller ordet *sort* som `[STAVNING]`** *(runda 566, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Läderverktygssatsens mening *ingen uppgift om metallens sort* gav `[STAVNING] 'sort'`. Skriv *ingen uppgift om vilken metall verktygen är gjorda av*, och använd *typ* eller *kvalitet* i stället för *sort*.
- **Ett checkout-steg som tar minuter är inte fast, och `vantakorning.sh` tiger när `timeout` dödar det** *(runda 566, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2) och (3))*. Den första torren (körning 46949400185) stod i `Run actions/checkout@v4` i drygt sex minuter och avbröts i onödan (den andra tog 2 min 7 s): vänta ungefär tio minuter innan en körning i checkout avbryts, och fråga körningens status direkt med `gh api …/runs/<id>`, eftersom `vantakorning.sh` loopar 160 s och inte skriver något när `timeout 105` dödar det.
- **`gate-seo.py` kräver en `foto-tal.txt`-rad för en siffra som bara står i utkastets titel, också när `gate.py` är ren** *(runda 567, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. SEO-beskrivningen *… trästolpe 4 × 4 tum (10 × 10 cm) …* gav `[SIFFRA UTAN KÄLLA] '10'` i `seo.tsv`, eftersom *10 × 10 cm* bara stod i titeln, tills raden `10` med skälet *titeln anger 10 x 10 cm* lades i `foto-tal.txt`. Kör alla grindar (`kor_grindar.sh`) och inte bara `gate.py`.
- **`gate-bilddubblett.py` kräver en rad i `bilddubblett-ok.txt` för ett misstänkt par (0,02 till 0,04) också när paret behålls** *(runda 567, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Varmvattenautomatens foto 1 och 3 (0,035) var två renderingar med olika vinkel på droppbrickan och en golvskugga: lägg raden i båda faserna, och lägg raden för ett par som stryks bara i fas 1.
- **SucceBuy-registret söks med engelska ord** *(runda 567, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Titlarna i `succebuy553.txt` är engelska, så en sökning på svenska ordstammar ger alltid noll träffar utan att kontrollera något. Sök med engelska ord (jack, lift, tower, toddler, dispenser, claw, scrubber, shaft, cone, milking och liknande) och granska träffarna.
- **Titeln är ingen källa för ett säkerhetsvärde, och en faktor tio mellan titeln och specifikationen är en fråga till Leonard** *(runda 567, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4) och fråga 434)*. Skruvdomkraftens titel anger 1060 kg medan specifikationen, en punkt, beskrivningen och en säljbild anger 11 203,73 kg. När ett lastvärde för ett stöd eller en lyft går isär skriver sidan båda värdena och lovar ingen bärförmåga, i stället för att följa specifikationen som på dragluftaren (runda 566).
- **Se på fotona före valet, och leta efter inbränd text på varje foto** *(runda 567, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5) och fråga 439)*. Rullbockarens fem sista foton hade engelska textremsor (*HIGH QUALITY*, *ACCURATE ADJUSTMENT* och liknande) och dammbarriärstolparna bara två olika foton: bägge syns på kontaktarken (`sheet_d_*.jpg`) men inte i någon grind före bygget, och en strykning av fem foton lämnar ett.
- **En publicerad sida med samma ordstammar kan vara en annan vara: läs den innan du väljer bort kandidaten eller slår ihop** *(runda 568, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Tejpdispenserns publicerade syskon hade samma ord (*vattenaktiverad tejpdispenser*) och ett foto 47 steg bort, och först sidans text och avläsning (ExecuteWixAPI: `FyndplatsMappings` på id8, produkten med `PLAIN_DESCRIPTION` och `FyndplatsVevorAvlasningar`) visade att den är en manuell dispenser med spak på 9,3 kg, medan utkastet är elektriskt och automatiskt på 16,28 kg med 220 V. Ge de två sidorna namn som skiljer dem åt.
- **Ett stjärnsvep över 0,083 betyder att fotot ska ses, inte att det har ett AI-märke** *(runda 568, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Dirt bike-ställets foto 3 gav 0,089: träffen var upphöjda 3D-siffror (1100 LBS) och en motorcykel i hörnet. Hörnremsorna (`lr<NNN>.py`) visade inget märke, och fotot ströks för den inbrända texten.
- **Ett tredjepartsmärke i en kompatibilitetsuppgift hålls för Leonard** *(runda 568, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4) och fråga 445)*. Spolpistolen är enligt titeln, punkterna och en säljbild bara kompatibel med en namngiven MIG-svets från ett amerikanskt märke, och sidan skulle behöva skriva märket och modellen för att varan ska gå att köpa rätt. Runbooken säger att andra varumärken är en licensfråga, så varan hölls och frågan gick till Leonard.
- **Sök längdsyskon på ordstammen också för en vara som ser enskild ut** *(runda 568, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5) och fråga 445)*. Betongavjämaren (1,2 m) hade tre utkastsyskon med längre skiva (1830, 2445 och 3370 mm) som sökningen på *avjämar* hittade. En längdfamilj hör enligt familjeregeln till en sammanslagen sida (runda 364), så den väntar på en sammanslagning och poleras inte som en enskild sida.
- **Ett grekiskt my (μ, U+03BC) i källan fäller `gate.py` som `[HOMOGLYF]`, mikrotecknet (µ, U+00B5) gör det inte** *(runda 569, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Linjärskalornas källa skriver *5μm* med U+03BC, och `HOMO` i `gatelib.py` (kyrilliska och grekiska blocken) träffar det tecknet. Skriv enheten som ord (*mikrometer*) i namn, text, SEO och alt-texter i stället för att kopiera tecknet.
- **Stilgrinden för omdömen räknar ` - ` (mellanslag, bindestreck, mellanslag) som tankstreck** *(runda 569, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Regexen är `[–—]| - `, och ett engelskt omdöme som listar punkter med bindestreck som markör ska skrivas om till meningar före körningen, annars fäller översättningsgrinden det.
- **Kontaktarket är för litet för att se vilken stickpropp en sladd har eller läsa en etikett: beskär föremålet ur originalet innan du väljer en vara med pump, nätadapter eller laddare** *(runda 569, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4) och fråga 451)*. Gemstensmaskinens pump såg ut att ha en vanlig kontakt på arket, men en beskärning av foto 3 i full storlek visade etiketten *AC110-120V/60Hz* och en amerikansk stickpropp. Lärdomen om amerikansk kontakt gäller då, och varan lyfts ur rundan.
- **`jfr_aterlas.py --strikt` räknar en medvetet behållen importlänk som ett fel om modulens `kategori` inte listar den** *(runda 569, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (9))*. Lastbilsställets importlänk *Takräcken & lastbärare* behölls med flit, men planen lade bara de två andra kategorierna, så återläsningen gav `FEL TOTALT: 1` fast allt annat var lika. Skriv importens länkar som ska stå kvar i modulens `kategori` när planen byggs.
- **Jämför det levande galleriet mot planens ordning (`nyttolast-media.json`), inte mot källordningen i `bilder.tsv`** *(runda 569, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (10))*. En måttbild läggs sist av `bygg-media.py` när alt-texten börjar med *Måttbild*, och en jämförelse mot källordningen ger då ett falskt SKILJER (linjärskalorna), fast sidan är exakt som planerad. Förklara avvikelsen med planen och skriv aldrig om Wix för den.
- **Syskonsökningens ordstam måste vara ordet som titeln bär, och sökningen körs om på de fem slutliga** *(runda 570, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Stammen *injektor* gav noll träffar för titlar som säger *bränsleinsprutare*, och stammen *styrvajer* missade båtstyrningens längdtvilling med titeln *båtstyrningsvajer*, vars foton låg på 0 steg. Sök på varje ord ur de slutliga titlarna och på den bredare stammen (*båtstyr*), och kör `syskon_twin.py` mot den listan före bygget, inte efter att modulen, planen och den torra körningen är klara.
- **Siffrorna i SEO-titeln och SEO-beskrivningen måste stå som siffror i sidans egen text** *(runda 570, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. `gate-seo.py` läser rundans `<id>.html` som källa, inte `kallor.json`: beskrivningen *9 testfunktioner* fälldes som `[SIFFRA UTAN KÄLLA]` när sidan skriver *nio testfunktioner*. Skriv ordet i beskrivningen eller siffran i texten.
- **En förpackningsfamilj syns på syskonens innehåll, inte på fotoavståndet** *(runda 570, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Spärrbindarsatsen låg 67 steg från närmaste foto, men det publicerade syskonet är samma sats med två set i stället för fyra och ett utkast samma bindare utan kedjor. Läs den publicerade syskonsidans innehåll och antal innan en vara av samma typ väljs: fotoavståndet säger bara att fotona skiljer.
- **Läs säljbildernas hörn: en AI-etikett där är beviset för att samma scen på utkastets foto är genererad** *(runda 570, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5))*. Barnbokhyllans säljbilder bär VEVOR:s egen etikett *AI-Generated Character and Scene*, medan utkastets foto 2 och 3 visar samma scener utan etikett och stjärnsvepet inte ger något märke. Fotona behölls, eftersom fem foton annars inte räcker, och frågan gick till Leonard.
- **Ett byte av en vara mitt i rundan kräver `git add -u` före `commit_push.sh`** *(runda 570, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (7))*. Skriptets shell-mönster matchar inte en raderad fil. Ta bort den gamla `<id>.html`, `recensioner.json` och `recensioner-kalla.json`, bygg om fas 1, kör grindarna och `bygg-skrivplan.py` (planens sha ändras), och kör omdömesworkflowen igen, eftersom den läser rundans produkter.
- **Mät hela poolen mot hela registret i ett anrop innan något läses in** *(runda 571, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. `tools/polish-kedja/vevor/syskon_likhet.js` läser alla VEVOR-rader (11 885 på 4,5 till 6,7 s med `fields` och sex parallella sidor) och ger för varje kandidat den bästa titellikheten och antalet liknande rader, med status, antal varianter och antal artiklar per rad i detaljläget. Av 744 kandidater hade 51 ingen rad med likhet 0,4, och efter titelsållningen återstod fem: poolen av enskilda utkast är uttömd, och resten är familjer (för VEVOR-sammanslagningen) eller varor med olika effekt eller kapacitet (egna sidor, om fotona skiljer sig och specifikationen och betygen visar att det inte är samma vara). Läs inte in ett utkast före mätningen.
- **`visible` kontrolleras i urvalet, inte först efter inläsningen, och en sida utan stämpel kan vara publicerad** *(runda 571, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Displaystället `7c52900e` stod som väntande utkast (`needsAiPolish` sann, `pending_review`) men var publicerat med en polerad text, och inläsningen på tolv bilder visade det först efteråt. `pool.js` kontrollerar inte `visible`: läs produkterna för varje kandidat före hämtningen, och fråga Leonard när en publicerad sida saknar stämpel.
- **Fotoavståndet utesluter inte en tvilling: läs den publicerade sidans avläsning när titlarna liknar varandra** *(runda 571, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Markören `9c21466f` låg 42 steg från den publicerade `728c0765`, men kapacitet, hjul, vikt, linjebredder och betyg (17 med 4,35) är desamma: samma vara listad två gånger med olika bilder, och den publicerade sidan har saldo 2 mot utkastets 85. Samma betyg på tre markörer med olika kapacitet visar bara en gemensam SPU, så specifikationen avgör om varorna är samma vara eller olika kapaciteter.
- **`gate.py` fäller *sort* och `gate-sku.py` ett tresiffrigt tal före ett ord i sluggen** *(runda 571, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4))*. *Två av varje sort* gav `[STAVNING]` (skriv *slag*), och sluggen `…-10-dorn-100-nitmuttrar` gav `[ARTIKELNUMMERFORM]`, eftersom `BRED_FORM` matchar tre tecken med en siffra, ett bindestreck och ett ord (`100-nitmuttrar`). Lägg siffran sist (`…-nitmuttrar-100`). Båda fällorna stod redan i dokumentet: läs hela listan före texten.
- **Leverantörens text är den sämsta källan när den strider mot titeln, specifikationen och säljbilderna** *(runda 571, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5))*. Dragkrokslåsets text sa 3,8, 5 och 6,5 cm och kolstål för hela låset mot titelns 46, 50,8 och 58,7 mm och specifikationens aluminiumlegering, och svetsvagnens text sa 114 och 90 kg mot specifikationens 265 och 220 lbs. Skriv det som flera källor står bakom, skriv alla värden när det gäller en bärförmåga och lova ingen last, och ställ en fråga till Leonard när värdena går isär.
- **Två renderingar kan vara samma foto med tillägg: `bildkoll_fore.py` räknar dem som olika, och `gate-bildspegel.py` ser dem först efter bygget** *(runda 572, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Lat pulldown-maskinens position 1 (maskinen med lat pulldown-stången, en rak stång och fyra klämmor bredvid) och position 4 (maskinen ensam) är samma rendering: `bildkoll_fore.py` gav sex olika foton, `gate-bildspegel.py` gav *SE MED ÖGONEN* 0,940 med förstoring 1,0, och ett utsnitt av maskinen skiljer 6 av 255 i medelavvikelse mot 45 till 52 mellan renderingar från olika vinklar. Räkna fem olika renderingar och inte fem olika filer när du väljer en sida, och stryk den kopia som inte är huvudbilden (`bilder-bort.yml` tar aldrig position 1): en strykning lämnar då exakt fem foton, som är gränsen.
- **`ordning-sist.txt` kan ordna om hela galleriet, också för att få en packshot som huvudbild när position 1 är en måttritning** *(runda 572, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. `bygg-media.py` lägger en bild vars alt-text börjar med *Måttritning* sist av sig själv, men då blev miljöfotot på position 2 huvudbild på pumpen. Raden `02fe7a38  2,4,5,6,1  skäl` lägger de listade källpositionerna sist i den ordningen, och det som blir kvar (position 3, pumpen på vit botten) hamnar först: galleriet blev 3, 2, 4, 5, 6, 1. Skälet är obligatoriskt, och texten beskriver fotona utan ordningstal.
- **Läs träffarna i `FLAGGADE-VEVOR.md` före inläsningen och lita inte på en spårlista** *(runda 572, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Grepen på kandidaternas id8 (skillens steg 3) gav 4 träffar för dragkrokslåset `2998f9a5`, och jag räknade dem utan att läsa dem: fråga 269 i runda 504 säger att det publicerade `261bf0a9` ligger 4 steg från `2998f9a5`. Runda 571:s spårlista nämnde utkastet ändå som en egen sida, och likhetsmätningen med `DETALJ` (samma titel som `261bf0a9` och `d7cea2ef`) och `syskon_twin.py` (4 steg) bekräftade tvillingen först efter inläsningen. En träff betyder att varan inte väljs om träffen inte är läst och avfärdad, spåren ska grepas på samma sätt, och de publicerade syskonens namn, adress och kategorier ska läsas så att nya sidor följer familjen (golvvärmefördelaren fick namnmönstret från de publicerade fördelarna med 5 och 12 grenar).
- **En pump utan sladd har ingen stickpropp att bedöma: läs etiketten i full storlek och skriv vad som saknas** *(runda 572, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5) och fråga 467)*. Husregeln om spänning och amerikansk stickpropp förutsätter en kontakt, men cirkulationspumpen har en svart kopplingsdosa med en genomföring och ingen sladd, och etiketten i full storlek (foto 4) visade 220 till 240 V och 50 Hz. Sidan skriver det som syns, att källan saknar kabel, kontakt och installatör, och att den inte bekräftar att installationen kan göras utan professionell hjälp, och frågan om en pump för fast anslutning ska säljas går till Leonard.
- **En omstart av sessionens arbetsprocess dödar tidsstyrda bakgrundsskript** *(runda 572, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (6))*. `skriv572.sh 005500` och `efter_skriv572.sh` startades 00:49:45 och var borta 00:51:48 efter en omstart: noll processer och ingen loggfil. De startades om 00:51:56 med en tom loggfil och skrivningen dispatchades 00:55:00 som planerat. Kontrollera `ps` och loggfilen efter varje omstart, och lämna minst fem minuters marginal mellan starten av ett tidsstyrt skript och klockslaget.
- **Samma maskin med en flyttad del är två foton: lägg utsnitten bredvid varandra innan du stryker en dubblett** *(runda 573, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Kabelmaskinens position 1 och 4 hade samma storlek på maskinen (515 mot 514 bildpunkter i bredd), `gate-bildspegel.py` gav inget par, och ett utsnitt skiljde 19 av 255 i medelavvikelse efter bästa justering, mot 6 på lat pulldown-maskinens dubblett i runda 572 och 44 till 68 mellan andra vinklar. Talet ligger mitt emellan och avgör ingenting: först när de två utsnitten låg bredvid varandra syntes att trissvagnen sitter högst upp på det ena fotot och på mittenhöjd på det andra. De visar höjdinställningen och behålls båda, och alt-texterna beskriver trissornas höjd. Regeln från runda 572 (*räkna renderingar, inte filer*) gäller, men en strykning kräver att bilderna visar samma sak.
- **Läs specifikationsbilden i full storlek: en vikt kan stå med två enheter som inte stämmer** *(runda 573, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Utkastets specifikation och punkterna gav 5,1 kg för kulkrokslåset `0296be61`, men tabellen på säljbilden (beskuren och dubblerad så att den går att läsa) gav *24 lbs/5.1 kg*, och 24 lbs är mer än det dubbla. Konflikten syntes bara i tabellen. Sidan skriver både värdena och att de inte stämmer med varandra, och beskärningen av tabellerna på de två andra dragkrokslåsen visade inget fel.
- **En amerikansk stickpropp är en liten detalj på ett foto: beskär kabeländen i full storlek** *(runda 573, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Pumparna `ce1490d6` och `fdbce9fd` har 220 till 240 V i specifikationen, och på kontaktarkets miniatyr av foto 3 syns kabeln bara som en liten ögla. Ett utsnitt i full storlek visade en stickpropp med två flata stift och ett jordstift, alltså amerikansk, och huset säljer inte elvaror med amerikansk stickpropp. Läs kabeländen på varje elvaras foton på samma sätt som pumpens etikett (fråga 451), och håll varan.
- **SucceBuy-registret kan sökas i funktionen med en bred ordlista, och `succebuy553.txt` är komplett trots meddelandet om avkortning** *(runda 573, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4))*. Meddelandet *first 100,000 of 117,064 characters* gäller fyllnaden som tvingar ExecuteWixAPI att spara svaret i en fil, och alla 176 rader ligger före den (176 unika id8 i filen). En omläsning med en bred ordlista i funktionen (`FyndplatsMappings` med `supplierName` som innehåller *SucceBuy*, fälten `wixProductId`, `draftStatus` och `seoTitle`, utan leverantörsfälten) gav 34 titlar att läsa med ögonen och är säkrare än en grep på ett enda ord.
- **Läs loggen från en körning som redan är klar med `kor_lankar.logg(<körnings-id>)`, och starta tidsstyrda skript med en tom loggfil** *(runda 573, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5))*. `kor_logg.py` dispatchar en ny körning och sparar dess logg, så den går inte att använda på en körning som redan är klar; `kor_lankar.logg` i `tools/polish-kedja/` läser den sparade loggen. Utan en tom loggfil skriver väntslingan i `efter_skriv573.sh` ett grep-fel var tredje sekund (2,4 kB på två minuter).
- **Läs hörnen i full storlek på varje foto med människor eller miljö, också på varor som hölls i en tidigare runda** *(runda 573, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (6))*. Svetsvagnen `5da562c0` hölls i runda 572 som en vara med fem foton efter en strykning (fråga 473), men foto 2 bär etiketten *AI-Generated Character and Scene* i en mörk ruta nere till höger, och husregeln stryker ett sådant foto: det återstår fyra foton och varan lyfts ur (fråga 482). Stjärnsvepet (`stjarna_svep`) letar bara efter Gemini-stjärnan och ser inte textetiketten, så den ses bara med ögonen: lägg hörnutsnitten (nedre högra hörnet) av alla sex foton på varje vald sida i en matris och läs den före bygget.
- **`gate-bildspegel.py` är blind för en dubblett där tillbehör ligger bredvid varan i den ena bilden: jämför varans utsnitt** *(runda 574, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Lat pulldown-maskinen `8479ac73` hade en exakt kopia av maskinen i position 4 (medelavvikelse 0,66 av 255 efter justering), men grinden gav 0 par och helbilds-dHash 88 steg, eftersom tillbehören på foto 1 ändrar masken. Ta ut det icke-vita området i bilden med tillbehör, begränsa det till varan, lägg det över packshoten med en justering på högst 10 bildpunkter åt varje håll och räkna medelavvikelsen: under 1 är samma rendering, 6 till 7 samma rendering efter en skalning, och 29 till 53 olika renderingar eller vinklar. Talet är ett skäl att titta, och runda 573 visade att 19 kan vara två olika bilder (trissvagnen i två lägen).
- **En jämförelse med en annan sida är en siffra utan källa** *(runda 574, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. `gate.py` fällde första bygget på en mening som jämförde lat pulldown-maskinens lastvikt med den publicerade maskinens 227 kg (`SIFFRA UTAN KÄLLA`), eftersom siffran står i en annan varas källa. Skriv jämförelser mellan sidor i dokumentationen och inte på sidan.
- **Ett omdöme som slutar med ett kommatecken kräver ett kommatecken i översättningen** *(runda 574, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. `recNNN.py` kräver samma slutklass som originalet (punkt, utropstecken, frågetecken, kommatecken eller ingen), och en avbruten mening som slutar med ett kommatecken ger en översättning som också gör det. Det ser ut som kundens egen stil, och alternativet är att dölja omdömet.
- **Två rundor kan överlappa om det som pågår i den ena är läsningar** *(runda 574, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4))*. Livekontrollen för runda 573 pågick 02:06:30 till 02:13 medan runda 574 byggdes, granskades, torrkördes och skrevs, eftersom skrivningarna gäller andra produkter och ligger utanför VEVOR:s och Aosoms fönster. Starta det tidsstyrda skriptet medan torren går bara när planen är oförändrad sedan torren startade, och döda skripten före klockslaget om torren faller.
- **`dup.py` och `bildkoll_fore.py` kan svara olika på samma par, och en sida vid sida-bild kan lura ögat: beskär först till varan** *(runda 575, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Lyftbordets position 3 och 4 gav inget par under 60 steg med `dup.py` (dHash på hela bilder, bildytor på 1200 × 1500 och 1600 × 1600 bildpunkter), men `bildkoll_fore.py` gav 0,003 och `gate-bilddubblett.py` 0,000, och jag tog först paret för lyftbordet i två höjder eftersom varan såg olika stor ut i en sida vid sida-bild. Utsnitten av varan mäter 1109 × 1468 och 1103 × 1468 bildpunkter och skiljer 5,17 av 255, alltså samma rendering. Samma utsnittsstorlek betyder samma rendering, medan en rörlig del i två lägen (trissvagnen i runda 573) ger olika utsnittsstorlekar.
- **`gate-sku.py` fäller en adress där en token på tre tecken står före en token med minst tre tecken och en siffra** *(runda 575, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. *sax-227* och *vev-500* räknas som artikelnummerformer. Bygg om adressen med talet före den korta enheten och ett längre ord före, till exempel *hydrauliskt-lyftbord-227-kg-dubbel-sax* och *motorcykelstod-saxlyft-500-kg-vev*.
- **Gängtypen kan gå isär åt olika håll på syskonsidor ur samma familj, så kopiera aldrig ventiltypen från ett syskon** *(runda 575, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Fördelaren med 6 grenar har G i specifikationen och NPT på säljbilderna, den med 4 grenar NPT i specifikationen och G på säljbilderna, och de med 3 och 8 grenar G överallt. Läs specifikationsbilden (position 7 i VEVOR:s ordning) och bilden om utbytbara adaptrar (position 3) på varje sida, skriv båda värdena när de går isär och lova ingen.
- **En titel kan bära fel enhet: skriv det lägsta värdet i namnet och aldrig titelns tal som en lastvikt** *(runda 575, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4))*. Motorcykelstödets titel säger 1200 kg, specifikationen och en säljbild 1200 lbs och punkterna 500 kg. Sidan bär 500 kg i namnet och texten och skriver de andra värdena som motsägelser.
- **Ett nästan osynligt spår i en vit botten kan vara en borttagen etikett, och stjärnsvepet och hörnmatrisen hittar det inte** *(runda 575, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5))*. Motorcykelstödets foto 3 har ett blockformat spår nere till höger som bara syns när pixelvärdena mellan 200 och 255 sträcks ut. Det går inte att läsa, så fotot behålls, men sträck ut kontrasten i hörnet när en ljus bild ser ovanligt orörd ut.
- **Poolen är så gott som tömd på utkast utan syskon** *(runda 575, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (6))*. `syskon_likhet.js` på alla 339 oflaggade rader gav 9 utan en rad med titellikhet 0,3 och 19 utan en med 0,4 (6,3 sekunder), och nästan alla är elvaror. Ta elvaror med kontroll av 220 till 240 V och europeisk stickpropp eller familjer med olika effekt och kapacitet.
- **`live-galleri.mjs` som faller med `net::ERR_INSUFFICIENT_RESOURCES` betyder att disken är full** *(runda 575, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (7))*. `df -h /` visade 1,6 MB ledigt, eftersom de gamla rundkatalogerna i scratchpaden (250 MB till 2,3 GB var) hade fyllt utrymmet. Kontrollera `df -h /` före en omkörning, ta bort gamla `vl*`- och `sysb*`-kataloger (bilderna går att hämta igen) och kör om.
- **Registrets status säger inte om en sida är synlig: läs `visible` på varje kandidat före urvalet** *(runda 576, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Solpanelssatsen `74c421fb` låg i poolen som ett väntande utkast (`pending_review`, `needsAiPolish` sann) men var synlig i butiken, 0 steg från den lika synliga `afd99805`, och `syskon_likhet.js` (som skriver statusen ur mappningsraden) missade det medan `syskon_foton.js` (som märker raderna P eller D efter `visible`) visade det. En synlig sida med `pending_review` är en egen fråga och inget utkast.
- **Stjärnsvepets mall ska ligga i repot: den raderades i en städning av scratchpaden** *(runda 576, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. `stjarna_svep57x.py` matchar mot ett utsnitt ur `vl369b/arb409/cand/34e993ce/d3.jpg`, och den katalogen togs bort när gamla rundkataloger städades. Utan mallen återstår hörnmatrisen (nedre högra hörnet på alla foton, läst med ögonen), och en ny mall bör sparas i repot nästa gång ett foto med stjärnan hittas.
- **Syskon i samma serie kan dela SKU i utkasten, och `gate-sku.py` ser det inte** *(runda 576, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. De två flaskdomkrafterna hade båda `FP-lufthydraulisk`. `gate-sku.py` fäller dubbletter mot befintliga produkter men inte två utkast som skrivs i samma runda, så jämför SKU:erna i `variant.tsv` med varandra.
- **`bildkoll_fore.py` skriver *MELLAN SIDOR* när två inlästa utkast delar foton: det är en storleksfamilj med samma bilder** *(runda 576, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4))*. Magnetlyftarna för 300 och 400 kg hade identiska foton på alla sex positioner (0,003 till 0,007) och hölls båda.
- **Elvaror hålls tills spänning och stickpropp är styrkta, och en säljbild kan säga emot titeln** *(runda 576, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5))*. Vakuumförpackaren, våffeljärnet och rotisserieugnen anger ingen spänning, växelriktarens säljbild anger 120 VAC 60 Hz mot 230 VAC 50 Hz i titeln, ställdonet anger AC100 till 240 V utan synlig stickpropp och vakuumpumpsatsen nämner R12 och R22.
- **En titel som kallar ett kassaskåp brandsäkert är ingen brandklass** *(runda 576, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (6))*. Namnet och SEO bär inte ordet, och texten nämner det bara för att säga att källans titel kallar skåpet brandsäkert och att sidan inte återger det: sidan skriver att källan saknar brandklass, stöldskyddsklass, prov och intyg och lovar varken brandskydd eller skydd mot inbrott.
- **VEVOR:s kapacitetstal på kassaskåp stämmer inte med måtten: räkna volymen ur måtten innan ett kapacitetstal hamnar i ett namn** *(runda 577, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Räknat ur källans egna mått är den invändiga eller yttre volymen mindre än kapacitetstalet på alla sex lästa kassaskåp (till exempel 1,7 kubikfot mot cirka 27 L invändigt och 3,6 kubikfot mot cirka 86 L utvändigt), och runda 576:s publicerade skåp har litertalet i namn, SEO-titel och adress (fråga 498). Namnen på rundans fyra kassaskåp bär mått i stället för kapacitet, och sidorna skriver källans tal som källans uppgift och att måtten rymmer mindre. En spärr man måste komma ihåg glöms bort, så grinden finns: `tools/polish-kedja/vevor/kapacitet.py <arbetskatalog>` räknar volymen ur måtten i `ut.json`, jämför med kapacitetstalet och fäller när den största volymen är under 90 procent av det (kör den efter `ingest.py` och före namnen skrivs).
- **Läs alla tolv säljbilderna på varje kandidat: en säljbild kan säga emot en punkt** *(runda 577, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Insättningsskåpets punkt sa montering på vägg eller golv, medan en säljbild sa att skåpet är avsett för golv och att väggmontering inte stöds, och en annan att reservströmboxen levereras utan batteri. Bara tolv-bildsarken (`sheet_v_*.jpg`) visar det, eftersom utkastets sex foton inte bär texten. Sidan skriver båda uppgifterna och lovar inte väggmontering.
- **Ett utkasts foto kan visa ett skjutvapen, och skillens steg 3 säger vad som väntade på beslut** *(runda 577, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Position 3 på två dubbeldörrskåp visade en pistol, ett pass och sedelbuntar och en väska framför lågor (runda 495 hade sparat kassaskåpet som *väntar på ett beslut*): fotot stryks via `bort` (fem foton kvar), sidorna nämner inga vapen och frågan går till Leonard (fråga 499).
- **Ett par som `gate-bilddubblett.py` kallar misstänkt kan vara samma helbild i olika skala med en hängetikett: räkna sidans olika foton efter att dubbletterna tagits bort, inte före** *(runda 578, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Luftslangvindan `40a7580f` hade sex foton, grinden fällde position 4 och 6 (0,002) och kallade position 1 och 3 misstänkta (0,028), och sida vid sida var 1 och 3 samma vinda i samma pose, i större skala med en hängetikett och två expansionsbultar på 3, vilket är det fall grindens egen beskrivning anger. Efter strykningarna återstod fyra olika foton och sidan hölls över. Runbookens undantag för färre än fem bilder (beskärning av en säljbild så att texten hamnar utanför) kunde ge en femte bild men gjordes inte.
- **Serier med samma foton på olika kapacitet går inte att skilja åt med dHash, och tre av serierna delar fotona med en publicerad sida** *(runda 578, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Tvillingkontrollen gav 0 till 4 steg mellan flaskdomkrafterna för 4 och 6 ton, mellan 30 och 50 ton, mellan de flerriktade för 4, 6 och 10 ton, mellan magnetlyftarna för 100 till 2000 kg och mellan pergolafästena för 4 × 4 och 6 × 6 tum. Ett utkast som delar alla foton med en publicerad sida av en annan kapacitet väljs inte utan fråga (fråga 506).
- **VEVOR anger tryck i PSI: skriv PSI och cirka bar, och använd det lägre värdet när rullen och slangen anger olika** *(runda 578, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4))*. Luftslangvindan har 150 PSI för rullen och 300 PSI för slangen, och sidan skriver båda (cirka 10,3 och 20,7 bar, 1 PSI = 0,0689 bar) och använder 150 PSI som vindans arbetstryck. Omräkningen står i `matt`-anteckningen så att `gate.py` ser siffrorna.
- **En AI-etikett på utkastets eget foto är en strykning, och hörnmatrisen hittar den** *(runda 579, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Strandvagnen `7539831a` bar *Generated Character and Scene* i en mörk ruta nere till höger på position 2, och sex av säljbilderna (2, 3, 4, 5, 6 och 8) bar den också. I runda 570 var det bara säljbilderna som bar etiketten, och utkastets foton behölls; här bär utkastets eget foto den, så fotot stryks och fem foton återstår, vilket är minimum. Hörnmatrisen (nedre högra hörnet på alla sex foton) är fortfarande den enda kontrollen, eftersom stjärnsvepets mall saknas.
- **En spegelvänd komposition är samma foto även när vinkeln skiljer sig, och `bildkoll_fore.py` ser den inte** *(runda 579, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. `gate-bildspegel.py` kallade position 1 och 3 på rullvagnen `bc6c4987` lika (0,930 spegelvänt), men `bildkoll_fore.py` gav sex olika foton. Sida vid sida med position 3 speglad hade de samma lådordning, samma föremål på toppen och samma innehåll i lådorna, och de skilde sig bara i vinkel (utsnitten 1054 och 1313 bildpunkter breda) och i en skruvmejsel på golvet. Position 1 kan inte strykas, så position 3 stryks.
- **Källans kilo- och lbs-siffror följer inte varandra, och en siffra som finns i källan är inget bevis för att den stämmer** *(runda 579, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Gipsvagnen anger 750 kg i punkterna och 816,5 kg (1 800 lbs) i specifikationen, benförlängningsmaskinen 227 kg och 550 lbs, rullvagnens lådor 7,5 kg och 15 lbs (6,8 kg) och strandvagnen 74 och 75 kg mot 165 lbs, och lyftbordsvagnen `a797c237` har fått lbs omräknade till kilo i titeln (500 kg i stället för cirka 227 kg). `gate.py` släpper alla, eftersom varje siffra finns i källan. Sidan skriver alla värden, använder det lägsta och lovar inget, och en grind som jämför last- och kapacitetstal före texten (som `kapacitet.py` gör för volymer) är nästa rundas verktyg.
- **En mening som jämför två intervall måste läsas mot talen, även när varje tal finns i källan** *(runda 580, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Däckkantsätarens första text sa att säkerhetsventilens avlastningsvärde (115 till 125 PSI) låg inom den övre delen av arbetstrycket (87 till 116 PSI), men intervallet slutar nio PSI över arbetstryckets övre gräns. `gate.py` släpper det, eftersom varje tal finns i källan, och den första torra körningen gick igenom; felet hittades i en genomläsning två och en halv minut före den schemalagda skrivningen, som stoppades och byggdes om. Skriv värdena, dra ingen slutsats som källan inte drar, och läs varje mening med *inom*, *över*, *under*, *mellan* eller *alltså* bredvid två tal mot talen innan skrivplanen byggs.
- **`kapacitet.py` räknar bara liter, och en volym i gallon passerar tyst** *(runda 580, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Bränsletanken anger 15 gallon (cirka 56,8 liter) i specifikationen och 60 liter i punkterna, och verktyget svarade *ingen kapacitet att jämföra*. Räkna om last, volym, flöde och tryck i källan för hand tills en grind gör det (kg och lbs, liter och gallon, liter per minut och GPM, PSI och MPa), och lägg omräkningstalet i `matt` i sidans skrivsätt (med komma), annars fäller `gate.py` siffran.
- **AI-märket kan sitta uppe till vänster och vara på kinesiska (*AI生成*), också på en säljbild** *(runda 580, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5))*. Däckkantsätarens säljbild 3 bar det, och dess siffror (däckens uppumpningstryck, inte behållarens arbetstryck) återges inte. Hörnmatrisen gäller alla fyra hörn (`fyrhorn.py` gör de tre som `hornmatris<NNN>.py` inte gör), och en säljbild vars siffror sidan använder ska ses i alla fyra hörn innan siffrorna skrivs.
- **En titel utan syskon i poolen är ingen enskild vara** *(runda 581, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Filtret på titelns två första ord gav 25 utkast, men tretton av de arton som lästes föll på bilderna: samma vara säljs i flera längder, storlekar och förpackningar med samma foton under titlar som skiljer sig i siffrorna. Ta bort tal och enheter ur titeln innan orden jämförs (*6500 lbs saxdomkrafter* och *9000 lbs saxdomkrafter* har olika två första ord men är samma vara), och kör `syskon_foton.js` med varuordet före bildgranskningen. Ett bildkluster över första fotot ensamt är inget filter: det fann fyra familjer på 55 utkast.
- **Utkastets egna sex foton kan bära siffror som VEVOR:s tolv säljbilder inte har, och de kan säga emot varandra** *(runda 581, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Arbetsbordets foton 2 till 6 var bilder med engelsk text, och foto 4 och 5 bar 220 och 110 lbs och 23,6 och 17,3 tum medan säljbilderna bar 400 och 300 lbs och 4,9, 8,1 och 11,2 tum. Kunden ser fotona i galleriet, så sidan skriver alla värden, säger att de skiljer sig och utgår från de lägsta, och siffrorna ligger i `matt` så att `gate.py` ser dem. Läs `sheet_d_*.jpg` lika noga som `sheet_v_*.jpg`.
- **Alla fyra hörn på alla tolv säljbilder är en rutin (`fyrhorn_v.py`)** *(runda 581, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5))*. Ett ark per kandidat med övre vänster, övre höger, nedre vänster och nedre höger på v01 till v12 (240 hörn på fem kandidater, inget märke) är den kontroll som runda 580:s kinesiska AI-märke pekade ut. En produktrendering som återanvänds i en rumsbild räknas som olika foton av `bildkoll_fore.py` men fångas av `gate-bildspegel.py` och ska ses med ögonen.
- **Jämför utkastets namn med avläsningens namn direkt efter `ingest.py`** *(runda 582, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Kylarsatsen `15a2b2f5` hade titeln *31 delar* och en avläsning som började *47 delar*, och det 47-delade syskonet låg 60 steg bort: avläsningen hörde antagligen till fel utkast, och alla grindar läser samma källa och hade släppt en sida med fel delar, mått och tillbehör. `jfr_namn.py` skriver namnen sida vid sida och fäller när ett tal i utkastets namn saknas i avläsningens.
- **En slug fälls när ett ord på exakt tre tecken står före ett tal på minst tre tecken med en siffra, även när ordet är vanlig svenska** *(runda 582, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. *hal-127* (*hål på 127 mm* utan å) fälldes av `gate-sku.py` som artikelnummerform, och slugen byggdes om utan ordet. Skriv talen efter ett längre ord eller före sin enhet (*127-mm* fälls inte).
- **En differensbild avgör ett par som `bildkoll_fore.py` kallar misstänkt** *(runda 582, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Svart tillbehörsrad med ett vridet föremål är samma foto med en del tagen i en ny vinkel (avloppssatsens position 3 ströks), ljusa konturer överallt är två olika renderingar (lyftkrokens position 3 och 4 behölls). `diffbild.py` lägger fotona över varandra och skriver arket.
- **`syskon_likhet.js` listar rader som delar ett sällsynt tal och ett ord, och skriver kandidatens egen titel sist** *(runda 583, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1) och (2))*. Väggracket `040d272a` (9U) hade syskon på 12U och 15U i samma serie (68,04 kg i titlarna, samma ramdesign) som varken titellikheten (0,33) eller fotona (66 steg, olika höjd ger olika bildförhållande) såg, och en storlek hör till en sammanslagen sida. `tal=` listar sådana rader (talet i högst åtta titlar) och `egen=` visar kandidatens titel, eftersom titeln mitt på raden är syskonets (runda 582 läste den som kandidatens). En rad i `tal=` är ett skäl att läsa syskonets sida och jämföra fotona med ögonen före valet.
- **`bygg_runda.py` vägrar en slug eller SKU med ruttens artikelnummerform** *(runda 583, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3))*. Samma fälla två rundor i rad (*hal-127* i runda 582, *bas-500* i runda 583: tre tecken, bindestreck och minst tre till med en siffra), eftersom regeln bara stod som text. Bygget skriver träffen och stannar, så fällan syns före grindkörningen.
- **Läs varje *enligt punkterna* mot `punkter` i `ut.json` och mot fotona, inte mot utkastets egen text** *(runda 583, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5))*. Korrekturläsningen fångade sju fel som ingen grind ser: ett namn med *stora däck* som var en egen sammanfattning, en strålsamlare som bara stod i utkastets text, bälgar *av gummi* utan stöd i källan, ett ordagrant översatt *bakat ytskikt*, två hjul och en påse skruvar som fotona inte visar och en alt-text som beskrev armen fel.
- **Räkna fotona med inbränd text på `sheet_d_*.jpg` direkt efter inläsningen och före modulen, och håll varan när fem av sex har engelsk säljtext** *(runda 584, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Säkerhetsskåpet `44349b3a` hade sex olika foton där position 2 till 6 var säljbilder med rubriker (*COLD-ROLLED STEEL*, *GROUND CONDUCTOR* och liknande), och regeln att bilder med säljtext på engelska eller tyska stryks lämnar då ett foto, under fem. Modulen hade redan skrivits, eftersom arbetsbordet i runda 581 publicerades med fem sådana foton, men det är ingen ledning så länge frågan 519 (b) är obesvarad. Ingen grind och ingen OCR ser texten, så kontrollen är ögonen på kontaktarket.
- **Etiketten på varan kan bära det källans text saknar: läs den i fullstorlek innan en mening om vad källan saknar skrivs** *(runda 584, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Lyftmagnetens foto 1 och 6 bar varningarna (förbjudet att stå under eller i vägen för lasten, förbjuden överlast), 400 kg, arbetstemperaturen och ett diagram med stålets tjocklek och luftspalten, med 100 procent mot en plan yta och 50 procent mot rundstål, och cylindrarnas etikett på foto 5 gav märktryck, cylinderdiameter och minhöjd. Beskär och förstora 1,6 till 2 gånger, och lägg tal som bara står på fotot i `foto-tal.txt`.
- **Svarar butiken med Vercels utmaning (403, `x-vercel-mitigated: challenge`) går livekollen att göra med `web_fetch_vercel_url` och `live_fran_vercel.py`** *(runda 584, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (7))*. `hamta-live.sh` fick 403 på varje hämtning från 09:04, och en enkel `curl` gav samma svar sexton minuter senare. Vercel-kopplingens inloggade hämtning gav HTTP 200 med sidans HTML (ett anrop per sida, och svaret sparas i en fil när det är stort), `python3 tools/polish-kedja/live_fran_vercel.py runda-vevor-NNN <filerna>` lägger dem i `live/<id8>.html`, och `livegrind.py`, `livekoll.py` och egna kontroller läser dem som vanligt. `live-galleri.mjs` kom förbi utmaningen i en webbläsare. Stoppa `hamta-live.sh` när det bara ger 403, så att butiken inte belastas i onödan.
- **Ett omdöme som uppmuntrar överlast på en lyftanordning döljs, och listan från `nyaord.py` ska läsas efter påhittade ord** *(runda 584, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (4) och (5))*. Ett tyskt omdöme (5) sa att lyftmagneten bär mer än sina 400 kg och att skribenten köper en till för att bära ett ton, vilket säger emot sidans nominella belastning och etikettens förbud mot överlast, så det dolts. `nyaord.py` visade *axelord* i reboundnätets text (jargong som ingen kund förstår) bland 45 nya ord.
- **`kategori-bort.yml` fäller i läget `torr` före huvudskrivningen, så ordningen är skrivningen, torr körning, skarp körning och återläsning** *(runda 585, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Den torra körningen kräver att de kategorier som ska ligga kvar redan är kopplade (*ska ligga kvar men är inte kopplad till*), och det blir de först när `polish-write.yml` har kört. Efter skrivningen anger den torra körningen hur många länkar som ska bort (2), den skarpa körningen tar `bekrafta` lika med antalet och verifierar själv, och återläsningen (`--strikt`) väntar tills borttagningen är klar, annars fälls den av de länkar som skulle bort. Planen ligger i `tools/polish-assets/kategori-bort/<plan>.json` och körningarna ligger utanför Aosoms och VEVOR:s fönster.
- **Skrivningen tar upp till 289 s från dispatch, så slutmarginalen mot nästa fönster är 290 s och inte 272 s** *(runda 585, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Mätt 09:28:00: *Plan:* efter 59 s, den första Wix-skrivningen omkring 2 minuter och 50 sekunder efter dispatch och den sista (omdömena) efter 4 minuter och 45 sekunder, mot 2:30 och 4:32 i runda 584. Skillnaden är hur snabbt GitHub startar körningen. Dispatcha tidigast 146 s före ett fönsters slut och senast 290 s före nästa fönsters början.
- **Läs listan från `nyaord.py` efter påhittade delnamn, och mät textlikheten mellan kapacitetssyskon i samma serie** *(runda 585, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3) och (4))*. Första bygget gav *käkplatta* och *bärstag* bland 8 nya ord, och de blev *käftplatta* och *stag*. De tre lyftmagneterna på 400, 600 och 1000 kg har foton 21 till 25 steg från varandra (så tvillingkontrollen släpper igenom dem) men 0,94 i ordföljdslikhet (`difflib.SequenceMatcher` på orden i texten), och cylindrarna 0,81 till 0,82. Ingen grind mäter textlikhet mellan sidor, och frågan om det räcker går till Leonard (539 (b) och 542).
- **Beskär, vrid och förstora varje läsbar etikett på varan med `etikett.py` innan texten skrivs, och skriv aldrig *källan saknar* före det** *(runda 586, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (1))*. Tredje rundan i rad där etiketten i fullstorlek gav det källans text saknade: däckkantsätarens foto 4 (vriden 31 grader och förstorad 2,2 gånger) sa att behållaren bara ska fyllas från en servicestation eller ett liknande lågtryckssystem (högst 145 PSI), och det första utkastet till sidan hade skrivit på tre ställen att källan inte har någon uppgift om påfyllning. Lågprofilsdomkraftens etikett på foto 5 hade femton varningar, och släpvagnsdomkraftens etikett på foto 5 kallade den en rörmonterad domkraft att svetsa fast med vev uppifrån, medan punkterna också kallade den bultmonterad. `python3 tools/polish-kedja/vevor/etikett.py <arbetskatalog> <id8> <foto 1-6> <x0,y0,x1,y1> [grader] [skala]` skriver `etikett_<id8>_d<foto>.jpg` (positiva grader vrider medurs, skalan är förstoringen), och uppgifterna läggs i `matt`. Märken, modellrader, importörer och adresser på etiketten skrivs aldrig.
- **Poolen med saldo 80 och uppåt är uttömd på enskilda utkast: läs `pool.js` för saldo 50 till 79 (847 kandidater, de 400 första lästa, 355 kvar från offset 400), och räkna med att sju av tio ohanterade utkast är familjer** *(runda 586, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (2))*. Av de 195 ohanterade bland de 400 första gav `syskon_likhet.js` 140 med titellikhet 1,0 (storleks-, effekt- och kapacitetsfamiljer) och 10 under 0,4, och de enskilda var i huvudsak elvaror (läs spänning och stickpropp på säljbilderna, se nästa punkt). Fem sidor kom ur poolen på knappt 20 minuter (09:44 till 10:03) när varje utkast lästes med ögonen och på etiketterna.
- **En elvara kan bära 125 V på en säljbild trots uttag av Schuko-typ på fotona, och källans text säger inget: läs säljbilden med uttagen innan en elvara läses vidare, och håll den vid 125 V** *(runda 586, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (3), fråga 548)*. Elbänken `99589591` (4 nätuttag, 2 USB-portar och en LED-lampa på 8 W) har ingen spänning i källans text, men säljbild 5 anger *4 AC Outlets (125V / 12A)* och *1500 W Output*. Regeln om 220 till 240 V och europeisk stickpropp uppfylls inte av en märkning på 125 V, och sidan kan inte skrivas utan att antingen återge 125 V eller tiga om det, så utkastet hålls till svaret från Leonard.
- **Ordföljdslikheten mellan kapacitetssyskon kommer av mallen och inte av serien: 0,95 mellan tre sidor skrivna ur samma mall, 0,27 till 0,49 mellan sidor skrivna ur varsin källa, varsin etikett och varsina säljbilder** *(runda 586, `FLAGGADE-VEVOR.md` (szzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz), *Verktyg och fällor* (5))*. Mät de skrivna filerna (taggarna borttagna, delat på blanksteg, `difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()`, engångsmätning, ingen grind mäter textlikhet mellan sidor): lågprofilsdomkraften mot runda 579:s på 2 ton 0,363, däckkantsätaren mot runda 580:s på 8 liter 0,489 och högst 0,272 mellan de fem nya sidorna, mot 0,952 mellan de tre lyftmagneterna i runda 585 och 0,82 mellan cylindrarna. Skriv varje kapacitetssyskon ur sin egen läsning av källan, etiketterna och säljbilderna. Om Google ser det som dubbletter är en fråga till Leonard (539 (b) och 543 (d)).
- **Tvillingkontrollen hämtar publicerade sidor en i taget** *(runda 293)*. Fem `twin16.py` i
  parallell gav 403 från butiken och "0 bilder" för sex av sexton adresser. En tom träff är
  inget kvitto: kör om de adresser som gav noll, en och en, och kontrollera att antalet bilder
  är över noll innan du litar på avståndet.
- **VEVOR:s säljpunkter (`punkter`) bär fakta som beskrivningen saknar** (installationsguide,
  rengöring, material och målgrupp). De ligger i avläsningen (`FyndplatsVevorAvlasningar`,
  nyckel artikeln) och går att läsa privat i ett ExecuteWixAPI-anrop utan att skriva ut
  numret: `FLAGGADE-VEVOR.md` (hb). Lägg dem i `kallor.json` med `vevor_kalla.py` (tredje
  argumentet) och läs dem före texten.
- **Bilden vinner över källans material.** *Massivt trä* i titeln och punkterna fick stå bort
  när ett foto visade plywoodskikt (`FLAGGADE-VEVOR.md` (hd)).
- **Måtten och vad setet innehåller ligger i VEVOR:s sista funktionsbild (`f6`)** när källan
  saknar mått *(Leonard 2026-11-03: "kika på deras bilder")*. Avläsningen listar tolv bilder per
  vara, men importen tar bara de sex rena (`m100`). `f1`–`f6` är funktionsbilder med engelsk text,
  och `f6` är en måttritning med tabell (mått, material, vikt, maxlast, *Set Includes*, ibland
  ålder). Ritningens pilar avgör axlarna. Bilden kommer inte in i galleriet, men siffrorna
  läses och läggs som ett eget block med bara siffror och etiketter i `kallor.json`, och i
  `foto-tal.txt`. Adresserna bär artikelnumret och skrivs därför aldrig i en fil: läs dem med
  ExecuteWixAPI, hämta bilderna med `curl` till scratchpad under egna namn (`FLAGGADE-VEVOR.md` (hi)).
  Lägg blocket med `tools/polish-kedja/lagg_mattbild.py <rundkatalog> <block.json>`
  (`{id8: [rad, ...]}`): det ersätter bara sitt eget block, så `vevor_kalla.py`s block
  försvinner inte, och det nekar en rad med modellnumrets etikett (`FLAGGADE-VEVOR.md` (jb)).
  Säger bilden och källtexten emot varandra gäller reglerna i (ja).

**Kategorierna.** Importen och verktyget **"VEVOR — kategorier till utkasten"** kopplar varje
utkast till en avdelning och en underkategori enligt reglerna i `lib/vevor/kategorier.ts`.
Läs kopplingen i utkastet (`directCategoriesInfo`) **tidigt, i steg 2** (runbookens
*Kontrollera kategorin*), och bedöm den mot varan, inte mot regeln: regeln gissar på VEVOR:s
kategori och produktnamnet och har haft fel. Passar kopplingen skriver du samma namn i
`kategori.tsv`. Passar den inte, eller saknar utkastet kategori, lägger du varan i den
lämpliga (förälder, smalaste löv, och en sökordskategori bara när den passar varan) i
`kategori.tsv` i stället för att bara flagga den *(Leonard 2026-11-01)*. Workflowen lägger
till kategorier men tar aldrig bort någon: den felaktiga kopplingen skriver du som en rad
*Kategori att ta bort* i `FLAGGADE-VEVOR.md` (kort och kategorinamn), och den tas bort i
samma runda med workflowen **"Kategori — ta bort felaktiga kategorilänkar"** (runbookens
*Ta bort en felaktig kategorilänk*, som också beskriver engångsskriptet när verktyget inte
ligger på `main`). Det behöver inte längre Leonards begäran *(Leonard 2026-11-02, "Ja" på
frågan om importens felaktiga länkar får tas bort direkt i kommande rundor)*. Passar ingen
kategori i trädet flaggar du utkastet med ett förslag på en ny.

- De nya kategorierna från 2026-10-31 är dolda i Wix tills de har tio publicerade
  produkter. Cronen `kategorier-synlighet` (minut 37 varje timme) visar dem då av sig själv.
  Polera därför minst tio utkast ur samma nya underkategori innan du går vidare till nästa.
- Butiken bygger brödsmulan av de synliga kategorierna. En vara som bara ligger i dolda
  kategorier får *Hem / Butik / produkt*, och livegrind fäller den som `KATEGORI SAKNAS`
  tills kategorin visats. Kör livegrind igen efter nästa körning av cronen. En vara i en dold
  underkategori under en synlig avdelning (Verktyg & Maskiner, Bil & Garage) får avdelningen
  i brödsmulan och fälls inte.
- Kategoristeget kan skriva till en dold kategori först när PR #841 ligger på `main`
  (planerat till natten mot 2026-11-01). Före det fäller torrkörningen namnet som okänt, och
  då skrivs ingenting.

**Varianter.** En familj är en sida med en VEVOR-artikel per variant. Ge den en rad i
`sammanslagna.tsv`, som en sammanslagen Aosom-sida (se *En sammanslagen sida skrivs om med
`sammanslagna.tsv`* i runbooken). SKU-steget hoppas då över, och varje variant behåller sin SKU.
Sammanslagningsverktyget i *Syskon blir val på sidan* tar bara Aosom-artiklar
(`utkast_ej_aosom`). Ett VEVOR-syskon som importen inte slog ihop, alltså samma vara i en annan
färg, ett annat mönster, en annan storlek, längd eller förpackning, läggs i stället på sidan med
**"VEVOR — lägg ett syskon som färg, storlek, längd eller förpackning på en annan VEVOR-sida"**
(`vevor-sammanslagning.yml`, `plan` och sedan `byt`), en givare per körning, innan sidan poleras.
Sidan vi behåller får vara ett utkast. En publicerad sida går också, men först efter att dess namn gjorts
utan sidans värde (`namnet_bar_varde`), och texten och adressen skrivs om efteråt. Verktyget håller familjeregeln själv och vägrar syskon med
olika effekt, kapacitet eller modell: de får egna sidor och poleras var för sig. Se *Syskon som
importen inte slog ihop* i `docs/claude/11-vevor-steg-8-syskon-betyg-recensioner.md`.

**Säkra familjer är gjorda (2026-11-08, `FLAGGADE-VEVOR.md` (mu)).** 23 värdar och 28 givare blev
sammanslagna sidor i runda vevor-87 till 94. Det som återstår är grupperna som klassningen
stoppar: barnkonstbord, konsolbord och skrivbordsavdelare (samma vara i annan färg, prisgap på 600
till 1 840 kr), stegen (annan modell), mattorna (två axlar på fyra sidor), BBQ-dörrarna (nio sidor,
tre av dem med samma mått) och 13 små familjer vars axel eller pris är oklar. De slås inte ihop
utan Leonards besked.

**Paketstorlekar som importen inte slog ihop** *(Leonard 2026-11-02, bordsdukarna: "ja slå ihop
proffsigt", via Wix API)*. VEVOR säljer samma vara som ett 3-, 6- och 10-pack, men varje paket
är en egen artikel utan länkar till de andra, och bara SPU:n är gemensam. Familjeregelns plan
kan inte bygga en familj av dem (de skiljer sig bara på förpackning och vikt), och Aosoms
sammanslagningsverktyg tar bara Aosom-artiklar och axlarna Färg och Storlek. Sammanslagningen
gjordes därför en gång för hand, på Leonards uttryckliga begäran. Sedan 2026-11-07 gör
VEVOR-sammanslagningen samma sak med axeln Förpackning (se *Varianter* ovan), och metoden nedan är
den som verktyget bygger på. Metoden, som den kördes:

1. **Spara en ögonblicksbild utanför repot** av de tre produkterna (GET med `MERCHANT_DATA`),
   lagret och de tre mappningsraderna (de bär artikelnummer). Varje skrivning har en flagga som
   bara läser och visar nyttolasten, och den avbryter om ett pris, en variant, en synlighet
   eller en mappningsrad inte är som i ögonblicksbilden. Läs saldot färskt: synken ändrar det
   (tio-packets saldo gick från 3 i rundans underlag 13:43 till 1 i ögonblicksbilden 17:10).
2. **Värdsidan**, den publicerade med längst historia: bildlistan med `PATCH /stores/v3/products`
   (fältmask `media`, bara `{ id, altText }` med id:n som redan ligger i Media Manager, så att
   ingen bild importeras om), sedan **ett** anrop till `products-with-inventory` med optionen
   och alla varianterna. Optionen heter **Förpackning** (`lib/vevor/axelklass.ts` klassar den
   som `forpackning`, som får dela sida; *Antal dukar* hade blivit `funktion`) med val som
   *3-pack*, *6-pack* och *10-pack*, med siffra i varje. Värdens variant behåller sitt id, pris,
   kostnad och saldo. Varje ny variant får givarens pris, `revenueDetails.cost` och saldo, och
   en egen SKU (`FP-…-svart-3-pack`) som skiljer sig från givarnas, så att ingen SKU står på två
   sidor. Därefter länkas varje val till sin pakets bild (`PATCH /stores/v3/products`, fältmask
   `options`, `variantsInfo` och `visible`, `variantsInfo` ordagrant ur en läsning med
   `MERCHANT_DATA` och `revenueDetails` reducerat till `cost`), och Wix läses tillbaka: val,
   varianter, priser, kostnader, saldon och länkar. Faller variantskrivningen återställs
   bildlistan.
3. **Mappningen**: värdens rad får en variant per artikel med `choices: { Förpackning: "…" }`,
   Wix-variantens id och SKU, `aosomSyncedQty` per variant (radens är summan) och `vevorArtiklar`
   med alla tre. `artikelbild` (`lib/aosom/artiklar.ts`) ska ge `flera`: olika artiklar, olika
   Wix-id, och radens artikel bland dem. Kontrollera det innan du skriver. **Skriv raden direkt
   efter Wix (här inom en minut) och aldrig runt minut 50**, när VEVOR-synken går: en variant
   som Wix har men mappningen inte känner till får sitt lager nollat (`okandaVarianter`).
   Wix-skrivningarna gjordes 17:15–17:17 UTC, utanför både minut 50 och Aosoms synkfönster
   (:12–:29 var tredje timme).
4. **Givarna**: den publicerade avpubliceras (smal PATCH, bara `visible: false`, läs tillbaka),
   båda raderna pensioneras som Aosoms dubbletter (`pensioneraDubblett`: `supplierProductId: ""`,
   `draftStatus: "rejected"`, `needsAiPolish: false`, `vevorArtiklar` kvar), och en 301 skrivs
   till `FyndplatsRedirects` **efter** avpubliceringen, eftersom omdirigeringsgrinden vägrar en
   källa som är en synlig produkt och ett mål som inte är det. En dold givare som aldrig varit
   publicerad behöver ingen 301. Givarnas recensioner följer inte med, eftersom recensionerna
   ligger i Postgres och inget VEVOR-verktyg flyttar dem; kontrollera att inga synliga
   recensioner finns på givarna först.
5. **Texten** skrivs som en sammanslagen sida i en egen mini-runda: `sammanslagna.tsv` med
   `kort`, tab och antal varianter, och **tomma** `sku.tsv` och `variant.tsv` (`gate-sku.py`
   avbryter annars). Källan i `kallor.json` är de tre artiklarnas källor efter varandra. Lägg
   paketets stora bild på källposition 3 i `bilder.tsv`, eftersom `bygg-media.py` lägger plats 3
   sist (måttskissregeln). Namn, adress, titel och text får inte bära ett enskilt paket.
   Skrivworkflowen rättar variantbilderna själv före återläsningen.
6. **Adresserna**: byter värden adress i textsteget skrivs en 301 från värdens gamla och från
   givarens adress till den nya, när värden bär den. Den som skrevs före textsteget pekade på
   värdens gamla adress, eftersom ett mål som inte är en synlig produkt bara hade lett till en 404.

**Det här i runbooken gäller bara Aosom:** *Vad källan är värd* (den tyska feedtexten),
*Syskon blir val på sidan*, Aosom-verktygen för bilder och EN 71-beslutet. Resten gäller
båda leverantörerna, också laglighetsgrinden, dubblettskärmen och recensionerna.

**Leksaker.** Beslutet om EN 71 gäller bara Aosom. Leonard lättade leksaksregeln för VEVOR 2026-11-03
(`FLAGGADE-VEVOR.md` (hj)): en VEVOR-leksak poleras och publiceras också när källan bara namnger
amerikanska normer (CPC, CPSIA, ASTM) eller ingen norm alls. Texten säger då bara det källan säger:
åldersgräns, last, material och de normer som faktiskt står där. Skriv aldrig *Uppfyller EN 71*
eller någon annan norm utan stöd i källan. Barnmöbler och leksakslådor som bara bär CPC och CPSIA
poleras som vanliga varor. En norm räknas som namngiven när den står i klartext (CE, CPC, EN 71,
CPSIA, ASTM, CPAI-84, CPSC; `FLAGGADE-VEVOR.md` (ge); mätt 2026-11-03 namngav 11 av 252 leksaksutkast
en norm, (ha)). Produktsäkerhetsraden skrivs *Certifierad enligt CE och CPC.* när källan namnger de
två, och bara det källan säger. Åldersgränsen står i texten och som *Rekommenderad ålder: …* i
Produktsäkerhet, månader förblir månader. Saknar källan mått läser du dem ur `f6`, se *Bilderna* ovan.
Leonards besked 2026-11-03 för leksaker (`FLAGGADE-VEVOR.md` (hu), (hv), (hx), (ie)): ett barn i bild,
också under åldersgränsen, är inget skäl att stryka bilden; riktiga förpackningar i bilderna får
stå kvar när texten säger att de inte ingår; en recension daterad efter dagens datum döljs; och en
last som källan bara anger i pund skrivs om till kilo, *181 kg (400 lb)*, i varje fält inklusive
metabeskrivningen (runbookens steg 5, regel 2).

**Produktsäkerhet.** Tillverkaren och ansvarig i EU kommer från motorn (VEVOR:s standardrad,
Leonards beslut 2026-10-29). Säkerhetsavsnittet skriver du som vanligt, ur källans text.
VEVOR-varor har ingen förhandsöversättning, så utan ditt avsnitt har fliken ingen
säkerhetsinformation.

**Recensionerna.** Steg 7 tar bara med recensioner om produktens egna artiklar. De andra
räknas och kräver inget beslut. Recensionerna om en annan artikel är dolda och kundernas foton
hemflyttade sedan 2026-10-31 (16 756 dolda rader, 1 438 foton på 1 011 recensioner). En
recension vars artikel inte går att avgöra ligger kvar som väntande och syns inte (5 234 rader
samma dag).

**Priset.** Prisgrinden gäller VEVOR-rader sedan 2026-10-30: importen satte regelpriset, och
VEVOR-synken skriver det varje timme när den är påslagen. Säger grinden *PRISGRINDEN FALLER*
är det drift, och då rör du inte priset.

**EU-lager.** Utkasten saknar märkningen "EU-lager", eftersom VEVOR:s sida inte säger
vilket land lagret ligger i. ✅ **Avgjort 2026-11-03** *(Leonard: "Vevors produkter är också eu vara")*:
VEVOR-varor är EU-varor och ska bära märkningen, och hundvagnen `c21cf56b` behåller den den ärvde.
⚠️ Importen (`lib/vevor/to-product.ts`) och poleringens skrivsteg sätter den inte: mätt 2026-11-03 saknade
alla 40 provade av 197 publicerade VEVOR-sidor märket. Tills det är åtgärdat ska ingen sida
publiceras med ett annat besked än Leonards.

**AliExpress-tvillingskärm före varje urval** *(2026-11-04, `FLAGGADE-VEVOR.md` (je) och (jf))*. SucceBuy är VEVOR:s
egen AliExpress-butik, så varje utkast kan redan finnas som en publicerad AliExpress-sida, också när fotona är olika
(`dHash` hittade bara tre av sju par). Hämta registret ur `FyndplatsMappings` (`supplierName` innehåller *SucceBuy*:
176 rader, 144 publicerade 2026-11-04; skriv aldrig ut `supplierProductId`, `supplierId` eller `sourceUrl`), matcha
kandidaterna mot de engelska titlarna i `seoTitle` och lägg bilderna bredvid varandra. Ett utkast med en
AliExpress-tvilling polerar du inte som en egen sida: ommappa AliExpress-sidan (nästa stycke) eller, när båda är
publicerade, gör som på värmarna. Båda är liveändringar som Leonard svarar ja på först. ☠️ Kör skärmen före `ghw.py write`: den startar `skriv` direkt när `torr` är klar (49 s), och att döda `ghw` avbryter inte en körning som redan startat (runda leksak-12, `FLAGGADE-VEVOR.md` (jk)). Sök på tyska, engelska och svenska titelord (*Spieltisch*, *Laufstall*, *table tennis*) och inte på korta ord som träffar mitt i andra (*Ping* träffar *Camping*): i runda leksak-26 låg en publicerad 3-i-1-bordssida utanför den första listan och hittades först efter skrivningen (`FLAGGADE-VEVOR.md` (kb), fälla 10). Sök också på det enskilda substantivet och inte på en fras: *water bladder* träffar inte titeln *Water Storage Bladder* (runda vevor-48, `FLAGGADE-VEVOR.md` (le)). `$contains` ignorerar skiftläge (mätt 2026-11-05), så versaler behövs inte. Läs alla registertitlarna med ögonen också, eftersom 176 rader tar en minut. En träff med flera utföranden (en AE-sida med fyra volymer) rörs inte: utkastet i en annan färg polerar du som en egen sida med färgen i namn, slug och titel.

**Samma vara som en publicerad AliExpress-sida** *(Leonard 2026-11-03, parkeringsvärmaren `22fb6792` och
`5e964d36`)*. Är VEVOR-dubbletten ett osynligt utkast mappar du om den publicerade AliExpress-sidan, som på hundvagnen
(`FLAGGADE-VEVOR.md` cz–dg). Är **båda sidorna publicerade** behålls den polerade VEVOR-sidan med sina recensioner, eftersom
ingenting flyttar recensionerna (lärdom df): skriv en 301 från AliExpress-sidans adress till VEVOR-sidans med
**"Lägg till 301-redirect"** (en rad i `batch`, `force=true` eftersom källan fortfarande är synlig), dölj sedan AliExpress-sidan
med den smala `visible`-PATCH:en (`{ product: { revision, visible: false }, fieldMask: { paths: ["visible"] } }`), läs tillbaka
och räkna med 12–25 minuter innan adressen svarar 308 (mätt 12 minuter på parkeringsvärmaren och 22 på husbilsvärmaren; cachade karuseller som listar den dolda sidan visar den kvar i upp till sex timmar, och klicket leder vidare). Sök hela `FyndplatsRedirects` efter rader som rör någon av adresserna först,
eftersom workflowens lista bara visar de 200 senaste. AliExpress-sidans mappningsrad rörs inte: den håller dubblettspärren mot en
ny import av samma vara. Bevis för att varan är samma är specifikationen rad för rad och VEVOR-loggan på AliExpress-sidans foton
(se (fs) och (ft)).

**Är VEVOR-dubbletten ett osynligt utkast: ommappa AliExpress-sidan och polera den som en VEVOR-sida** *(Leonard 2026-11-03, badringen `a7129990`, campingbordet `85996bde` och MIG-svetsen `d211a4fd`; `FLAGGADE-VEVOR.md` (fu))*. Jämför bild för bild och specifikation rad för rad först: bara exakt samma vara (storlek, modell, utförande) ommappas, och en AliExpress-sida med flera utföranden rörs inte. Efter ommappningen (cz–dg) skrivs sidan om ur VEVOR:s källa: `kallor.json` bär bara utkastets text och namn (inte AliExpress-sidans, så att siffergrinden fäller ett tal som bara stod där), det som bara AliExpress-texten påstod skrivs inte (UV-skydd, maxlast, spänning, material som VEVOR inte anger), AliExpress-sidans Fyndplats-kort tas bort och galleriet byts mot utkastets bilder (strukna: AI-genererade scener med inbränd text och packbilder med amerikansk nätkontakt), kategorin ur utkastet läggs till och de befintliga ligger kvar. Adress, SKU, recensioner, EU-lager-bandet och priset (`prisLast`) lämnas. Etikett 3 läggs sist av `bygg-media.py` när ingen alt-text börjar på *Måttbild*: lägg VEVOR:s bild 6 på etikett 3 om VEVOR:s ordning ska bevaras. Saldot på en sådan sida är AliExpress-tidens tills synken läst artikeln, så `gate-lager.py` kvitteras med skälet i `grind-undantag.txt`. Priset låses upp på Leonards begäran med *Pris — lås eller lås upp ett pris*, och recensionerna följer inte med: kopiera utkastets väntande rader som `las` på utkastet säger gäller sidans egen artikel (`<sidans id>__<suffix>`, `vevorArtikel` utan prefixet `vevor:`) och kör sedan recensionssteget på sidan (`las`, besluten, `torr`, `skriv`).

**Frakt och retur** *(Leonard 2026-10-30)*. Frakten kontrolleras inte före publiceringen, och
priset räknar med att VEVOR tar 0 kr i frakt. Butiken har ingen returadress för VEVOR, så en
kund som returnerar får adressen per mejl.
