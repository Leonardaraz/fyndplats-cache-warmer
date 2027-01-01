## Wix delade vallistor: "Storlek" blev full (2026-12-11)

VEVOR-importen nekades två gånger 2026-12-11 (04:00 och 04:10 UTC) med `400 Choices limit
exceeded, more then 1000 choices per customization`. Wix sparar inte en produkts val på
produkten. Varje option hör till en **delad lista över hela butiken** (en "customization"),
och listan "Storlek" hade 999 av 1 000 val. En ny produkt med två storlekar som listan inte
hade fick inte plats.

☠️ Importen hade redan laddat upp produktens bilder när Wix sa nej, så varje nekat försök
lämnade bilder i Media Manager utan produkt. Varan prövades igen nästa varv och lämnade nya.

### Så fungerar listorna

- En option som skickas med bara namn (`{ name: "Storlek", optionRenderType: "TEXT_CHOICES" }`)
  hamnar i den befintliga listan med samma namn och render-typ. Wix lägger till de val som
  saknas. Dokumenterat i Customizations API:s Sample Flows: "if an option with option.name
  already exists, it will assign the existing option to the product".
- En produkt kan också peka på en bestämd lista med listans id (`ConnectedOption.id`).
- Taket är 1 000 val per lista (`WIX_MAX_CHOICES_PER_CUSTOMIZATION`). Det var 100 i juni 2026.
- ☠️ Två listor kan inte heta likadant. Wix svarar `409 ALREADY_EXISTS` ("Unique constraint
  violation" på name + customizationType + customizationRenderType). Provat mot live-butiken
  2026-12-11 med en provlista som raderades direkt. En full "Storlek" kan alltså inte avlastas
  av en andra "Storlek". "Färg" som text och "Färg" som färgrutor är två olika listor.
- Ett val som en produkt använder går inte att ta bort (Wix nekar). Oanvända val går att ta bort
  med `POST /stores/v3/customizations/{id}/remove-choices`.

### Vad som mättes 2026-12-11

Läsande, utom borttagningen nedan.

- 305 listor. "Storlek" (text): 999 val, 411 produkter (Aosom 171, VEVOR 186 varav 110 utkast,
  AliExpress 54). 913 val användes, 86 användes inte.
- **"Storlek" är lagring för varje produkts egna mått.** 773 av de 913 använda valen hör till en
  enda produkt, 98 till två, 31 till tre–fem och 11 till sex eller fler. 568 är flera mått
  ("350 × 200 cm"), 256 ett mått ("75 mm"), resten tal med text, volym, vikt och klädstorlekar.
  Varje ny produkt med storlekar tar alltså drygt två nya platser.
- 14 par skiljer sig bara i formen: "×" mot "x", "Ø 60 cm" mot "Ø60 cm", "20m" mot "20 m".
- Tillväxten ur veckorapporten: 203 (09-14), 296 (10-05), 427 (10-26), 850 (11-02, VEVOR-importen
  +423 på en vecka), 921 (11-16), 987 (11-23), 999 (12-07). "Färg" (text) 293 → 522.
- ☠️ **Larmet var blint.** Koden räknade med taket 100, så veckorapporten
  (`customization-headroom.yml`) visade alla stora listor som fulla varje vecka från september,
  och bara i en Actions-logg. När "Storlek" verkligen blev full märktes det inte.
- Städjobbet (`prune-customizations.yml`) har bara gått som torrkörning (`PRUNE_DRY_RUN` saknas i
  Vercel). 2026-12-10 hittade det 964 oanvända val i 135 listor, 86 av dem i "Storlek".
- De 86 oanvända valen i "Storlek" togs bort 2026-12-11 09:53 UTC med Leonards ja: alla 411
  produkter som använder listan lästes först, 913 använda val stod kvar och produktantalet var
  oförändrat. "Storlek" har 87 lediga platser efter det.

### Vad som byggdes

- **Förkontrollen** (`lib/wix/valtak.ts`): `importProduct` räknar, när valen är klara men innan
  bilderna laddas upp, hur många nya val produkten behöver i varje lista. Får den inte plats kastas
  `ValtakFulltError` och ingen bild laddas upp. Ett val som redan finns tar ingen plats. Listorna
  läses en gång per tio minuter, och en skapad produkt lägger sina nya val i minnet så att nästa
  produkt räknar rätt. Går listorna inte att läsa skapas produkten som förut, utan kontroll.
- **VEVOR-importen** räknar en sådan artikel i `valtak`, inte som fel, och flyttar markören. Annars
  hade fem i rad stoppat körningen med markören före dem, och importen fastnat på samma artiklar.
  Aosom-importen flyttar markören vid alla fel och behövde ingen ändring.
- **Taket och larmet**: `WIX_MAX_CHOICES_PER_CUSTOMIZATION` 100 → 1 000, larmnivå
  `WIX_VALTAK_LARM` 900. Veckorapporten mejlar ett larm till `OPS_ALERT_EMAIL` när en lista ligger
  på eller över 900, med bara listnamn och antal. Sedan 2026-12-11 bara när det finns något nytt
  (se "Måndagslarmet" nedan).
- `WIX_MAX_CHOICES_PER_OPTION` (per produkt) står kvar på 100 med flit, fast Wix nu tar 1 000: en
  överlastad AliExpress-axel hade annars fyllt en delad lista på en enda produkt.
- Render-typen (text eller färgrutor) räknas på ett ställe, `lib/wix/option-render.ts`, för både
  create-product och förkontrollen. Räknade de olika skulle kontrollen titta i fel lista.

### Steg 2: namn efter vad valet är

Två listor kan inte heta likadant, så en ny produkt får ett namn som säger vad valet är när varje
värde är samma sort (`lib/import/valnamn.ts`):

- mått i flera led ("120 × 60 cm", "Ø38 × 90 cm") → "Mått". 568 av de 913 använda valen i
  "Storlek" var sådana.
- ☠️ **Hela värdet ska vara mått** (skärpt 2026-12-12). Första natten fick en VEVOR-familj axeln
  "Mått" för sidoväggar till ett taktält: "3 sidoväggar för 3,05x3,05 m taktält". Värdet nämner ett
  mått men väljer antal väggar. Nu får bara tal, enheter, ledbokstäver (L, B, H, D) och skiljetecken
  stå i ett mått. Mätt mot "Storlek" i Wix: 498 av 913 värden är rena mått (förut räknades 533).
  De 35 som föll bort nämner bara ett mått: sängstorlekar ("King, 2095 × 1930 mm"), "Passar till
  4x6 m pooler", färger ("350x250x73 mm (Orange)"), former ("Oval 12x24 fot"), antal ("1 st",
  "1 fack – 59 × 30 × 40 cm") och paneler. De heter "Storlek" som förut.
