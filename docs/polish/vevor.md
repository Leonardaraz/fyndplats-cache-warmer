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
`supplierProductId` som börjar med `vevor:` och ingen av granskningsflaggorna ovan. Räkna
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

**Kön för flera rundor, bilderna och recensionernas stil** *(rundorna 539 till 556, 2026-11-30; `FLAGGADE-VEVOR.md`, avsnitten om rundorna 539 till 550, 551 och 552, 553, 554, 555 och 556)*. Kör flera rundor i följd med `tools/polish-kedja/vevor/kedja.sh runda:plan_sha256 …` (nohup, ett enda skript): den kör `torr`, väntar ut synkfönstren (VEVOR :41–:57 så att körningen hinner klart före :45, Aosom :08–:32 UTC var tredje timme) och kör `skriv` via `kor.sh`. ☠️ Vänta aldrig på en annan bakgrundskedja med `kill -0 <pid>`: en klar, ej avläst process blir en zombie och väntan tar aldrig slut. Bildadresserna hämtas med vanlig `curl` (ingen låtsad User-Agent), och `img.vevorstatic.com` måste vara tillåten i miljöns nätverk. Före push: `python3 tools/polish-kedja/vevor/rec_stil.py <rundkatalog>` prövar översättningarna mot reglerna i `lib/reviews/polering.ts` (tre punkter, *Sammantaget*, tankstreck, märkesnamn); runda 545 föll på det i torrkörningen. En produktetikett i en bild med ett läsbart serienummer stryks som bilden, och en bild där ett genomskinligt foto ligger över produkten räknas som kollage. Lasten i pund skrivs *kilo (pund)* i varje fält med kilotalet i `foto-tal.txt`. Kategorierna efter skrivningen: återläsningen visar importens länkar som *extra kategorier*, och `kategori-bort.yml` (planerna `vevor-543-550`, `vevor-551` och `vevor-552`, torr och skriv) tar bort dem i ett eget steg efter den sista skrivningen; butikens sida är cachad och visar den nya brödsmulan först när den räknats om.

**Familjesidor som importen byggt, polerade som sammanslagna sidor** *(runda 554, 2026-11-30; `FLAGGADE-VEVOR.md`, avsnittet om runda 554)*. När de enskilda varorna är slut är kön importens familjer: en väntande sida med flera varianter, en VEVOR-artikel per variant. Mätt 2026-11-30 var det 380 sidor, och bara de vars axlar `lib/vevor/axelklass.ts` släpper (färg, mönster, storlek, längd, förpackning) är kandidater; en axel som är `oklar` eller en funktion (effekt, kapacitet, modell, antal av en del) lämnas åt Leonard. ☠️ Kontrollera varje variants saldo (8 eller mer), att specifikationsskillnaderna förklaras av axeln och att varje variant har fem olika rena foton innan sidan väljs. Verktygen: `hamta_familj.js` (ExecuteWixAPI, bara läsning, högst två eller tre sidor per anrop) → `ingest_familj.py <arb> <svar…>` (bygger `cand/<id8>/` med `data.json`, `ut_<i>.json` per artikel, `valbilder.json`, galleri- och källark; kör med `/usr/bin/python3`) → `syskon_twin_alla.py` (tvillingkoll över alla galleribilder, hoppar över kandidatens egen rad) → `bygg_runda.py` (ett källblock per variant i `kallor.json`). Skrivsättet: `sammanslagna.tsv` med `kort<TAB>antal varianter`, tom `sku.tsv` och `variant.tsv`, och `ordning-kallan.txt` med källordningen; texten skriver varje variants egna fakta (*den mindre bänken väger 10 kg och bär 180 kg*) och en uppgift som bara gäller en variant står bara på den. Står ett värde olika i källan skrivs det tal som skyddar köparen (lägre last, lägre skärlängd och inre mått, högre yttermått), utan reservation i texten, och talet står i `foto-tal.txt`. Priset och SKU rörs inte: återläsningen ska visa samma priser, SKU och synlighet som före. ☠️ Varje varians bilder är länkade till valet (`options[].choicesSettings.choices[].linkedMedia`), så en bild som ska bort stryks med `bilder-bort.yml` före textskrivningen (torr, sedan `skarp=ja` med sha som `bekrafta`; högst tio bilder per körning, huvudbilden och sista bilden i ett val kan inte tas bort, sidan behåller minst fyra), och alt-texterna byggs om för det som blir kvar. Alt-texterna ska vara unika och nämna färgen där fotot visar den. Recensionerna bär `kopt` (varianten köparen valde) och en recension med ett tal som skiljer sig från sidans (pund mot kilo, tum mot millimeter) döljs och flaggas i stället för att översättas. Efter skrivningen: återläsning (`bygg_aterlas.py`, `jfr_aterlas.py`), `live_rund.sh` med `livegrind.py`, `livekoll.py` och `rec_live.py`, och `node tools/polish-gates/live-galleri.mjs <adress>` som klickar varje val och ska visa minst fem olika foton per variant.

