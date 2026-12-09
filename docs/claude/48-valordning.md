## Valens ordning: storlekar och antal från minst till störst (2026-12-09)

Leonard 2026-12-09: "Kolla om de nya produkterna med storlekar är i rätt
ordning från minst till störst. Så inte största storlek eller antal är första
alternativet". Och efter svaret: "Ja fixa noggrant, inga buggar".

Butiken sorterar inte valen. Den visar dem i den ordning Wix har dem i
`options[].choicesSettings.choices`. Hela katalogen samma kväll: 19 270
produkter, 705 storleks- och antalsoptioner, och 25 optioner på 24 publicerade
sidor (och 7 utkast) där ett större val stod före ett mindre. Till exempel "4
kärl" före "1 kärl", "100 st, 50 st, 30 st" och "1200, 1000, 800 mm".

Orsaken var två saker. Sammanslagningarna (`lib/vevor/sammanslagning.ts` och
`lib/aosom/sammanslagning.ts`) la ett nytt värde SIST: `[...valAv(o), valBody(nytt)]`.
Och importens sortering (`lib/import/variant-sort.ts`, 2026-06-15) läste inte
"fötter" och sorterade inte "6-pack" eller "Set med 60 delar"; "10 fötter"
hamnade före "12 tum".

### Regeln (`lib/wix/val-ordning.ts`)

En enda modul avgör ordningen, och alla vägar använder den: importen,
båda sammanslagningarna och omsorteringen av befintliga sidor.

- Ett mått räknas om till millimeter (mm, cm, m, tum, fot, fötter). Står både
  tum och millimeter i samma val gäller millimetern.
- ☠️ Ett val är mindre än ett annat bara när VARJE led är lika eller mindre.
  Bara det rättas: ett val som är större i varje led står aldrig före ett som
  är mindre. Två val där det ena är längre och det andra bredare går inte att
  jämföra, och de behåller sin ordning. Ordningen som byggs ligger så nära den
  gamla som möjligt (ta alltid det tidigaste valet som inget kvarvarande är
  mindre än), så en option som redan står rätt får samma ordning tillbaka.
  Längder och antal har ett led, och där blir det en vanlig sortering.
- Ett antal: "100 st", "6-pack", "2 pack", "4 kärl", "Set med 60 delar",
  "56-delars set", "1 förpackning", "10 nivåer". Rackhöjd: "15U".
- ☠️ HELLRE ORÖRD ÄN FEL. En option sorteras bara när VARJE val går att läsa,
  och alla är samma sorts storlek med lika många mått. "61 cm" och "15 och 30
  cm", "Metall 40 tum", "12 V – 2000 W", "(Orange)" och ett val med både mått och
  antal lämnar optionen orörd. Färgoptioner (`SWATCH_CHOICES`, eller ett namn med
  färg, colour, kulör eller mönster) rörs aldrig.
- Kan regeln inte avgöra en axel vid importen tar den gamla sorteringen över
  (volym, vikt, el, klädskala). Det är bara där den nya inte har något svar.