- volymer ("500 ml") → "Volym", vikter ("5 kg") → "Vikt", diametrar ("Ø 60 cm") → "Diameter".
- ☠️ Ett ensamt mått ("75 mm"), klädstorlekar och blandade sorter heter "Storlek" som förut. Ett
  ensamt mått kan vara en längd, en bredd eller en diameter, och ett fel namn är värre än ett vagt.
- Ett namn som en annan axel på produkten redan har tas inte, och ett manuellt namn från
  importverktyget rörs aldrig.

Regeln körs på två ställen: i översättningen av axelnamn (`buildTranslatorFromBase`, för
AliExpress) och när en VEVOR-familj byggs (`vevorFamiljeProdukt`). VEVOR:s axelnamn skickas som
manuella namn och går förbi översättningen, därför behövs båda.

- ☠️ En VEVOR-familj får bara ett namn som familjeregeln godkänner (`lib/vevor/axelklass.ts`), alltså
  "Mått" och "Diameter". Sammanslagningen och familjeplanen (`lib/vevor/familjeregel-plan.ts`) läser
  sidans axlar med Wix-namnet, och där är "Vikt" och "Volym" oklara. En sida med en sådan axel hade
  inte gått att slå ihop med ett syskon (`familjeregeln_oklar`), och familjeplanen hade listat den
  som gränsfall. Vikter och volymer heter därför "Storlek" på VEVOR-sidor. De återkommer på många
  varor och fyller knappt listan. Hittat i granskningen 2026-12-11, innan någon sådan sida skapats.

