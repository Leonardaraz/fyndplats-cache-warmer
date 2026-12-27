## VEVOR: steg 8, syskon, betyg och recensioner vid importen (2026-10-29)

Leonards tre önskemål 2026-10-29, alla vid importen: syskonen slås ihop till
en produkt, recensionerna följer med (VEVOR har sagt ja till att vi använder
dem), och en artikel med under 3,8 i snitt och minst fem recensioner
importeras inte.

**Läsaren** (`lib/vevor/sida.ts`) sparar betyget (`aggregateRating`) och upp
till tio recensioner (`review`) ur sidans JSON-LD: betyg, text, datum och
namn. Uppmätt på 35 sparade sidor: 33 hade betyg, 2 av dem under 3,8 med
minst fem recensioner. Texterna är på originalspråket (spanska, tyska,
engelska). En avläsning från före steg 8 saknar fälten.

**Betyget** (`betygshinder` i `lib/vevor/to-product.ts`): under `BETYG_GRANS`
(3,8) med minst `BETYG_MIN_ANTAL` (5) recensioner är hindret `lagt_betyg`. En
sida utan betyg är inget hinder. ☠️ En avläsning utan fältet (läst före
steg 8) är `betyg_okant` och väntar på nästa läsning, i stället för att
importeras på okänt betyg.

**Syskonen** (`lib/vevor/familj.ts`): sidans syskonlänkar
(`DETAIL_ATTR_LINK`) och syskonens egna avläsningar blir en produkt med en
variant per artikel och en axel per egenskap (`PRODUCT_DATA.attr`). Varje
variant bär sitt eget artikelnummer, saldo och inköp, och mappningen läses
som en sammanslagen Aosom-sida (`artikelbild`, utfallet `flera`), så synken
skriver lager och pris per variant. Uppmätt: 7 av 35 sidor hade syskon, 2–6
artiklar per familj.

Sju egenskaper som inte ska tas bort:

1. ☠️ **Värdena kommer från syskonets egen sida**, aldrig från länklistan.
   Bara syskon med en egen avläsning följer med.
2. ☠️ **Samma axlar och ingen kombination två gånger**, annars går
   varianterna inte att skilja åt. Då blir artikeln en egen produkt som förut
   och räknas i `familjer.ejSammanslagna`. Det gäller också ett axelnamn
   eller ett värde över 50 tecken (`for_langt_namn`, `WIX_MAX_VALNAMN`):
   Wix avvisar då hela produkten (`400 … choices[1].name has size 58,
   expected 50 or less`, importen 2026-10-30).
3. ☠️ **Ett syskon som redan sitter på en produkt följer inte med**, och en
   artikel vars familj redan finns som produkt importeras inte
   (`syskon_finns`). Den läggs till på familjen för hand. Dubblettspärren ser
   varianternas artiklar genom `vevorArtiklar` på mappningen (`$hasSome`,
   uppmätt mot skarpa Wix 2026-10-29).
4. **Ett syskon som är slut följer med med saldo 0**, så att det inte blir en
   egen produkt när det kommer tillbaka. ☠️ Ett utgånget syskon (`utgatt`,
   VEVOR:s `Discontinued`) följer inte med: det kommer inte tillbaka
   (2026-12-10, steg 2-avsnittet om utgångna varor).
5. ☠️ **Ett syskon utan betyg gör att hela familjen väntar**, och så gör ett
   syskon som inte lästs alls men står i läsarens kö (`arPaVag`, sedan
   2026-10-30, Leonard: *"Gör det som blir proffsigast och effektivare"*).
   Annars hade artikeln importerats ensam, och syskonet blivit en egen
   produkt eller blockerats av punkt 3. Väntan räknas som `syskon_vantar`,
   skilt från artikelns eget `betyg_okant`. Ett syskon som inte står i kön, är
   borta, saknas, har flyttat, är spärrat eller inte går att tolka väntar
   familjen inte på, för då hade den väntat för alltid.
6. **VEVOR:s egen svenska skickas som manuella namn** (`variantNameOverrides`,
   `axisNameOverrides`). Ett variantvärde går inte att döpa om i Wix efteråt,
   så en känd felöversättning rättas före: "20 miljoner" på en längdaxel blir
   "20 m" (`rensaVarde`).
7. ☠️ **Varje artikel får sina egna bilder, och varje bild finns en gång**
   (`familjensBilder`, sedan 2026-10-30). Se nästa avsnitt.

### Familjeregeln: bara färg, storlek, längd och förpackning delar en sida (2026-10-30)

Leonard 2026-10-30: *"Följ rekommendationen"*. En VEVOR-familj slås ihop
till en sida bara när varorna är samma produkt i olika färg, mönster,
storlek, längd eller förpackningsstorlek. Varor som fungerar olika (effekt,
kapacitet, modell, ett annat antal lådor) får en egen sida var. Skälet är
recensionerna: en recension av 1 800 W-sågen hör inte hemma på 850 W-sågens
sida, och Googles flöde kräver att varianter är samma vara.

`lib/vevor/axelklass.ts` klassar varje axel som `farg`, `storlek`, `langd`,
`forpackning`, `funktion` eller `oklar`. Uppmätt 2026-10-30 på 923 länkade
familjer: 473 olika axelnamn, vanligast Storlek (197), Färg (131), Kapacitet
(54), Stil (46), Kvantitet (44) och Typ (43).

Fem egenskaper som inte ska tas bort:

1. ☠️ **En funktionsenhet som skiljer gör axeln till `funktion`**, vad den än
   heter (W, kW, V, Ah, bar, psi, liter …). "Storlek: 3 L / 6 L" är
   kapacitet. En enhet som är lika i alla värden avgör inte ("5 kW-Röd").
2. ☠️ **En axel som inte går att avgöra är `oklar`** (Material, Stil, Form,
   ett mått utan tal) och familjen slås inte ihop. Gränsfallen listas för
   Leonard i stället för att gissas.