**Syskonutkast i samma serie slås ihop före poleringen** *(rundorna 555 och 556, 2026-11-30; `FLAGGADE-VEVOR.md`, avsnitten om dem)*. Importen slår bara ihop syskon som VEVOR länkar eller som delar SPU, och många serier ligger kvar som ett utkast per längd, storlek eller färg (mätt 2026-11-30: 23 kakelskärare i fyra serier, 20 sparkcyklar). Så hittar du dem: `tools/polish-kedja/vevor/syskon_alla.js` (ExecuteWixAPI, bara läsning) hämtar raderna över alla leverantörer på svenska och engelska titelord, `syskon_twin_alla.py` jämför hela galleriet (samma hjälte-rendering med avstånd 0 är samma serie), och `bildkoll_fore.py` räknar olika foton (spegelvända kopior och infografik räknas bort). En serie är ett par när bilderna är en ny rendering per längd, specifikationsraderna är lika och varje variant har minst fem olika rena foton efter strykningen; ett utkast med bara fyra olika foton (`4d4cb118`) eller en enda vanlig bild (`bf346c09`) väntar. Slå ihop med **"VEVOR — lägg ett syskon som färg, storlek, längd eller förpackning på en annan VEVOR-sida"** (`vevor-sammanslagning.yml`, `ref=main`): `plan` före varje `byt`, en givare per körning, och den första givaren på en sida utan val sätter sidans eget värde med `varden_behall` (*Längd=800 mm*). ☠️ Ange `sku` själv (högst 40 tecken, till exempel *FP-manuell-kakelskarare-1000*) när sidan har en SKU som verktyget bygger vidare på, annars svarar planen `sku_ogiltig` och `sku_for_lang`. `bilder` tar givarens foton som följer med (*2,3,4,5,6*), så att en infografik med inbränd text lämnas kvar. Spara körningarna som ett skript med `plan` och `byt` i följd, minut 30–40 (Aosoms fönster slutar :29 och VEVOR:s börjar :45): fem sammanslagningar tog fyra minuter. Därefter hämtas sidorna om med `hamta_familj.js`, strykningar görs med `bilder-bort.yml` (torr, sedan skarp med sha; en struken spegelkopia är den med omvänd text) och sedan skrivs sidan som en sammanslagen sida enligt stycket ovan. Fyra saker till: (1) ett tillbehörsfoto som två sidor delar kvitteras i `bilddubblett-ok.txt` och läggs sist med `ordning-sist.txt` (`kort  pos[,pos]  skäl`), så att en produktbild blir huvudbild. (2) `ordning-kallan.txt` behåller källordningen när källposition 3 är ett vanligt foto. (3) Kör aldrig `gate-bilddubblett.py` och `gate-bildspegel.py` samtidigt: de skriver till samma `orig/`-katalog och ger en trunkerad bild (`OSError: image file is truncated`); radera `orig/` och kör om. (4) Siffror som en variants källor anger olika (vikten på en längre modell som är lägre än den kortares, antalet skenor, ett vinkelomfång) skrivs med det värde som skyddar köparen eller utelämnas, och familjens olikheter står per modell i texten.