- Listorna fanns redan 2026-12-11: "Mått" 11 val, "Diameter" 4, "Volym" 30 och "Vikt" 4, av
  1 000 var.
- ☠️ Befintliga sidor rörs inte. Namnet sätts bara när en ny produkt skapas, och synken matchar
  varianter på sparade kopplingar, inte på namn.
- VEVOR-sammanslagningen får skapa axlarna "Mått" och "Diameter" (`NYA_AXLAR`). En sida som redan
  har "Mått" behåller namnet, och givarens värde anges då under "Mått".
- Aosom berörs inte: en Aosom-artikel importeras utan val, och storleksvalen läggs till av
  Aosom-sammanslagningen, som fortfarande heter "Storlek".
- Butiken klarar namnen utan ändring. Valen ritas som text (`lib/variant-lage.ts` känner igen
  mått, volym, vikt och diameter). Google-flödet lägger ett okänt axelvärde i `g:size` när
  storlek saknas. Den strukturerade datan behandlar "Mått" som "Längd": namnet står i variantens
  namn och inte i `variesBy`.

### Steg 3: larm samma dag och städjobbet utanför synkfönstren

- **Larm samma dag.** VEVOR-importen mejlar `OPS_ALERT_EMAIL` när en körning hoppat över artiklar
  för att en lista saknar plats, högst en gång per dygn (`valtakLarmAt` i importens tillstånd).
  Mejlet har listans namn och antal, aldrig ett artikelnummer. Förut syntes det bara i timraden och
  i måndagens veckorapport.
- **Städjobbet stannar före varje skrivning** om Aosoms eller VEVOR:s synkfönster är öppet
  (`lib/wix/synkfonster.ts`, `iVevorSynkfonster`), och resten tas nästa natt. Det gick 03:00 UTC,
  tolv minuter före Aosoms fönster 03:12–03:29. Katalogsvepet tar runt fyra minuter, och GitHub
  startar ofta schemat sent, så skrivningarna kunde hamna i fönstret. Nu står det på 04:58 UTC.
- ☠️ **Klockslaget i schemat skyddar inte, vakten gör det.** GitHub startar schemat timmar sent:
  de tio senaste städkörningarna (schemat 03:00 UTC) startade mellan 01:44 och 20:33 UTC, och
  måndagsrapporten (schemat 06:00) mellan 12:42 och 18:58. Mätt 2026-12-11 i Actions-historiken.
- **Städningen är påslagen sedan 2026-12-11** (Leonards ja). `PRUNE_DRY_RUN=false` sattes i motorns
  Vercel-miljö (production) i samma veva som PR #972 mergades, så att första bygget med variabeln
  också hade fönstervakten. ☠️ Koden före PR #972 skrev utan vakt. Städningen går en gång om dygnet
  (schemat säger 04:58 UTC, men GitHub startar det ofta timmar sent). Den tar bara bort val och
  listor som ingen produkt använder, avbryter om produktläsningen inte blir komplett, och Wix nekar
  dessutom val och listor i bruk. Torrkörning igen: ta bort variabeln, eller sätt den till något
  annat än `false`, och bygg om.
- **VEVOR-sammanslagningen döper en ny axel efter sort**, som importen (`dopNyaAxlar`): "Storlek"
  med mått i flera led blir "Mått", med en varning i planen. Bara till namn i `NYA_AXLAR`: "6 L"
  heter "Storlek" och stoppas av familjeregeln som funktion. En sida som redan har "Mått" kräver
  givarens värde under "Mått" (`saknar_varde_utkast:Mått`), så en andra storleksaxel kan inte
  skapas av misstag.
- Kontrollerat 2026-12-11: båda sammanslagningarna nekas utan skada när en lista är full. Inga nya
  bilder laddas upp, ingenting skrivs, och en tillagd bildlista rullas tillbaka. Aosom-
  sammanslagningen godtar bara Aosom-sidor och nekar en sida med en axel utanför "Färg" och
  "Storlek" (`annan_axel`).

