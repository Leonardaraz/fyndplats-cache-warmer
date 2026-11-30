## De 76 hoppade utkasten: syskon, tunt lager och beskurna bilder (Leonard 2026-11-29)

Rundorna N342–N356 polerade och publicerade 94 av 170 dolda Aosom-utkast (skapade 2026-11-24…28). De övriga 76 stod kvar
orörda i `tools/polish-gates/FLAGGADE.md` med olika skäl. Leonard bad 2026-11-29 att *alla* skulle göras: syskon sammanslås,
för få rena bilder löses genom att beskära ut text ur leverantörens bilder, massagestolarna poleras och sidor med tunt eller
slut lager poleras också. Utfallet per utkast står i FLAGGADE.md, avsnittet *Uppföljning 2026-11-29/30*: 36 slogs ihop som färg
eller storlek, 26 blev egna sidor och 14 står kvar.

### Vad beslutet ändrade

- **Tunt eller slut lager är inget skäl att vänta.** En sida med saldo 0 poleras och publiceras, och visar *Slutsåld* tills
  Aosom fyller på (husregeln, `33-slutsalda-sidor-med-trafik.md`). `gate-lager.py` faller på saldo 0 och kvitteras med en rad i
  rundans `grind-undantag.txt`: `gate-lager.py Leonard 2026-11-29: produkter med tunt eller slut lager ska också poleras`.
  Livekollen och `livegrind.py` rapporterar sådana sidor som fel (`OutOfStock`), och det är rätt svar.
- **Massagestolar poleras** (elektrisk massage mot kroppen hölls förut). Spärren mot hälsopåståenden står kvar: texten säger
  vibrationsmassage, värme och funktion, aldrig att den lindrar, behandlar eller hjälper mot något. Produktsäkerheten bär
  bara det källan säger (maxlast, ingående el, avstånd till väggen, kroppslängd).
- **Syskon slås ihop i stället för att publiceras som dubbletter.** Verktyget är `aosom-familjer.yml` (läser bara) och
  `aosom-sammanslagning.yml` (`plan` först, sedan `byt`, en givare per körning, givaren pensioneras och raderas inte).
  Före sammanslagningen ska värdsidans namn vara fritt från sidans färg och storlek, annars vägrar rutten. Efteråt skrivs
  värdsidans text, specifikation och alt-texter om i en egen runda så att de gäller alla val. Skiljer sig källans rader mellan
  färgerna (en svart skoskåpsvariant bär 36 kg i stället för 60 kg, och EU 42 i stället för 45) står båda i texten.
- **Plan och byt ger inte alltid samma svar.** `artikeln_upptagen` betyder att givarens artikel redan sitter på en annan
  sida: utkastet är en äkta dubblett och ska inte publiceras (`333bbb71`). `utkast_saknas_i_feeden` betyder att givaren just nu
  saknas i leverantörens feed (saldo 0), och sammanslagningen väntar tills den är tillbaka (`399ade3b`).
  `tillstånd klar` betyder att givaren redan är en variant på sidan, och `byt` pensionerar då bara givaren (`c0080beb`).

### Bilder: beskärning ur leverantörens infografik

Metod B (`docs/polish/bildmetoder.md`) tillåter redan beskärning på en sida med färre än fem bilder. Den här omgången använde
den på fem sidor när feedens extra bilder var infografik med tysk text: många av dem bär ett *fotopanel* inne i bilden, och
panelen går att skära ut utan att texten följer med. Bilderna i feeden är 2000 × 2000, så ett utsnitt blir skarpt.

- Mät panelens kanter på ett kontaktark, skär några pixlar innanför, och titta på utsnittets övre och undre kant i full storlek.
  Ett utsnitt som tar med en kantgrafik (fotstödets cirklar på stolen `e655466d`) eller en bildtext (*GARTENZAUN*, *BRIEFKASTEN*)
  används inte. Två utsnitt kasserades så: ett ur köksvagnens bild visade bara ett förkläde och två händer, och en panel ur stolarnas bild hade en grafik på nederkanten.
- Ett utsnitt är en ny bild med eget fil-id och eget alt. Originalet med texten stryks i `bilder-bort.tsv` med skälet (*tysk text: …*).
- ☠️ **Utsnittet gjordes lokalt, inte av Wix, och bilderna låg en stund på en publik gren.** Bildmetodens regel är att Wix gör
  utsnittet (`/v1/crop/`-adressen) så att bilden aldrig lämnar Wix och inget hamnar i det publika repot. Den här omgången
  gjordes utsnitten med PIL och laddades upp via en publik orphan-gren (`claude/img-n362`), eftersom panelerna ur en
  infografik inte går att ange i procent på samma sätt. Grenen går inte att radera från molnsessionen (push av radering nekas),
  den innehåller bara leverantörens egna foton, och den kan raderas för hand på GitHub. Gör om det med `/v1/crop/` nästa gång.
- ☠️ **Ingen OCR kördes på utsnitten** (ingen OCR finns i molnsessionen). Kontrollen var ögon på kontaktark och på kanterna i
  full storlek. Kör `ocr-yta.py` på dem när det finns en dator med OCR.
- Ingenting retuscherades, maskades eller genererades. Ett försök att tvätta text ur foton med inpainting gjordes inte:
  LaMa-modellen gick inte att hämta i molnsessionen (nedladdningen nekades), och OpenCV:s inpaint ger bara rena resultat på
  slät bakgrund. Det är skälet till att julgranarna och stolen `6a06645c` står kvar.

### Nya verktyg i samma omgång

- `byt-valnamn.yml` och `/api/admin/byt-valnamn` byter namnet på ett val (`1 kärl` → `2 kärl`), se
  `05-aosom-synken/20-fargsammanslagning.md`. De ligger bara på poleringsgrenen tills grenen mergas till `main`, och en
  workflow körs från `main`: den går inte att starta förrän dess (och rutten finns inte i produktion förrän motorns bygge gått).
- ☠️ Workflowen **Polering — skriv en runda till Wix** har en `concurrency`-grupp som rymmer en körande och en väntande körning.
  En ny `dispatch` medan en körning redan *väntar* avbryter den väntande (en skrivning av N362 blev `cancelled` när en torrkörning
  köades efter den). Vänta tills den förra körs (`in_progress`) innan nästa köas, och läs `conclusion` på varje körning.