**Rundorna 557 till 563 (2026-12-01): tvillingar, namn, livehämtning och läsningar** *(`FLAGGADE-VEVOR.md`, avsnitten om rundorna 557 till 563)*. (1) ☠️ **Tvillingkontrollen körs före bygget och med kandidatens egna varuord**, på svenska och engelska och med flera stavningar (`syskon_alla.js` har orden i en lista som du ändrar själv): runda 561 fick fyra tvillingutkast av stolparna först efter skrivningen, eftersom orden *stolpe* och *folkmassa* inte stod i listan. Samma foto på en publicerad sida stryks på kandidaten (`stryk en delad bild`), och blir färre än fem kvar hålls kandidaten. En AliExpress-tvilling (SucceBuy-sidan, `supplier` med frågetecken i listan) polerar du inte som egen sida innan Leonard har sagt ja till ommappningen. VEVOR återanvänder samma galleri för flera storlekar: en serie i flera storlekar på flera sidor kan dela två fotoset (kopplingsdosan i runda 562), och den lagas bara genom en sammanslagning med ett fotoset per storlek, så den hålls. Två listningar med samma mått på samma axelvärde (bowlingväskan) är dubbletter och ingen storleksfamilj. (2) **Sidans namn bär inget axelvärde** (storlek, längd, tjocklek, färg, antal): `vevor-sammanslagning.yml` stoppar en publicerad sida vars namn bär sidans värde (`namnet_bar_varde`), och namnet kan inte bytas utan en ny skrivning. (3) **Läs högst två eller tre familjer per `ExecuteWixAPI`-anrop** och kontrollera att `,"pad"` finns kvar i den sparade filen: ett svar som sparas i en fil kapas vid 100 000 tecken, och datat före paddingen går då förlorat. Spara varje läsning under ett nytt filnamn. (4) **`git pull` kan hänga**: använd `git fetch origin <gren>` och `git merge --no-edit FETCH_HEAD`. (5) **Livehämtningen kan stoppas av Vercels webbläsarkontroll** (403 med `x-vercel-mitigated: challenge` och en kropp på 25 kB, `hamta-live.sh` avbryter med *AVBRYT*): hämta sidan med `tools/polish-gates/hamta-live-pw.js <adress> live/<id8>.html` och kör `livegrind.py`, `livekoll.py`, `rec_live.py` och `live-galleri.mjs` som vanligt. (6) **Tal som källorna anger olika skrivs inte** (vikten på 24-tumsskåpet, bärförmågan på campingskåpet, tredje måttet på stavmixern): flagga dem i stället. Tal som bara fanns på en sammanslagen givares sida läggs som `matt`-rader före sammanslagningen, och `vevor-familjebilder.yml` (`plan`, sedan `skriv` med `bekrafta`) bygger om galleriet på en sammanslagen, dold och opolerad sida där givarens foton är samma som sidans. (7) **Recensioner**: en recension vars original bär ett namn (`‹NAMN›`) ska döljas med skälet *originalet bär ett namn*, annars stannar `torr`; en recension vars tal säger emot sidans (till exempel dagar per fodermängd) döljs och flaggas. `kopt` med måtten skrivna som *8x4* fäller `leak.py` (artikelnummerformen): skriv *8 x 4* i `recensioner-kalla.json` före push. (8) **Kvittering av ett par på samma sida** skrivs `kort pos1 pos2 skäl` i `bilddubblett-ok.txt` (inte `kort:pos`), och skälet får inte bära ordet *leverantör*. (9) **Importens extra kategorier** tas bort med `kategori-bort.yml` efter sista skrivningen (planen i `tools/polish-assets/kategori-bort/` har `bort` och `behall` som sökvägar, `torr`, sedan `skriv` med antalet; körs utanför VEVOR:s och Aosoms fönster).

**Rundorna 563 till 566 (2026-12-01): urval, spegelmått, genus och dold kategori** *(`FLAGGADE-VEVOR.md`, avsnitten om rundorna 563 till 566)*. (1) **Skär kandidatlistan mot `FLAGGADE-VEVOR.md` före hämtningen**: av 358 importfamiljer utan runda nämndes 184 redan, många som hållna med skäl. Räkna träffar på id8 i den filen och i `vevor.md` och ta de utan träff. (2) ☠️ **Tvillingkontrollen på foton ser inte samma vara med andra foton**: magnetsopmaskinens syskon låg på avstånd 29 till 57 men var samma 24- och 36-tumsmodeller. Läs närmaste syskons titel och mått, och hämta de publicerade sidornas text (namn, val, mått) när titeln liknar. (3) **Importen lägger ibland två olika varor under en axel** (stentång och timmertång, uppdragbar duk och ramduk, fast och teleskopisk skyffel, svarta ribbade och grå täta trappsteg, sju och sex lådor): titta på valens första foton och specifikationernas material före bygget. (4) **Mät spegelgrindens par**: medelavvikelsen på 200 × 200 punkter efter spegling är 0 till 1 för en exakt kopia och 8 till 30 för olika foton (samma vy med och utan tillbehör ligger på 8 till 16 och är olika foton). Exakta kopior inom ett val räknas som en bild, och blir färre än fem olika kvar i något val hålls sidan (poolförvaringen). (5) ☠️ **Ingen grind läser genus**: byter du ett ord i en färdig text kan artikeln bli fel (*ett ytterficka*). Läs om meningen och sök rundans texter efter `ett` före utrumord. (6) **En dold kategori under en förälder anges som hela sökvägen** i `kategori-bort` (*Bil & Garage > Husbil & husvagn*), annars avbryter workflowen med *okänd eller tvetydig kategori*; importens kategori kan ligga före din i brödsmulan, och `livekoll.py` fäller det. (7) **En omskriven sida förnyas först ungefär fem minuter efter den första träffen** (`age` i hämtningen säger vilken sida du fick); en sida som aldrig varit i cachen visar den skrivna texten vid första träffen. (8) **Starta ingen skrivning efter :40**: fönstret :41–:57 i `kor.sh` är satt fyra minuter före synkens verkliga start (:45) och prövas bara vid starten. (9) **Köa nästa kedja medan den förra skriver**: `polish-write` har en gemensam kö, så `torr` väntar ut den pågående körningen och `skriv` väntar ut fönstret.