### Måndagslarmet: bara när det finns något nytt

Veckorapporten mejlade varje gång en lista låg på 900 eller mer. "Storlek" har 913 val som används,
och städningen tar bara bort oanvända val, så samma mejl hade kommit varje vecka på obestämd tid.
Ett larm som upprepas utan något nytt slutar man läsa (`03-tom-cron-tugga-tyst.md`). Sedan
2026-12-11 (Leonards ja) mejlar den bara när en lista (`lib/wix/headroom-larm.ts`):

- når 900 (första gången, eller igen efter att ha legat under),
- har fått minst 10 val till sedan förra larmet (`HEADROOM_LARM_STEG`), eller
- är full. Då kommer mejlet varje gång, för då hoppas produkter över.

Annars står läget bara i rapportens logg. Fyra saker att inte ta bort:

- ☠️ Läget flyttas bara av ett mejl som gick iväg. Ett mejl som inte gick (fel, eller
  `OPS_ALERT_EMAIL` saknas) försöks igen nästa gång.
- ☠️ Går läget inte att läsa larmas varje lista på 900 eller mer, som första gången. Hellre ett
  mejl för mycket än ett larm som uteblir. En gissning skrivs aldrig över raden.
- En lista som sjunker under 900 glöms, så att den larmar när den når dit igen.
- Läget är raden `vallistor` i `FyndplatsSyncMarkor`, bredvid synkernas markörer, med listans namn,
  render-typ och antal vid förra larmet. En egen kollektion hade krävt ett steg i Wix för en rad.
  Raden rör ingen produkt och skrivs utan hänsyn till synkfönstren, som synkernas egna markörer.

Rutten svarar med `larmade`: vilka listor som larmades och varför (`forsta`, `vaxt`, `full`).

### Första skarpa städningen (2026-12-12)

GitHub hade inte kört schemat en enda gång sedan städningen slogs på. Den startades för hand
(Leonards ja) 12:58:16 UTC, efter VEVOR:s fönster, på bygget med PR #973.

- Planen: 33 tomma listor och 878 oanvända val i 134 listor. Utfallet: 33 listor raderade och 506
  val borttagna i 24 listor. Efteråt 272 listor och 2 772 val, förut 305 och 3 278. Färg (text)
  gick från 523 till 372 val, Modell från 161 till 72.
- ☠️ **Wix tömmer inte en lista.** `remove-choices` som skulle lämna noll val svarar 400 "A
  customization with choices must keep at least 1 choice". Det gällde 110 listor med 372 val, där
  ingen produkt använder något val. Rättat i PR #974: planeraren lägger en sådan lista i
  `unusedToDelete`, och den raderas hel. Enligt Wix dokumentation för Delete Customization går en
  `PRODUCT_OPTION`-lista inte att radera medan den är tilldelad en produkt, så Wix nekar om en
  produkt hunnit börja använda listan efter läsningen.