3. **Ett sammansatt namn avgörs del för del** ("Färg-Size", "Antal och
   färg"), och alla delar måste vara tillåtna.
4. ☠️ **Förpackning är bara ett namn som är en förpackning** ("Antal",
   "Kvantitet", "Antal stycken"). "Antal lådor" och andra antal av en del är
   funktion.
5. **Regeln prövas efter Wix gränser** i `byggFamilj`, så att
   `for_manga_axlar`, `for_langt_namn` och `samma_kombination` säger det
   verkliga skälet. En axel med samma värde för alla avgör inte. Utfallen
   räknas i `familjer.ejSammanslagna` (`funktion`, `oklar_axel`).

**Artiklar med samma SPU utan länkar** (`byggSpuFamilj`, `lasSpuGrupper`):
VEVOR länkar inte alla varianter. Artiklar med samma SPU och samma betyg
(snitt och antal) blir en familj när axlarna ur specifikationen (raderna som
skiljer, högst två, utan vikt, förpackning och artikelnummer) klarar
familjeregeln, titlarna förklaras av artikelns egna värden och ingen rad visar
en funktion som skiljer. Uppmätt 2026-10-30: 637 sådana grupper med 2 271
artiklar. ☠️ Bara artiklar utan länkar räknas till gruppen, så en ensam
artikel i en länkad familjs SPU blir ingen grupp. Sammanslagna SPU-familjer
räknas i `familjer.spu`. Specifikationsrättningen (`spec-ratta.ts`) tar en
SPU-familjs axlar ur mappningens val och en länkad familjs ur egenskaperna,
som importen.

**Recensionerna på en familj bär varianten kunden köpte** (`kopt` på raden,
"Svart / 50 liter", samma namn som familjens flik, `variantEtiketter`).
Importen sätter fältet, `/api/reviews/<id>` skickar det, och butiken visar
"Köpt: …". Recensionsverktyget ("VEVOR — recensioner om en annan artikel")
märker raderna på familjer som redan finns (`attMarka`, `markta`), ur
mappningens val. En produkt med en artikel får inget fält.

**De utkast som fanns före regeln** rättas med workflowen **"VEVOR —
familjeregeln på befintliga utkast"** (`plan` · `radera`) →
`/api/admin/vevor-familjeregel` → `lib/vevor/familjeregel-plan.ts`. Planen
säger vilka familjer som ska delas (`dela`, en axel för funktion), vilka
ensamma utkast som ska slås ihop (`slaIhop`, samma SPU) och vilka gränsfall
Leonard ska avgöra (`grans`, per axelnamn med Wix-id). `radera` raderar
utkasten i `dela` och `slaIhop` med samma spärrar som steg 8 (bara opolerade
och dolda, aldrig en produkt i en order, importen avstängd, `bekrafta` =
planens antal, planen får krympa men aldrig växa) och nollställer importens
markör, så att importen bygger om dem med regeln. ☠️ Gränsfallen raderas
aldrig. Ordningen: `plan`, importen av, `radera`, `plan` igen (raderbara 0),
importen på.

**Körd 2026-10-30** (Leonards ja efter planen). Planen 20:32 UTC: 5 411
opolerade utkast, 292 familjer, 116 att dela, 4 utkast att slå ihop (1
familj), 120 raderbara, 0 hinder och 59 gränsfall på 38 axlar. Importen av
21:16:53, `radera` 21:17–21:19: 118 raderade och 2 obekräftade (Wix läsning
släpade efter), och ett andra varv 21:22 fann dem borta (`fannsInte` 2) och
nollställde markören. Planen 21:23 gav 0 raderbara och 5 291 utkast, och
importen slogs på 21:24. Första körningen (21:33): 925 granskade, 30
importerade, 0 fel och 0 föräldralösa. Gränsfallen är orörda.

⚠️ **GPSR läses på radens artikel.** En familj har samma tillverkare, och
standardraden gäller alla. ⚠️ **Leverantörslänken pekar på ankarets sida.**
Den som beställer väljer varianten på VEVOR:s sida, som har samma väljare.

**Recensionerna** sparas som dolda rader (`importReviewsForProduct`, källan
`vevor`) med husets filter, och översätts och godkänns i /admin/reviews som
Aosoms. Ett fel där fäller inte importen och räknas i `recensioner.fel`.
Butiken visar källan `vevor` som okänd, utan märkning.

☠️ **Bara recensioner om produktens egna artiklar** (sedan 2026-10-30). VEVOR
visar en familjs recensioner på varje artikel i familjen: på 44 sparade sidor
gällde 129 av 424 recensioner sidans egen artikel och 295 en annan storlek,
färg eller vara i samma familj. 4 044 av 5 182 VEVOR-utkast med recensioner
delade minst en text med ett annat utkast, och en text låg på upp till 31.
Läsaren sparar artikeln kunden köpte (`artikel` på `VevorRecension`, ur
`REVIEWS_DATA.allReview[].goods_sku`, parad på texten), och importen tar bara
recensioner vars artikel finns på produkten (en familj: alla dess artiklar).

Fyra egenskaper som inte ska tas bort:

1. ☠️ **En recension vars artikel inte går att avgöra tas inte med** (`null`:
   saknas, fel form, eller två rader med samma text säger olika).
2. ☠️ **En avläsning från före 2026-10-30 väntar** (`recension_okand`,
   `recensionshinder`): utan artikeln hade produkten blivit utan sina
   recensioner för gott. Ett sådant syskon får familjen att vänta.
3. **Befintliga rader** rättas med workflowen **"VEVOR — recensioner om en
   annan artikel"** (`plan` · `skriv`) → `/api/admin/vevor-recensionsartikel`
   → `lib/vevor/recensionsartikel.ts`. En väntande rad om en annan artikel döljs
   (`rejected`, `doldAv: "annan_artikel"`), och verktyget visar den igen om
   artikeln senare blir en del av produkten. ☠️ Godkända rader och rader en
   människa avvisat rörs aldrig. Kör den före fotoverktyget, som hoppar över
   dolda rader.
4. ☠️ **Svaret bär bara antal och Wix-id.**

**Kundernas foton följer med recensionerna** (Leonard 2026-10-30: *"jag vill
att alla bilder följer också med recensionerna så det inte blir
dubbeljobb"*). JSON-LD bär inga foton, men sidans egen recensionsdata
(`window.REVIEWS_DATA.allReview[].reviewPic[].big_pic`) gör det. Uppmätt på 32
sparade sidor: samma recensioner som JSON-LD (304 mot 303), texten skiljer bara
på radbrytningar, och 36 av dem hade foton, 52 totalt. Läsaren parar ihop dem
på texten och sparar högst tre foton per recension (`bilder` på
`VevorRecension`). Bara `adsimg-custom.vevorstatic.com` tas.

Fem egenskaper som inte ska tas bort:

1. ☠️ **Fotona hämtas av oss och läggs i Wix med den bekräftade vägen**
   (`vevorKundbild` i `lib/vevor/recensionsfoton.ts` →
   `lib/wix/bekraftad-bild.ts`), med vår egen användaragent. Import File svarar
   direkt och hämtar senare, och var sjätte Aosom-bild blev en död adress så.
2. ☠️ **Ett foto som inte gick att ladda upp behåller sin källadress** på den
   dolda raden, som förut. `vevorstatic.com` står därför bland
   leverantörsvärdarna i `lib/wix/media-import.ts`, så att raden flyttas hem
   innan den visas.
3. **Recensioner som importerades utan foton** får dem med workflowen
   **"VEVOR — recensionernas foton"** (`plan` · `skriv`) →
   `/api/admin/vevor-recensionsfoton`. Den parar ihop avläsningens recension
   och raden på texten och skriver bara fotofälten. ⚠️ Fotona finns först när
   läsaren läst om sidan efter 2026-10-30, ungefär ett dygn för hela katalogen.
4. ☠️ **En rad som redan har foton rörs inte**, och en körning till skriver
   ingenting.
5. ☠️ **Svaret bär bara antal och Wix-id**, aldrig fotonas adresser eller
   recensionernas text.

VEVOR:s `big_pic` är en WebP (`?format=webp`, ~1,9 MB). Originalet utan frågan
är en JPEG på ~4,6 MB. Webp används.

**Läsarens prioritering** läser varje artikel på en familj lika ofta som
produkten (`lasPrioritetsunderlag`), eftersom synken behöver en färsk
avläsning av varje variant.

**Beskrivningen städas vid importen** (`rensaBeskrivning` i
`lib/vevor/to-product.ts`, Leonard 2026-10-30). Uppmätt på 1 200 avläsningar:
475 hade rader två gånger eller fler, 57 bar VEVOR:s reklamblock ("Vevor är
ett ledande varumärke …", "30-dagars gratis retur", "Snabb och säker
leverans", "24/7 uppmärksam service") och 218 sloganen "Prestanda på
proffsnivå utan kostnad". Löftena är VEVOR:s, inte våra, och ska inte kunna
följa med genom poleringen. Bara exakta rader tas bort (gemener, rensade
mellanslag), och rubrikerna (Nyckelfunktioner, Specifikationer, Paketets
innehåll) står kvar. Avläsningen rörs inte. Utkasten som importerades före
2026-10-30 ~01:30 UTC bär den gamla texten; poleringen skriver om den.

**VEVOR-synken är påslagen sedan 2026-10-30 19:22 UTC** (Leonard samma kväll:
"Följ rekommendationen"; tidigare "Vi kan sätta på den när vi börjar polera").
Ordningen var status, torr, skarp (408 lagersaldon, 0 fel), torr igen (3 lager
och 0 priser att skriva) och sist `pa`. Körningen 22:50 UTC granskade 5 764
rader, skrev 329 lagersaldon och 0 priser, med 0 fel. 5 216 hade okänt besked
och rördes inte: utkasten läses en gång per dygn, och en avläsning äldre än
tolv timmar är okänd.

### Varje färg får sina egna bilder (2026-10-30)

Leonards fråga om traktorskopskyddet: en grön variant, men galleriet visade
syskonens bilder och bara en grön. Importen gav familjen ankarets sex bilder
och bara huvudbilden från varje syskon, kopplad som färgbild. Ankarets
huvudbild låg dessutom två gånger, en gång i galleriet och en gång som
ankarets färgbild.

Nu får varje artikel sina sex bilder i galleriet, ankaret först, och alla
sex kopplas till artikelns värde på bildaxeln (`valBilder` på produkten,
flera länkar per val i `linkChoiceMedia`). Alt-texten är "<namn> – <värde>",
och ", bild N" från den andra. Wix tar 50 bilder, så över åtta artiklar får
var och en färre, minst en.

☠️ **Ett FOTO tas en gång, inte en adress** (`lib/vevor/bildinnehall.ts`).
VEVOR lägger varje artikels bilder i en egen mapp med en egen `timestamp`, så
storlekar av samma vara bär byte-identiska foton under olika adresser.
Damstövlarna `34777269` fick 36 bilder där sex hade räckt. Filnamnet räcker
inte heller: två färger av traktorskopskyddet heter båda `…-m100-9.jpg` men är
olika foton. Importen hämtar därför de valda bilderna med vår egen
användaragent och jämför md5, som är exakt Wix `hash` på en uppladdad fil
(uppmätt 2026-10-30). Ett foto som bara ett värde har kopplas till värdet. Ett
foto som flera värden har kopplas inte, och alt-texten nämner inget värde
(`gemensammaBilder`): butiken ger varje bild EN ägare, och en bild med ett
färgnamn i alt-texten hade hamnat på den färgen (headless-site
`lib/variant-bilder.ts`). Storlekar som bara har gemensamma foton får alltså
inga kopplingar alls, och alla storlekar visar samma sex bilder. En bild som
inte går att hämta räknas som ett eget foto. `gemensamma bilder` står i
importens loggrad.

⚠️ **Kopplingen kan falla när Wix tar emot bilderna långsamt.** Damstövlarna
loggade `kopplade 0/36 val (media ingest:ades långsamt)`. Rättningen nedan
fångar en sådan familj.

**De familjer som importerades före 2026-10-30** rättas med workflowen
**"VEVOR — rätta familjernas bilder"** (`plan` · `skriv`) →
`/api/admin/vevor-familjebilder` → `lib/vevor/familjebilder.ts`. Torrt som
default, och `skriv` kräver `bekrafta` = planens antal sidor att rätta.
Skrivningen går i steg som färgbilderna: uppladdning, galleriet med de gamla
länkade bilderna kvar sist, länkarna, galleriet utan dem, återläsning,
variantbilden.

1. ☠️ Bara opolerade, dolda VEVOR-utkast med fler än en artikel.
2. ☠️ Bilderna känns igen på sitt innehåll: Wix `hash` för filerna och md5
   för de adresser som inte redan finns som en fil. Utan känt innehåll gäller
   källan (Wix `sourceUrl`). En fil med samma innehåll som en planerad bild
   används i stället för en ny uppladdning, och en kopia av den går ut. En
   bild vars källa inte är någon av artiklarnas egna, och vars innehåll inte
   är planerat, stoppar familjen (`okand_kalla`).
3. ☠️ Faller en uppladdning rörs Wix inte, och första sidan som inte läser
   tillbaka som planen stoppar körningen.
4. ☠️ Svaret bär bara Wix-id, antal och en felkod (`fel.orsak`), aldrig
   felets text. Ett uppladdningsfel bär leverantörens bildadress, och i den
   står artikelnumret. Första skarpa körningen 2026-10-30 skrev ut en sådan
   adress i den publika loggen, och loggen raderades efter två minuter.
5. Svarar Wix 429 på en uppladdning stannar varvet som `strypt`, och
   workflowen väntar 90 sekunder och fortsätter, högst tre gånger i rad.
   Importen laddar upp mot samma gräns, så uppladdningarna går med
   `UPPLADDNING_PAUS_MS` (400) emellan. De filer som hann laddas upp innan en
   sida föll ligger kvar oanvända i Media Manager.

Ordningen: `plan`, `skriv` med planens antal, `plan` igen (att rätta ska
vara 0).

### Radera och börja om

De 1 048 utkasten från steg 4 är en artikel per produkt. Leonard sa ja
2026-10-29 till att radera dem och importera om. Workflowen **"VEVOR — radera
opolerade utkast"** (`plan` · `radera`) → `/api/admin/vevor-utkast-radera` →
`lib/vevor/radera-utkast.ts`.

1. ☠️ Bara rader med leverantören vevor, `needsAiPolish` och inte publicerade.
2. ☠️ Produkten läses färskt, och bara en dold produkt raderas.
3. ☠️ En radering räknas först när en läsning svarar 404. Annars ligger raden
   kvar, och tre i följd stoppar.
4. ☠️ En produkt som en order pekar på rörs inte.
5. ☠️ Importen måste vara avstängd för en skarp körning. Planen (torrt) går att köra
   med importen på och säger `importAktiv`.
6. ☠️ `radera` kräver `bekrafta` = planens antal. Följande varv får ha färre,
   aldrig fler.
7. Mappningsraden tas bort (`Store.deleteMapping`), och när allt är raderat
   nollställs importens markör. Importen slås inte på.

Bilderna ligger kvar i Media Manager (bildstädningen är avstängd helt sedan
2026-10-30).

**Körd 2026-10-30 00:10–00:23 UTC:** 1 043 utkast raderade och bekräftade,
noll i order, noll synliga. Wix läsning släpade efter raderingen på några
produkter, så de räknades som obekräftade och togs först i nästa körning
(`fannsInte`). Fyra körningar, sedan nollställdes markören och importen slogs
på 00:23. Leonard ville inte vänta ett dygn.

**Ordningen som planerades:** vänta ett dygn, så att läsaren har läst varje sida
med betyg (utkasten och katalogen läses en gång per dygn), och kör en torr
`prov` i "VEVOR — importen" (`betyg_okant` ska vara nära noll och `familjer`
över noll). Kör sedan `plan`, `radera` med planens antal, `plan` igen
(raderbara ska vara 0), och sist importen `pa` med Leonards ja.

### Syskon som importen inte slog ihop: VEVOR-sammanslagningen (2026-11-07)

Leonard 2026-11-07: *"Ja gör det"*. Importen slår bara ihop syskon som VEVOR länkar eller som
delar SPU. Andra syskon blev egna utkast: samma vara i en annan storlek, färg, längd eller
förpackning. Workflowen **"VEVOR — lägg ett syskon som färg, storlek, längd eller förpackning på
en annan VEVOR-sida"** (`plan` · `byt`) → `/api/admin/vevor-sammanslagning` →
`lib/vevor/sammanslagning.ts` gör ett sådant utkast till en variant på en annan VEVOR-sida, en
givare per körning. Förlagan är Aosoms verktyg (`lib/aosom/sammanslagning.ts`,
`docs/polish/syskon.md`) och handmetoden från bordsdukarna (`docs/polish/vevor.md`). Värdena
anges som `Storlek=813 mm` eller `Färg=Grå; Storlek=120 cm`, och sidans värde bara på en axel
sidan får för första gången.

Sju egenskaper som inte ska tas bort:

1. ☠️ **Familjeregeln styr.** Varje axel klassas efter sammanslagningen (`axelklass`), och
   `funktion` eller `oklar` stoppar (`familjeregeln_funktion:<axel>`,
   `familjeregeln_oklar:<axel>`). En rad i specifikationen som visar att varorna fungerar olika,
   jämförd mellan givarens avläsning och varje artikel på sidan (`arFunktionsrad`), stoppar
   också (`funktion_skiljer:<etikett>`). Artikelns egna rader (modell, artikelnummer, vikt,
   förpackning, EAN, garanti) räknas inte, med samma lista som importen (`INTE_AXEL` i
   `lib/vevor/familj.ts`). Utan den stoppade raden *Modell* varje par i den första
   torrkörningen (2026-11-07, ledstången). En ny axel heter Färg, Mönster, Storlek, Mått,
   Diameter, Längd eller Förpackning (`NYA_AXLAR`), och verktyget döper den efter sort som
   importen (`dopNyaAxlar`, sedan 2026-12-11): `Storlek` med mått i flera led blir `Mått`, med en
   varning i planen. Sidans egna axlar behåller sina namn, så givarens värde anges med sidans
   axelnamn: `Mått=…` på en sida med Mått, annars stoppar `saknar_varde_utkast:Mått`. En familj
   från importen behåller sina axelnamn. Se `docs/claude/49-valtaket.md`.
2. **Sidan vi behåller får vara ett opolerat utkast.** Två syskonutkast blir ett, och poleringen
   skriver sedan sidan som en sammanslagen sida (`sammanslagna.tsv`). En publicerad sida går
   också, men där stoppar ett namn som bär sidans värde (`namnet_bar_varde:<axel>`). På ett
   utkast är det en varning, eftersom poleringen skriver ett namn för alla varianter.
3. ☠️ **Bilderna känns igen på innehållet** (Wix `hash`, `getMediaHashes`). Ett foto som sidan
   redan har läggs inte till och kopplas inte. Givarens egna foton kopplas till givarens värde,
   och sidans egna till sidans värde när axeln är ny. En ny färg utan eget foto stoppar
   (`utkast_saknar_egna_bilder`): den hade visat en annan färgs bild.
4. ☠️ **Givaren ska gå att sälja.** Avläsningen ska finnas, inte vara borta och levereras till
   Sverige (`utkast_saknar_avlasning`, `utkast_borta_hos_vevor`,
   `utkast_levereras_inte_till_sverige`). Slut i lager är en varning.
5. **Recensionerna kopieras alltid, också från ett utkast**, med `kopt` satt till givarens
   variant. Givarens egna rader rörs inte, och avvisade rader följer inte med. När sidan får sin
   första axel får sidans egna rader sin variant.
6. ☠️ **Mappningen skrivs direkt efter Wix och aldrig i ett synkfönster.** `byt` vägras minut
   45–57 (VEVOR-synken går minut 50) och i Aosoms fönster. Sidans rad får en artikel per variant
   och givarens artikel i `vevorArtiklar`, och läses tillbaka som `flera`. Givaren pensioneras
   (`pensioneraDubblett`) men raderas inte, och `vevorArtiklar` står kvar på dess rad.
7. ☠️ **Priset rörs inte, och svaret bär aldrig ett artikelnummer eller en kostnad.**

Ordningen: `plan`, läs planen (familjeregeln per axel, bilder, recensioner, hinder), `byt`, och
polera sidan som en sammanslagen sida. Ligger givaren ute krävs `omdirigera=ja`: en 301 till
givarens variant skrivs före avpubliceringen, och då ska sidan vi behåller vara publicerad.
Rutten finns i produktionen sedan 2026-11-07 (PR #850). En ändring av verktyget gäller först när
den är mergad till `main`.

Första torrkörningen (2026-11-07, run 42421433072): ledstången 2 fot som sida och 3 fot som
givare. Planen gav `Längd: langd`, orörda priser (349 och 399 kr), 0 av givarens 6 foton
(alla sex är samma bilder som sidan redan har: VEVOR använder samma galleri för alla längder),
3 recensioner att kopiera och 5 av sidans att märka. Hindret `funktion_skiljer:Modell` ledde
till rättelsen i punkt 1.

☠️ **Ett val vars foton sidan redan har får för få bilder (2026-11-13, rengöringskitet
`b91a4d05`).** Punkt 3 betyder att ett foto som sidan redan har varken läggs till eller kopplas
till givarens val. Det spärrar bara ett val helt utan egna foton (`utkast_saknar_egna_bilder`), inte
ett val med få. Längderna 10,02 och 12,03 m hade fyra av sex foton gemensamma (byte-identiska,
`dHash` 0, samma foto med olika filnamn), så planen sa *18 på sidan, 2 av givarens följer med,
4 fanns redan*, och efter *Bilder bort* visade 12,03 m en enda bild i butiken (webbläsarkontroll
`rakna.js`: 5, 5, 5 och 1). **Räkna bilder per val live efter varje sammanslagning av längder och
storlekar** (`node tools/polish-gates/live-galleri.mjs <slug>`), minst fem per val. Lagas med
`bygg-agare.py` och en ägarlista för de delade fotona (`"6c1866": ["10,02 m", "12,03 m"]`, torrt
först; en skarp körning kräver att butikens sida bär `imageKopplingar`, och flera val i samma
option betyder *något av dem*), sedan `variantbild.yml` med `ids` (en id-skrivning av optionerna
nollställer variantens bild) och `kolla-agare.py` mot butikens sida. 12,03 m gick från 1 till 5
bilder utan att något annat ändrades (revision 20 → 21, priser, SKU, lager och kostnad
oförändrade).

☠️ **En struken bild som är valets enda länkade foto stoppas av *Bilder bort* (2026-11-13,
stripgardinen `c0a2348b`).** Givarens enda nya foto, VEVOR:s position 1 på 30,5 cm-remsan,
sa *150 ft* i sin text medan specifikationen säger 82 fot (2500 cm, 25 m), så bilden skulle
strykas. Sammanslagningen hade gjort den till valets enda länkade bild (de fem andra fotona var
gemensamma med sidans och olänkade), och torrkörningen av *Bilder bort* svarade
`val_skulle_sakna_bild (Storlek)` (*val Storlek: 1 → 0 länkade bilder*). Lagat i två steg:
`bygg-agare.py` med de gemensamma fotona som `"-"`, 20 cm-valets eget foto som dess val och
`"tomt": ["Remsbredd 30,5 cm, 3 mm"]` (valet lämnas utan länkade bilder, och butiken visar då hela
galleriet för det valet), torrt först (`valLankar`: 20 cm 1 → 1, 30,5 cm 1 → 0) och sedan skarpt
(revision 7 → 8, inga avvikelser), därefter *Bilder bort* (galleri 7 → 6, återläst).
Webbläsarmätningen 12:48 visade sex bilder för båda valen: 20 cm-valet de fem gemensamma fotona
och sitt eget, och 30,5 cm-valet, som saknar länkade bilder, hela galleriet. Fem gemensamma
foton räcker som minimum (runbookens *Minst fem bilder* per val).
Första argumentet till `bygg-agare.py` är UTFILEN: en körning som angav mallen
`lank-om-bilder.js` skrev över den (återställd med `git checkout`), och verktyget vägrar nu att
skriva över mallen. Två körningar av *Bilder bort* får aldrig gå samtidigt: ett vänteskript som
sökte efter ordet *fel* matchade *felrad* i den förra körningens lyckade logg, startade stripgardinens
körning mitt i glastavlans, och dispatchskriptet lade stripgardinens torrlogg på glastavlans körning.
Stripgardinens första skarpa körning föll med HTTP 409 utan att skriva något, och den andra,
efter att glastavlan var klar, gick igenom. Vänta på en exakt sluttext, inte på ett ord som står i
varje lyckad logg.

**Publicerade sidor går också, i en bestämd ordning (Leonard 2026-11-08: *"vi borde börja med
sidorna vi redan publicerat o fixa dom sen"*, och sedan *"Byt namn först"*).** Första
torrkörningen mot två publicerade gymnastikräckar (värd blå, givare lila) stoppades av
`namnet_bar_varde:Färg`: en publicerad sida bär sitt namn ut till kunden, så verktyget vägrar
den när namnet säger sidans eget värde, och alla polerade sidor har färg eller mönster i namnet.
Ordningen är därför:

1. `plan` mot paret visar hindret. Familjeregeln avgör också vad som är en familj: *Med matta*
   mot *Utan matta* är ingen packstorlek (`familjeregeln_oklar:Förpackning`), så de sex räckarna
   blev två sidor, tre färger utan matta och tre med.
2. **Värdens namn och SEO görs färgneutrala** med den vanliga poleringen, i en egen liten runda
   (runda vevor-85, mönstret från T73 i `tools/polish-kedja/mall-t`): filerna kopieras ur rundan
   som skrev sidan, bara `namn.tsv`, `seo.tsv` och `lager.tsv` är nya, och texten rörs inte.
   Läs sidan live först (`aterlas`-skriptet, facit ur rundans `vantat-hash.tsv`): är texten LIKA
   skriver rundan om samma sak.
3. **En givare per körning, `plan` före varje `byt`, `omdirigera=ja`** (givaren är publicerad).
   Verktyget lägger givarens foton på färgen, kopierar recensionerna, avpublicerar och
   pensionerar givaren och skriver en 301 till värdens adress med `?variant=`.
4. **Texten för alla färger** i en runda med `sammanslagna.tsv` (runda vevor-86): färgerna i
   inledningen, i egenskapspunkten och i `Färg:`-raden, en fråga om vilka färger som finns och
   unika alt-texter på varje bild, med färgen nämnd där fotot visar den. Titta på fotona först:
   samma bildtexter för tre färger blir tre lika alt-texter. Adressen får inte bära ett enskilt
   värde, så den byts till en neutral adress.
5. **301:orna direkt efter skrivningen** med `redirect-add.yml` (`batch`): värdens gamla adress
   till den nya, och varje givares adress till den nya med `?variant=` så att rätt färg är
   förvald. Verktyget upsertar rader, och målet måste vara en levande produkt, så de skrivs
   efter textsteget. Butikens produktsida cachas i sex timmar (`revalidate = 21600`), och ändringscronen
   tömmer bara produktens nuvarande adress. En gammal adress kan därför svara 200 med en gammal
   render (gammal titel och `canonical` på den gamla adressen) i upp till sex timmar efter
   301:an: 26 minuter mättes 2026-12-01 och 67 till 112 minuter för stålmaskinen (runda
   vevor-630). Redirect-rutten tömmer ingen cache. Kontrollera under tiden raden i
   `FyndplatsRedirects` och att Wix ger 404 för den gamla sluggen i stället för att vänta på
   308: ett 200 betyder inte att 301:an saknas.
6. Läs sidorna live när cachen gått om (`hamta-live.sh`, `livegrind.py`, `livekoll.py`).

Mätt 2026-11-08: registret har 755 publicerade VEVOR-rader, och 233 familjegrupper (titel utan
siffror, enheter och färgord) har minst en publicerad sida, 65 av dem med två eller fler. Många
av dem är olika varor med olika effekt eller kapacitet, och verktygets familjeregel stoppar dem.

**Storleksvärd, mätt 2026-12-04 (stålmaskinerna `40291c46` och `bfec74fc`, runda vevor-628
och 629).** Samma sex steg gäller när axeln är storlek: `plan` visar bara
`namnet_bar_varde:Storlek`, namnet görs storleksneutralt i en egen liten runda (filerna ur
rundan som skrev sidan, texten LIKA mot facit), och när givaren är ett utkast behövs ingen
301 för den, bara för värdens gamla adress. Kör `plan` med den SKU som ska användas före
`byt` (`sku_upptagen` syns bara där), stäng ute givarens dubbletter med `bilder=` och bygg
texten mot en syntetisk sammanslagen ingest (värdens `data.json` med givarens foton och två
varianter) före `byt`, så att alla grindar har körts och den publicerade sidan bara står med
en gammal text några minuter.

**En hel katalog av säkra familjer på en dag (Leonard 2026-11-08: *"Kör alla säkra familjer o dom
som är osäkra kolla upp"*).** Samma steg gjordes för 23 värdar och 28 givare (runda vevor-87 till
94, utfallet står i `tools/polish-gates/FLAGGADE-VEVOR.md` (mu)). Det som kostade tid, och som
nästa familj kan hoppa över:

1. **Klassa först och slå bara ihop de säkra.** Registret grupperades (titel utan siffror,
   enheter och färgord) och varje grupp fick `JA`, `SAKER`, `OSAKER` eller `NEJ`. Säker är en
   grupp där alla axlar är färg, mönster, längd, storlek eller förpackning, där givarna går att
   sälja och där prisskillnaden inte tyder på olika varor (`pris_x…` i klassningen). Barnkonstbord,
   konsolbord och skrivbordsavdelare är samma vara i en annan färg men har prisgap på 600 till
   1 840 kr och väntar på Leonards besked, stegen är en annan modell (vikt och mått skiljer), och
   mattorna har två axlar (storlek och färg) på fyra sidor.
2. **Byt alla värdars namn i en runda före sammanslagningarna** (87 för elva värdar, 90 för
   åtta, 93 för julgirlangen). `namnet_bar_varde` jämför bara det exakta värdet och fångar inte
   böjda former som *vitt* eller *mörkgrå*, så byt namn på alla.
3. **SKU skrivs ut av oss, högst 40 tecken** (`sku_for_lang`), och ett värde får inte
   innehålla kommatecken (`varde_ogiltigt`): *Svart och guld*, inte *Vit, svart och grå*.
4. **Ett tomt alt-textfält på värden fäller sammanslagningen** med Wix 400
   (`altText has size 0`) utan att något skrivits. Skriv värdens alt-texter först (runda
   vevor-88, bänkskivan).
5. **Galleriet på en sammanslagen sida** listas i livets ordning (värdens foton, sedan varje
   givares) med etiketterna 1, 2, 4, 5, … och sist 3, och `bilder-bort.tsv` är tom: värdens
   strukna positioner hör till den gamla numreringen och ger `STRUKEN BILD` mot det nya
   galleriet. Givarens strukna foton stängs ute med `bilder` vid sammanslagningen. Alla alt-texter
   på en sida ska vara olika.
6. **Foton som är samma bild enligt innehållet hoppas över** (värdens foto blir delat, utan val,
   och behåller värdens alt-text). Ett foto av samma motiv med annan hash läggs till på givarens
   värde, och då behöver det en egen alt-text som nämner värdet (*den större*, *den svarta*).
7. **Siffergrinden kräver siffran i källans form.** En omräkning (38100 mm som 38,1 m) märks som
   omräkning i `kallor.json` (`=== omräkning, inte källtext: … ===`), och SEO-raden skriver talet
   som källan gör (`71,12`, `600 eller 300 mm`). Saknas utkastskälla, som på julgirlangen som
   publicerades utanför en runda, byggs rundan ur livesidan med sidans egen publicerade text som
   källa, och en spec-rad *Vikt* heter *Fraktvikt* tills något visar att talet är varans egen vikt.
8. **Recensionerna som kopierades vid sammanslagningen** läses med `las` och översätts i kundens
   röst. En mening som inte stämmer för sidan (färger sidan inte har, verktyg som bara ingår i
   den andra storleken) utelämnas.
9. **Läs sidorna efter VEVOR-synken.** Skriv inte minut 50–54. Mätt 14:08 efter synken kl 13:50:
   19 sammanslagna sidor, orörda priser och ingen variant på noll i lager.
10. **En längdfamilj med åtta utkast: ledstången (runda vevor-222, 2026-11-13).** Sju givare lades
    på värden på fem minuter (01:07–01:12, `plan` före varje `byt`, utanför minut 45–57). Ange
    varje värde i källans egen enhet (*Längd=0,9 m*), inte omräknat från titelns fot (*0,91 m*):
    torrkörningarna med omräknade värden gjordes om, eftersom sidans text och siffergrinden
    använder källans värden. Utkast som delar bildfiler (här 2 och 3 fot, 4, 5 och 7 fot, och 10
    och 11 fot) ger inga nya foton och inga valbilder: bara fyra av åtta längder fick en egen
    valbild och visar i butiken bara sina sex bilder, medan de fyra som delar foton med en annan
    längd visar hela galleriet (mätt i en webbläsare 2026-11-13). Planen varnar *beskrivningen nämner sidans längd*: sidans
    text skrivs om för alla längder i en runda med `sammanslagna.tsv`. Den levande sidans lager
    (`stockQuantity`) och mappningens `aosomSyncedQty` är summan av längdernas saldon (1 459), och
    längden med lägst saldo (3) kan bli slutsåld först. Utfallet står i
    `tools/polish-gates/FLAGGADE-VEVOR.md` (rp).
11. **Importens egna familjer poleras som sammanslagna sidor utan givare (runda vevor-223,
    2026-11-13).** Ett utkast som importen redan gjort till en familj, med flera varianter och
    varje varians bilder kopplade till valet (till exempel 12 bilder, 6 per variant), får en rad i
    `sammanslagna.tsv` (antalet varianter), tomma `sku.tsv` och `variant.tsv` och alt-texter som
    nämner storlek eller färg. Kör familjeregelns plan (*VEVOR — familjeregeln på befintliga utkast*,
    läge `plan`) först och polera bara de som inte flaggas. Butiken visar bara vald varians bilder,
    så samma foto på två varianter är ingen dubblett i praktiken: kvittera paret i
    `bilddubblett-ok.txt`, eftersom skrivstegets skydd ändå vägrar att stryka en länkad bild. En
    variant kan vara slutsåld, och livegrind och livekoll flaggar då *OutOfStock på en variant*
    (SLUTSALD) även när det är rätt. Sidan öppnar på den variant importen skapade först, inte på
    den billigaste. Utfallet står i `tools/polish-gates/FLAGGADE-VEVOR.md` (rq).
12. **Samma foto flera gånger eller ett tredjepartsmärke i bilderna stoppar en importfamilj
    (runda vevor-224 och 225, 2026-11-13).** En luftslang med två varianter hade elva bilder men bara fem olika foton
    (position 1, 5 och 10 var samma foto, liksom 2 och 7, 3, 4 och 6 samt 8 och 11), och
    bilddubblettgrinden gav 8 fynd. Butiken visar bara vald varians bilder, så första varianten
    fick tre olika foton och andra fyra, under lägsta fem. Skrivstegets skydd vägrar att stryka en
    länkad bild, så familjen hölls i stället för att kvitteras. Räkna olika foton per variant, inte
    per sida: kvittera bara par som ligger på olika varianter (punkt 11). Samma sak gäller ett
    tredjepartsmärke som syns i varje varians bilder (märket på en borrmaskin eller på uppblåsbara
    leksaker i runda vevor-225): bilderna är länkade till valen och kan inte strykas av skrivsteget,
    och utan dem får varianten för få bilder. Titta på lifestyle-bilderna i full storlek innan en
    familj väljs. Två grindfällor från samma
    bygge: SKU-grinden läser tre tecken, bindestreck och tre tecken i en slug (`300-psi`) som ett
    artikelnummer, och SEO-grinden fäller ett riktigt minustecken (U+2212), så skriv *minus 40*.
    Ett omdöme som säger att kunden ändrade varan (nätet höjdes till 2,35 m) översätts utan den
    delen när den går emot sidans mått. Utfallet står i `tools/polish-gates/FLAGGADE-VEVOR.md` (rr)
    och (rs).
13. ☠️ **Valbilderna hör till EN axel, och delade foton blir olänkade (runda vevor-228,
    2026-11-13).** På en sida med två axlar (bordsdukarna: storlek och paket) kopplar verktyget
    bilderna till en enda axel (`bildaxel`, här paketet), så den andra axeln får inga egna
    bilder och visar den valda förpackningens. Butikens galleri visar de bilder som är
    kopplade till det valda valet tillsammans med ALLA olänkade, så ett foto som givaren delade
    med sidan (samma innehåll) läggs inte till en gång till och syns på varje val: garagegolvrullen
    visade tre kopplade och tre delade foton på båda storlekarna. Givarens bilder för en axel som
    inte får valbilder hör inte till något val, dubblerar ofta den andra axelns foton och kan bära
    märkning (en av dem bar *AI-Generated Character and Scene*). Stryk dem i skrivplanen, före
    skrivningen: skrivstegets spärr mot att tappa länkade bilder ser dem inte, och en strykning
    efteråt med *Bilder bort* kräver fil-id ur importens ordning (se *Bilder bort*). Identiska
    foton mellan paketen kvitteras i `bilddubblett-ok.txt` (`kort pos1 pos2 skäl`). Mät galleriet
    per val i en webbläsare (Playwright mot den levande sidan), inte i Wix-data, eftersom
    länkarna och de olänkade fotona bara syns där. Utfallet står i
    `tools/polish-gates/FLAGGADE-VEVOR.md` (rv).
14. ☠️ **SKU-hinder och foton som två syskonsidor delar (runda vevor-230, 2026-11-13).**
    Verktygets SKU för en ny variant är sidans SKU plus givarens värden och blir över 40 tecken
    på längre namn (`sku_for_lang`, tre av sex planer): ange `sku` själv, högst 40 tecken. En egen
    SKU med tre tecken, bindestreck och minst tre tecken som bär en siffra (`254-borstad`) fäller
    `sku_ogiltig`, eftersom artikelnummergrinden (`FORM` i `lib/polish/skrivplan.ts`) läser den
    som ett artikelnummer: skriv `254-mm-borstad`. Tre duschset av samma serie delade samma
    miljöfoto (en kvinna i en dusch, där bara sidoduschens färg skilde) och samma foto av
    handduschen, vilket bilddubblettgrinden fäller mellan sidor (0,000 till 0,018) och
    runbooken förbjuder mellan syskonsidor. På en sammanslagen sida är fotona kopplade till valen,
    och skrivstegets spärr vägrar att stryka en länkad bild: ett foto som måste bort tas bort
    med *Bilder bort* på utkastet FÖRE skrivningen (samma etikett i `bilder-bort.tsv`, torrkörning
    och bekräftad skarp körning, 40 sekunder var), medan ett olänkat foto stryks i planen.
    Strykningen får inte lämna ett val under fem bilder, så de två duschset som bara hade en
    bild att välja bort hölls i stället (varje färg har sex bilder, varav en är miljöfotot och
    en handduschens närbild som båda har). Samma rullfoto kan stå två gånger på en sida (en med
    ett litet underlägg i hörnet): strykningen valde den med underlägget. Utfallet står i
    `tools/polish-gates/FLAGGADE-VEVOR.md` (rx).

**☠️ Butikens delade alternativ *Storlek* är full: ett nytt värde får inte plats (mätt 2026-12-04,
runda vevor-631).** `byt` med den nya axeln *Storlek* föll två gånger när värdena inte fanns
sedan förut (träningsskorna `92621717` och `333dcc59` med *UK 7 / US 8* och *UK 11 / US 12*,
bågstativen `b798ce58` och `d7511754` med *2,4 × 2,4 m* och *2 × 2 m*) med `variantskrivningen
föll: Wix 400 ... CHOICES_LIMIT_EXCEEDED` (*Choices limit exceeded, more then 1000 choices per
customization*). Ingenting skrevs, och bilderna som hunnit läggas till rullades tillbaka
(bågstativets galleri 6 → 11 → 6). Orsaken är inte värdenas tecken: en option med samma namn och
render-typ är en **delad customization för hela butiken** (`lib/wix/limits.ts`,
`lib/wix/prune-customizations.ts`), och *Storlek* (TEXT_CHOICES) hade **999 av 1 000 val**, varav
909 används av en produkt och 86 är föräldralösa enligt nattens prune. Ett värde som redan finns
i hinken kostar inget: de gröna maskinernas *25 mm*, *32 mm* och *58 mm* gick direkt, och
lådskenornas axel *Längd* (127 av 1 000) har gott om plats. Ett nytt namn tar en av de få lediga
platserna, och två nya ryms inte. Före en sammanslagning på *Storlek*: läs hinken
(`POST /stores/v3/customizations/query`, bara läsning, räkna `choicesSettings.choices`) och
kontrollera att varje värde, exakt stavat, redan finns, eller välj en axel med eget namn och plats
(*Längd*, *Förpackning*), eller låt sidan vänta. Att frigöra de 86 kräver att Leonard slår på
pruningen (`PRUNE_DRY_RUN=false` i Vercel, nattens `prune-customizations.yml` är en torrkörning
som skulle ta 965 föräldralösa val och 33 tomma customizations i hela butiken), och det gjordes
inte. Värdet får inte ha parenteser (`varde_ogiltigt`).

**Fler fällor i verktygen (runda vevor-631).**

1. **`sku_upptagen` gäller också givarens egen SKU.** Lådskenornas givare hade importens SKU
   `FP-6-par-ladskenor-406-4-mm`, och `byt` med `sku=` på samma SKU föll, eftersom givarens
   produkt fortfarande bär den. Lämna `sku` tomt (standard är sidans SKU plus de nya värdena)
   eller välj ett namn som ingen produkt har. Standardnamnet kan också vara taget: på
   snabbbytesmaskinerna var `FP-knappmaskin-58-mm-75-mm` upptaget av stålmaskinens variant.
2. **`kor_wf.py` väntar ut den senaste körningen.** Tre `plan` som dispatchades samtidigt fångade
   alla samma körning, så två av tre planer visade fel sidas svar. Kör `plan` en i taget
   (cirka 35 sekunder var).
3. **En jobblista som läses med `IFS=$'\t' read` slår ihop tomma fält** (tab räknas som
   blanktecken), så `bilder` fick värdet *nej* och jq föll före anropet. Använd `|` som avgränsare.
4. **Läs givarna före `byt`** (`hamta_vevor.js` och `ingest.py`): efteråt är givarens artikel tömd
   ur mappningen, och `kallor_extra.py` får ingen avläsning.
5. **Scenfotot kan bära märkningen *AI-Generated Character and Scene* nederst i hörnet**, och den syns
   inte på kontaktarket. Alla fem snabbbytesmaskinerna hade den på position 2. Kör `horn.py` på varje
   scenfoto, stryk fotot på värden med *Bilder bort* före sammanslagningen och lämna det utanför
   givarna med `bilder=1,3,4,5,6`.
6. **En säljbild kan säga emot specifikationen.** Säljbild 7 på 75 mm-maskinen `f4e8b5db` skriver
   *Compatible Badge Mold Φ25 + Φ32 + Φ58 + Φ75 Round (each set)* och 4 kg, medan titeln och
   specifikationen bara säger Φ75, så sidan hålls tills det är avgjort.

**Fler fällor i verktygen (runda vevor-633).**

1. **Formen tre tecken, bindestreck och tre till med en siffra vägras i varje fält som går till rutten** (text, alt-text, SEO-beskrivning och slug). Solkabelns *MC4-kontakter* och sluggen *mc4-svart* stoppades av `gate-form.py` och `bygg_runda.py`, så sidan skriver *kontakter av typen MC4*.
2. **Standard-SKU:n (värdens SKU plus det nya värdet) kan vara ogiltig** (`sku_ogiltig`, mätt 2026-12-04 21:55 på `FP-30-48-m-100-fot` plus *6-1-m*). Ge då `sku` en egen kort SKU, till exempel `FP-solkabel-dubbel-6-1-m`, som ingen produkt har.
3. **Ett foto kan ha två ägare i samma option, och ett foto utan ägare (`-`) är gemensamt.** På en sida med en enda option (*Längd*) ger en lista i `agare` ett foto åt två längder, och torrkörningen visar vyn per längd med butikens nya regel (`kombinationer`). Det kräver att butiksändringen *en bild per kombination* är ute, och `bygg-agare.py` kontrollerar att sidan bär `imageKopplingar` före en skarp körning.
4. **Mät fotona före `plan`:** en familj vars foton bara är två olika vyer per färg kan inte nå fem foton per val och hålls (`06ff5f32` och `b9d0bc26`, de enkla solkablarna).

**Fler fällor i verktygen (runda vevor-634).**

1. **Förpackning-hinken har plats: 26 av 1 000 val efter rundan, 21 före.** Mätt 2026-12-04 23:15 med
   `POST /stores/v3/customizations/query` (bara läsning). Fem nya set tog fem platser. *Storlek* är
   fortfarande 999 av 1 000, *Längd* har 128 och *Färg* som text 522, så träningsskorna och
   bågstativen väntar kvar på *Storlek*.
2. **Flera givare på en värd tar en `byt` var, och den första måste namnge värdens eget värde.**
   Sidan får axeln *Förpackning* först i den första körningen, så `varden_behall` ska vara
   *Förpackning=25, 32 och 58 mm, 300 delar*. Ge varje givare en egen kort SKU (standard är värdens
   SKU plus värdet och kan vara ogiltig, se runda 633). Planerna tog 31 till 34 s och `byt` 34
   till 40 s.
3. **Ett foto kan ägas av flera set, och setet med en annan maskin har bara egna foton.** I `agare`
   ger en lista ett foto flera ägare i samma option. Fyra set delade fyra maskinfoton, och
   skrivningen (revision 18 till 19) gav fem foton under varje set utan avvikelser.
4. **Butikens sida är cachad några minuter efter en ägarskrivning.** `kolla-agare.py` 23:13
   (ålder 144 s) läste den gamla sidan och gav fyra avvikelser, och 23:17 (ålder 99 s) stämde allt.
   Läs åldern på raden *HTTP 200* före tolkningen.

**Order 10383 (2026-12-07): fel länk i uppslaget och val som blev "51 cm".** Leonard bad om
länken till leverantören för trädgårdsspaljén (`165fce9c`, sju förpackningar i axeln *Bitar -
Storlek*, kunden köpte *4 st - H71 x B20 tum*, 1 029 kr) och fick huvudartikelns sida, 1 st
60 × 15 tum. Han skrev att allt kändes fel och att sidan såg rörig ut. Han hade rätt på båda.

1. ☠️ **Orderuppslaget räknade bara ut artikeln per orderrad för Aosom.** `kallaFor` i
   `app/admin/source-lookup/actions.ts` gav en sammanslagen VEVOR-sida mappningens `sourceUrl`,
   alltså huvudartikelns. Rätt väg: orderradens variant, `artikelForTask(…, VEVOR_ID_PREFIX)`,
   artikeln, avläsningens `sokvag`, `sidadress` (`lib/vevor/variant-lank.ts`). Aosoms
   `lankaVarianter` får inte ta VEVOR-rader, för den laddar ner Aosoms flöde: raderna delas
   före länkningen. Datavägen är kontrollerad mot skarpa data (variant `eafdf6fc` → SKU →
   artikel → avläsning, i lager). Rättningen låg som PR #958 mot `main`
   (gren `claude/motor-orderlank-vevor`, förhandsbygget READY, 13 av 13 tester, `tsc` utan fel;
   patchen finns också i `tools/polish-assets/motor-orderlank-vevor-2026-12-07/`). Auto-lägets
   behörighetskontroll nekade först mergen till `main` utan ett uttryckligt ja. Leonard gav det
   samma dag ("merga 958 om den inte nollar butikens cache") och PR:en **mergades 2026-12-07
   11:29:42 UTC som `b029917e1`**. Bygget kontrollerades på merge-commiten (commit-statusen,
   11:32): motorprojektet *Deployment has completed* och butiksprojektet *Canceled by Ignored
   Build Step*. Butikens ISR-cache är alltså orörd, samma utfall som på #950 och #952. Rättningen
   fick inte ligga på poleringsgrenen, som ligger en månad efter `main` i koden (PR #896 har
   konflikter). Orderuppslag före den tiden gav fel länk för varje orderrad på en sammanslagen
   VEVOR-sida; slå upp om en sådan order om länken ska litas på. Att uppslaget nu ger rätt länk
   är mätt mot skarpa data och i tester, inte i den deployade admin-sidan (den kräver inloggning):
   kolla order 10383 där första gången. Behöver du länken innan dess: läs variantens artikel ur
   mappningen (`variants[].supplierVariantId`) och dess sida ur `FyndplatsVevorAvlasningar`.
2. ☠️ **Butiken kapade valen till "38 cm" och "51 cm".** `appendCmToInch` såg inte `H71 x B20`
   som ett mått (bokstaven står emellan), så bara det sista talet fick cm, och `utanTum` kastade
   sedan allt före ordet *tum*. Fem av sju val blev likadana, för varor på 649 till 1 419 kr.
   Skanning av alla 19 192 produkter (9 480 synliga): två synliga sidor (spaljén och
   trädgårdsbänken `e4aec6ef`, där *Metall 50 tum* och *Trä 50 tum* båda blev *127 cm*) och fyra
   utkast. Rättningen ligger som PR #959 mot `headless-site` (draft, gren
   `claude/butik-valetiketter`; patchen finns också i
   `tools/polish-assets/butik-valetiketter-2026-12-07/`) och är inte deployad, eftersom en
   butiksdeploy tömmer ISR-cachen och nattens gick 03:38 UTC. Den ska med nästa nattliga
   butiksdeploy, inte i dagtid. Mätt live 2026-12-07 08:44 UTC: spaljén visade fortfarande
   `38 cm` och `51 cm` i väljaren.
3. ☠️ **Ett valnamn går inte att byta i efterhand**, och en ombyggd option byter variant-id och
   tömmer lagerposterna (`docs/polish/varianter.md`). Ett visningsfel av det här slaget rättas i
   butikens kod, inte i datan, och på en sida med en betald order vore ombyggnaden en risk.
4. **Jag gick på en fälla som runbooken redan beskriver** (*Wix-läsfällor*): `products/query`
   utan `{ "query": { … } }` ignorerar sidningen och ger första sidan igen. Min första skanning
   läste samma 100 produkter 60 gånger (`nextCursor` oförändrad, 240 synliga av 6 000), och ett
   anrop med 70 sidor gav tidsgräns efter 60 s. Läs `scanned` mot en känd totalsumma och kör
   högst 30 sidor per anrop.