**Sammanslagning av ställdonsserien (runda 567, 2026-12-01).** (1) **Auto-läget nekar `vevor-sammanslagning.yml` i läge `byt`** (den pensionerar givarutkasten) tills användaren svarat ja på en direkt fråga: ett *Fortsätt* räckte inte (andra försöket nekades som *Undermining Oversight*). Torrkörningen (`plan`) går igenom. Ställ frågan med `AskUserQuestion`, nämn serien, antalet givare och att givarna pensioneras men inte raderas, och kör därefter hela serien i ett skript. (2) **SKU:n till givaren** skrivs `FP-<namn>-<värde>` utan tre tecken, bindestreck och tre tecken med en siffra (`12v-150`): det är artikelnummerformen i `redigera()` och fälls som `sku_ogiltig` (`FP-linjart-stalldon-150mm` går). (3) **Hitta serien ur hjältebilden**: dHash på de sex första bilderna av alla syskonutkast (`syskon_alla.js` och `syskon_twin_alla.py`) ger kluster där hjältebilden har avstånd 0 till 2, och ställdonen föll i fyra serier. Läs specifikationsraderna (spänning, kraft, hastighet, skyddsklass) innan du ber om ett ja: en delad hjältebild bevisar inte samma serie (330 lbs och 0,55 tum/s delade bild). (4) **Ordning och tid**: `plan` före varje `byt`, en givare per körning, minut 34–40 (Aosoms fönster slutar :33 de timmar som delas med tre, VEVOR:s börjar :41), fem sammanslagningar tar fem minuter. Därefter hämtas sidan om, sidan skrivs som en sammanslagen sida, och importens kategorier tas bort med `kategori-bort.yml`.

**Stående ja för rena serier och serier på publicerade sidor (runda 568 till 570, 2026-12-01).** (1) **Leonards stående ja** (*Stående ja för rena serier*, svar på en direkt fråga med `AskUserQuestion` cirka 16:57 UTC) gäller sammanslagningar av samma vara i andra färg, storlek, längd eller förpackning när torrkörningen är ren; auto-läget godtog det för de följande körningarna. Givarna pensioneras men raderas aldrig, sidan poleras direkt efteråt, och osäkra serier hålls och frågas om. (2) **En publicerad sida som sida kräver ett namn utan värdet**: `namnet_bar_varde` stoppade IP65-sidan (*203,2 mm slaglängd och 3000 N*), så en liten runda (569) bytte bara namnet först. (3) **Byter en publicerad sida adress** (1500 N-sidan ville från *fyra* till *fem* slaglängder) skrivs 301:an från den gamla adressen före skrivningen (`redirect-add.yml`, `force=true`), men den gamla adressen kan svara 200 med den nya sidan i många minuter efteråt: butiken serverar den ur en cachad slug-till-produkt-uppslagning medan Wix själv inte längre hittar sluggen, och `canonical` pekar då på den gamla adressen. Mätt på 1500 N-sidan: 308 till den nya adressen först 26 minuter efter skrivningen (en träff på den cachade gamla sidan startar omrenderingen, nästa träff får omdirigeringen). Räkna in det, och räkna helst inte med en slug som bär antalet val. (4) **Ett foto som är samma fil i två längder läggs bara till en gång**: 15 mm/s-sidan fick 11 bilder, fem länkade per längd och ett delat foto, och webbläsarmätningen visar sex per längd. (5) **Hitta serier utan facit**: samla de väntande enkelutkasten (`supplier $eq vevor`, `draftStatus $eq pending_review`, `needsAiPolish $eq true`, 8 298 enkelutkast 2026-12-01), gruppera på de tre första orden i titeln med siffror borttagna och läs gruppernas titlar; hundratals grupper med två till trettio utkast är samma vara i flera storlekar eller färger, men ett par har en annan kropp (500 mm-ställdonet mäter 670 × 77 × 40 mm mot 78 × 45 mm och är vitt med orange motor), och en delad hjältebild eller en gemensam specifikation bevisar inte samma serie. Läs fotona och specifikationsraderna innan en givare tas med, och lämna tvivel till Leonard. (6) **Bilder i ställdonsserierna**: källan säger att bara tryckstången ingår medan fotona visar fästen och stift, så texterna nämner inga fästen (se (335)); IP65-sidans äldre påstående *två monteringsfästen ingår* togs bort när den skrevs om som serie.