- **Andra körningen raderade alla 110** (17:01:12–17:05:50 UTC, på bygget med PR #974): planen 110
  oanvända listor med 372 val, 0 tomma listor och 0 oanvända val, utfallet 110 raderade och 0 fel.
  Wix raderar alltså en otilldelad lista som fortfarande har val, mätt. Efteråt 162 listor och 2 435
  val. Butiken har inga `MODIFIER`-listor alls.
- ☠️ **Rör aldrig en `MODIFIER`-lista.** Wix raderar en tillvalslista utan att fråga och plockar då
  bort den från alla produkter som använder den. Produktläsningen läser bara `options`, inte
  tillvalen, så städningen kan inte se om ett tillval används. Planeraren hoppar över allt som
  inte är `PRODUCT_OPTION`, och det provas.
- **Kvittot: 0 av 5 634, och sedan 0 av 5 694.** Efter båda körningarna lästes alla 19 414
  produkter: inget av valen de använder saknas i sin lista, och ingen lista de pekar på saknas.
- **Tiden: 247 och 272 av 300 sekunder.** Första körningen: produktläsningen cirka 200 sekunder
  (12:58:20–13:01:40) och skrivningarna 47. Andra: läsningen 229 sekunder (17:01:16–17:05:05) och
  raderingarna 43, med samma katalog. Läsningen varierar alltså med minst 15 procent mellan
  körningar och växer med katalogen. Vid ungefär 25 000 produkter räcker inte 300 sekunder, och
  Vercel avbryter rutten innan den har skrivit något. Det skadar inget i butiken, men städningen
  slutar fungera. Workflowen blir röd (rutten svarar inte 200).
- **Storlek städas inte.** Alla val i "Storlek" används: 920 klockan 13:03 och 925 klockan 17:07.
  Skyddet för "Storlek" är namnen efter sort i steg 2, inte städningen.
- **Vem skrev dagens nya val är inte känt.** "Storlek" växte med 7 och "Mått" med 28 mellan 08:03
  och 12:39 UTC, "Mått" med 8 till före 16:40 och "Storlek" med 5 till 17:07. Tio publicerade
  VEVOR-sidor från oktober bar Mått-val som inte fanns i någon lista på morgonen. Motorn skrev dem
  inte: ingen sammanslagning kördes, och poleringens skrivsteg skickar produktens egna `options`
  oförändrade (`lib/polish/skrivplan.ts`, SKU-steget). Skrivningar direkt i Wix syns inte i
  motorns logg.

### Rena mått flyttas till Mått (Leonard 2026-12-28)

Måndagslarmet 2026-12-28: Storlek 950 av 1 000, 25 fler än veckan före. De 25 sitter på tretton
sidor som ändrades den 27 och 28 december, när syskon slogs ihop: tolv Aosom-sidor och en
VEVOR-sida. 17 av dem är rena mått ("60 × 39 × 120 cm") som Aosom-hopslagningen lade i Storlek, för
den kände bara det namnet. Leonard sa ja till att hopslagningen byter namn och att sidorna flyttas
("Ja gör allt noggrant").

**Hopslagningen** (`lib/aosom/sammanslagning.ts`). En ny storleksaxel heter Mått när varje värde är
ett mått med flera led, samma regel som importens (`valnamnEfterSort`). En axel sidan redan har
behåller sitt namn. Koden har alltså två namn för samma sorts axel (`arStorleksaxel`), och en sida
har aldrig båda (`annan_axel`). VEVOR-hopslagningen gjorde redan så.

**Flyttverktyget** (`lib/wix/storlek-till-matt-kor.ts`, workflowen "Vallistan Storlek — flytta sidors
rena mått till listan Mått"). Ett läge för plan, ett för att skriva och ett för att flytta tillbaka,
högst 25 sidor per körning. Sju egenskaper som inte ska tas bort:

1. ☠️ Bara valets namn får ändras. Hela produkten och lagret läses före och efter och jämförs fält
   för fält, och minsta avvikelse stoppar körningen. Koden är `valordning-kor.ts` egen kontroll.
2. ☠️ Varianterna skickas med sina id och valen med namn (`byggVariantbildKropp`). En variant utan id
   blir en ny i Wix, och då tappar ordrarna, varukorgarna och Googles flöde den.
3. ☠️ Valen får nya id, för de hör till listan. Kopplingen (`variants[].choices`) och
   färgbildstabellen (`choiceId`) byter i samma steg, och båda läses tillbaka.
4. Av kopplingen skrivs bara fältet `variants`, på en rad som läses om precis före.
5. Föll något efter Wix-skrivningen gör en omkörning bara resten (`halvgjord` i planen).
6. AliExpress-sidor vägras, och ingenting skrivs i ett synkfönster.
7. Ett val som listan Mått stavar annorlunda (stora och små bokstäver) stoppar sidan: Wix sparar
   listans stavning, och då hade sidans text ändrats.

**Butiken** läser namnet ur Wix och visar det ovanför valen. Google-flödet (`googleAttr`) och den
strukturerade datan (`lib/variant-jsonld.ts` på `headless-site`) räknar Mått som storlek.

**Platserna**, räknat 2026-12-28 på de 437 sidorna med listan Storlek: 102 VEVOR-sidor (26 dolda) och
63 Aosom-sidor bär bara rena mått. De dolda ger Storlek 945 → 858 använda val och Mått 162 → 257. Alla
165 ger 491 och 609.

**Körningen natten till 29 december: de dolda.** 25 av 26 utkast flyttade (ett som prov kvällen
före), utan hinder eller avvikelser. Det 26:e, `6b1d2f38`, står i `FLAGGADE-VEVOR.md` och väntar på
Leonards beslut, så det rördes inte. Efter städningen: Storlek 950 → 860 val och Mått 162 → 255.
Alla val i båda listorna används, och alla 501 sidor med någon av dem har sina val kvar. 23 sidor
tog 65 sekunder.

- ☠️ **Wix läsning släpade 30–50 sekunder efter skrivningen.** Motorn läste tillbaka den nya
  versionen direkt, medan en annan inloggning fick den gamla (revision 10 i stället för 11) på tre
  läsningar i rad. Jämför `revision` och vänta en minut innan en sida döms som oflyttad.
- **`physicalProperties` går från att saknas till att vara tomt (`{}`)** på sidor som aldrig har
  skrivits med det här receptet. Inget innehåll ändras, och kontrollen räknar dem som lika.
- ☠️ **Städjobbet går inte när schemat säger.** Det står 04:58 UTC, men GitHub startade det
  11:25–13:52 den 25–28 december. Den 28 hann VEVOR:s fönster öppna och jobbet tog inte bort
  någonting. Starta `prune-customizations.yml` för hand efter en flytt, minst fem minuter efter den
  sista skrivningen och utanför synkfönstren. Det tog under tre minuter.

**Körningen 31 december: de synliga.** Alla 139 är flyttade, klart 05:08 UTC: först en ensam sida som
lästes i butiken, sedan resten i sex omgångar. Efteråt lästes alla 139 på www, och 139 av 139 visar
Mått utan en enda annan skillnad mot före. Städningen tog bort 367 val: **Storlek 862 → 495.** Mått är
inte mätt efteråt; planen räknade med ungefär 610.

- **Butiken först, sedan sidorna.** Deployen som räknar Mått som storlek i den strukturerade datan
  (PR 1008) gick ut 04:31 UTC, och första sidan flyttades 04:36. Google har alltså aldrig sett en
  sida utan storlek.
- **Före och efter jämfördes på två sätt:** motorn läser hela produkten och lagret fält för fält,
  och varje sida lästes i den riktiga butiken.
- **Google-flödet:** valets namn är bytt på 439 rader, och `size` står på lika många rader som förut
  (2 486).
- ☠️ **"kopplingen läste inte tillbaka — kör om" är oftast bara en långsam läsning.** Tre omgångar
  stannade så. Planläget visade `redan_flyttad`, och en omkörning 45 sekunder senare gick igenom.

☠️ **En flytt flyttar lasten, den minskar den inte.** Storlek och Mått växte tillsammans från 924 val
den 11 december till 1 112 den 28 december, och båda rymmer 2 000. Går det lika fort räcker det till
mitten av mars. Nästa steg är då fler namn: Längd, Bredd, Höjd och Diameter för ensamma mått, när det
går att säga vad måttet mäter.

### Plan: Storlek till Mått på befintliga sidor (2026-12-12)

`lib/wix/storlek-till-matt.ts` räknar ut vad importens regel (steg 2) skulle göra med sidorna
som redan finns. Den skriver ingenting. Att flytta en sida är ett eget steg som kräver Leonards ja
(`valnamn.ts` egenskap 2: befintliga sidor rörs inte annars). Läst 18:00–18:07 UTC: alla 19 414
produkter, de 421 sidorna med listan Storlek och deras rader i FyndplatsMappings. Planen fick
leverantör, utkastläge och antal per rad, aldrig artikelnummer.

- **169 sidor kan flyttas.** Varje värde är ett mått med flera led, och kopplingen bär sidans
  värde under "Storlek" på varje variant. 118 synliga och 51 dolda utkast. VEVOR 99, Aosom 54,
  AliExpress 16. 140 har bara axeln Storlek, 29 har fler axlar. 149 har bilder kopplade till valen.
- **Står kvar:** 221 sidor har minst ett värde som inte är ett rent mått och heter Storlek som
  förut. 28 är volym, vikt eller diameter (27 av dem Aosom). 3 AliExpress-sidor har en koppling
  där inte varje variant bär sidans värde. Ingen sida har redan en Mått-axel, och alla 421 har en
  koppling.
- **Platserna.** Alla 169: Storlek 925 → 448 och Mått 63 → 537. Utan Aosom (115 sidor): 552 och
  436. Bara de 51 dolda utkasten: 733 och 262. Inget namn delas mellan en sida som flyttas och en
  som står kvar, och 3 av namnen finns redan i Mått. Mått hade 63 val när läsningen började och 64
  när den slutade.
- ☠️ **En flytt flyttar lasten, den minskar den inte.** Storlek och Mått bär tillsammans lika
  många val före och efter, cirka 990 av 2 000. Mått gick från 14 till 64 val på en dag och Storlek
  från 913 till 925. Hur länge en flytt räcker beror på var tillväxten kommer ifrån.
- **336 av Storleks 925 val finns bara på dolda sidor:** 110 utkast som väntar på granskning.
- **Dagens nya val sitter på VEVOR-sidor från oktober.** 52 av Mått-listans namn har tillkommit
  sedan morgonen, och 19 av de 20 sidorna med Mått skapades 30–31 oktober. Deras kopplingar har
  nyckeln Mått. De 12 nya namnen i Storlek är enkla mått ("240 mm") på 8 publicerade VEVOR-sidor.
  Vad som skrev dem är fortfarande okänt.

Innan något skrivs:

1. Varianterna ska behålla sina id. Enligt Wix dokumentation behålls en variant som skickas med
   sitt id, och en variant utan id skapas som ny. Mät det på en dold testprodukt först.
2. Kopplingen byter nyckel i samma steg (`variants[].choices`: Storlek → Mått). Ordern hittar
   varianten på SKU och sedan på valens namn (`lib/orders/place-order.ts`).
3. Valens bilder (`linkedMedia`) följer med oförändrade.
4. Aosom-sammanslagningen känner bara Färg och Storlek (`AXLAR`). Aosom-sidorna står kvar tills
   den kan Mått.
5. Butikens strukturerade data räknar bara "Storlek" som storlek (`lib/variant-jsonld.ts` på
   `headless-site`, `EGENSKAPER`). Det gäller redan de 20 sidorna med Mått, varav 13 synliga.

### Vad som återstår

- **Butiken kan lära sig fler namn.** Mått räknas som storlek i Google-flödet och den strukturerade
  datan. "Diameter", "Volym" och "Vikt" gör det inte. Inte nödvändigt: för en produkt med en axel
  blir flödet detsamma.
- **Samma form på måtten.** Ett nytt mått som bara skiljer sig i formen från ett befintligt val
  borde återanvända det valet. Liten vinst: 14 par av 913 val. Inte byggt.
- **Sammanslagningarna går inte genom förkontrollen**, men de nekas utan skada när listan är full
  (steg 3).
- **Två körningar samtidigt.** Minnet av listorna finns per funktion. Tar en VEVOR- och en
  Aosom-körning den sista platsen i samma lista samtidigt, nekar Wix den ena efter bilderna, som
  förut. Ovanligt, och inte ändrat.
- **Poleringen skriver valnamn bara genom sammanslagningarna.** Skrivsteget rör inte valen.
  VEVOR-sammanslagningen döper en ny axel efter sort, och sedan 2026-12-12 säger poleringens
  dokument det (`docs/polish/vevor.md`, `docs/claude/11-vevor-steg-8-syskon-betyg-recensioner.md`,
  workflowens hjälptext): givarens värde skrivs med sidans axelnamn, `Mått=…` på en sida med Mått.
  `docs/polish/syskon.md` säger när Aosom-verktyget döper valet till Storlek och när till Mått, att
  ett befintligt val ska stavas exakt, och att en sida flaggas när Wix nekar.
- **Läsningen behöver delas före ungefär 25 000 produkter** (se tiden ovan). Till exempel en sida
  i taget över flera anrop med markören sparad mellan dem. Inte byggt.