☠️ FÖRSTA VERSIONEN JÄMFÖRDE YTA OCH VOLYM, och det var fel. Mätt mot hela
katalogen samma kväll (19 270 produkter, 705 storleks- och antalsoptioner)
flyttade den mått som skilde en procent i volym ("1212x610x838, 1400x726x864,
1372x737x878 mm"), bytte plats på två lika stora ytor ("40 × 150" före "60 ×
100 cm"), och la en rad mattor i en ordning som såg rörigare ut än förut. Ingen
sida hann skrivas med den. Med regeln ovan blir mattorna 355, 406, 609, 762,
914 × 1219, 914 × 1371, 1016, 1219, 1371 mm, och hundburen behåller "27x10x10
tum" som tvåa.

### Sammanslagningarna

Planens `varden`, en ny option och en option som får ett värde till sorteras med
regeln. Valobjekten följer med hela, med sina id och kopplade bilder: bara
ordningen ändras. Kontrollerna efter skrivningen jämför valen som en mängd och
behövde ingen ändring. Testerna i `sammanslagning.test.ts` (båda) fäller den
gamla koden.

### Befintliga sidor: `valordning.yml` (`lib/wix/valordning-kor.ts`)

`plan` är default och skriver ingenting. `skriv` sorterar om, högst 40 produkter
per körning, en i taget.

- Skrivningen är variantbildens recept (`byggVariantbildKropp`, kört på 566
  sidor 2026-10-03): varianterna med valen angivna med namn, inget
  `inventoryItem`, `visible` och varukostnaden med. ☠️ Ett recept med val-id kan
  nollställa variantens bild till huvudbilden när en vallista ändras
  (`variant-media.ts`). Med namn räknar Wix om bilden ur valens kopplade bilder,
  och den beror bara på optionernas ordning, som inte rörs.
- ☠️ En sida där variantbilden redan avviker skrivs inte (`hinder`): då hade
  skrivningen rättat bilden också. Kör `variantbild.yml` först.
- ☠️ Nekas varukostnaden (MERCHANT_DATA) skrivs ingenting.
- ☠️ Efter varje skrivning läses produkten och lagret om och jämförs med läget
  före: varje fält på produkten utom revisionen och tidsstämpeln, varje option
  och varje val (på id, med kopplade bilder), varje variant (id, SKU, pris,
  kostnad, synlighet, bild, valen som mängd) och lagrets poster med revision.
  Den enda tillåtna skillnaden är valens ordning, och den ska vara exakt den
  planerade. Minsta avvikelse stoppar körningen, och resten listas som ej nådda.
- Första skarpa skrivningen (kakelskäraren `ce4a4e15`, 2026-12-09 21:30 UTC)
  stoppades av kontrollen på `entityEventSequence`: en räknare som Wix räknar
  upp vid varje skrivning, som revisionen (44 → 45). Allt annat var lika, och
  ordningen var den planerade. Fältet står nu bredvid `revision` och
  `updatedDate` bland det som får ändras.
- ☠️ Aldrig i ett synkfönster: Aosoms :12–:29 var tredje timme och
  VEVOR-synkens minut 45–57. Prövas före varje skrivning.
- Svaret bär produktens namn och valens namn, aldrig SKU, kostnad eller
  artikelnummer: loggen är publik.

### Körningen 2026-12-09: 24 sidor

- Katalogen lästes med `products/search` (19 270 produkter), och listan räknades
  fram med samma modul lokalt: 25 optioner på 24 publicerade sidor.
- `plan` på alla 24: 24 skulle sorteras, inga hinder (ingen variantbild avvek).
- `skriv` på kakelskäraren `ce4a4e15` först (21:30 UTC): stoppad på
  `entityEventSequence`, se ovan. Allt annat lika. Rättat i #965.
- `skriv` på alla 24 (21:37 UTC): 23 sorterade och kontrollerade, en redan rätt
  (kakelskäraren). Ingen avvikelse.
- Läst om i Wix efteråt, oberoende av verktyget: alla 24 i den planerade
  ordningen, fortfarande publicerade, ingen variant dold, varje variant med sin
  bild. Bordsdukarnas färg (Vit, Svart) orörd.
- Live (`/api/cron/uppdatera-andrade` tömmer en ändrad sida inom fem minuter, inte
  hela cachen): kakelskäraren 600, 800, 1000, 1200 mm; bordsdukarna 2286, 3048,
  3352 mm och 2-pack, 6-pack, 10-pack, med "finns inte i" som förut;
  uppfartsmarkörerna 30, 50, 100 st; bordsskyddet i den nya ordningen.

☠️ FÖRVALET FÖLJER HUVUDBILDEN, INTE ORDNINGEN. Butiken förväljer valet vars bild
är produktens huvudbild (`lib/pdp-forval.ts` på `headless-site`), annars det
första i lager. På kakelskäraren blev förvalet 600 mm (det första), men på
uppfartsmarkörerna är "100 st" fortfarande förvalt, för huvudbilden är dess
foto. Ordningen är rätt; vilket val som är markerat när sidan öppnas är en
annan fråga.

☠️ UTKASTEN SORTERAS INTE AV POLERINGEN. Poleringen rör inte valens ordning,
bara sammanslagningarna och importen gör det. Ett utkast som publiceras utan att
slås ihop behåller sin ordning, så de sju utkasten med fel ordning sorteras med
verktyget också (utkast är prövade: `visible: false` följer med och kontrolleras).
Första utkastet, `ed5bc697` (21:58 UTC), stoppades av kontrollen på
`physicalProperties`: varianterna saknade fältet, receptet skickar
`physicalProperties ?? {}`, och Wix svarade med `{}`. Ett tomt och ett saknat
fält betyder samma sak (ingen vikt, inga mått), och inget annat ändrades.
Utkastet är sorterat och fortfarande dolt. Kontrollen räknar nu saknat och tomt
`physicalProperties` som lika, och bara det fältet (#967). Efter det: 6 utkast
sorterade och kontrollerade (22:08 UTC), alla fortfarande dolda, och en slutlig
`plan` på alla 31 sidor gav 31 redan rätt.

### Inte gjort

- Optioner med blandade sorter (mått och antal i samma val, två storlekar i ett
  val). De lämnas orörda med flit.