**Rundorna 572 till 577 (2026-12-01): parallell session, inaktuell pool, källkonflikter och köerna** *(`FLAGGADE-VEVOR.md`, avsnitten om rundorna 572 till 577)*. (1) **En andra poleringssession kan arbeta på samma pool**: grenen `claude/seo-polering-runbook-review-uq6fwl` skrev rundorna `vevor-539` till `541` samma kväll med samma `polish-write.yml`. Före varje ny runda: hämta den grenen (`git fetch origin claude/seo-polering-runbook-review-uq6fwl`), läs `ids.tsv` i dess rundor och stryk kandidater som redan står där (`overlapp.sh` i scratchpaden gör det), och låt `kor.sh` vänta ut en pågående körning. Rundnumren krockar mellan grenarna (se fråga 342). (2) **Poolfilen blir inaktuell**: kontrollera `visible` på varje kandidat före hämtningen med `stores/v3/products/query` (`filter: { id: { $in: [ … ] } }`, 100 per anrop); en publicerad sida har ett svenskt kortnamn utan *VEVOR* i början och ett opolerat utkast börjar på *VEVOR* (18 av 204 var redan publicerade, bland dem kattburen `0e1f9492`). (3) **Källor som säger emot varandra skrivs inte som sanning**: *48 kvm* är 48 kvadratfot, *vikt per stycke* kan vara setets vikt, en last kan stå som kilo i punkterna och pund i måttbilden, och måtten i punkterna kan skilja från utkastets *Artikelmått*. Följ specifikationstabellen och måttbilden, utelämna det som inte går att avgöra (last, vikt) och flagga det i `FLAGGADE-VEVOR.md`. En titel som bär ett tal ingen annan källa har (*2,31 m² yta*) och ett omräknat tal (26 tum till 66 cm, 48 kvadratfot till 4,5 m²) läggs i `foto_tal`. (4) **Grindarna**: texten får inte säga *tillverkaren anger* eller *leverantören* (`gate.py`, LEVERANTÖR), flikrubriken ska vara exakt *Användning och skötsel* (annars `[FLIK]`), metabeskrivningen är högst 155 tecken, och ett utskrivet räkneord (*fyra*) utan siffra i källan är bara en varning. (5) **Bilder**: en spegelvänd kopia (medelskillnad 4 av 255 efter spegling) är samma foto; samma render med tillbehör inritade (borste och skiftnyckel) är samma foto om resten är pixelidentiskt, och du behåller då bilden med tillbehören; ett annat utsnitt eller en annan vinkel är ett annat foto. Ett foto som visar något källan inte nämner (ett lock på förvaringskärlet) eller fel antal (åtta fack på en tiofackshållare) stryks, och AI-märkningen sitter bara i ett hörn: kör `horn.py` på varje miljöbild. (6) **Köer**: `kedja.sh` kör `torr`, väntar ut fönstren och kör `skriv`; köa nästa kedja i ett eget nohup-skript som väntar på en rad `KLAR` eller `STOPP` i förra kedjans logg (`ko575.sh`), och starta aldrig två kedjor som dispatchar samtidigt. `kategori-bort.yml` delar kön (`polish-write`) med skrivningen: kör den i en lucka. (7) ☠️ **`polish-recensioner.yml` (`las`) pushar till grenen och faller med *rejected (fetch first)* om du pushar medan den kör**: kör om den utan en push emellan. (8) **Recensioner**: ett djurs namn utelämnas, en recension som säger emot sidan (*sex par per rad* mot sex par totalt), en om fel levererad modell och en vars original är otydligt döljs, och *kom snabbt* och pris utelämnas ur en översättning som annars är bra.
