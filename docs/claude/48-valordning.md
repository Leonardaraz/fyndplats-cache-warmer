## Valens ordning: storlekar och antal från minst till störst (2026-12-09)

Leonard 2026-12-09: "Kolla om de nya produkterna med storlekar är i rätt
ordning från minst till störst. Så inte största storlek eller antal är första
alternativet". Och efter svaret: "Ja fixa noggrant, inga buggar".

Butiken sorterar inte valen. Den visar dem i den ordning Wix har dem i
`options[].choicesSettings.choices`. En katalogsökning samma dag hittade 64
storleks- och antalsoptioner i en ordning som inte gick från minst till störst,
varav ett trettiotal på publicerade sidor. Där stod till exempel "4 kärl" före
"1 kärl", eller den största burens mått först.

Orsaken var två saker. Sammanslagningarna (`lib/vevor/sammanslagning.ts` och
`lib/aosom/sammanslagning.ts`) la ett nytt värde SIST: `[...valAv(o), valBody(nytt)]`.
Och importens sortering (`lib/import/variant-sort.ts`, 2026-06-15) läste inte
"fötter", sorterade inte "6-pack" eller "Set med 60 delar", och jämförde två mått
på första talet: "50 × 110 cm" hamnade före "60 × 90 cm".

### Regeln (`lib/wix/val-ordning.ts`)

En enda modul avgör ordningen, och alla vägar använder den: importen,
båda sammanslagningarna och omsorteringen av befintliga sidor.

- Ett mått räknas om till millimeter (mm, cm, m, tum, fot, fötter). Flera mått
  jämförs på ytan eller volymen, inte på första talet. Lika stora jämförs mått
  för mått. Står både tum och millimeter i samma val gäller millimetern.
- Ett antal: "100 st", "6-pack", "2 pack", "4 kärl", "Set med 60 delar",
  "56-delars set", "1 förpackning", "10 nivåer". Rackhöjd: "15U".
- ☠️ HELLRE ORÖRD ÄN FEL. En option sorteras bara när VARJE val går att läsa,
  och alla är samma sorts storlek med lika många mått. "61 cm" och "15 och 30
  cm", "Metall 40 tum", "12 V – 2000 W", "(Orange)" och ett val med både mått och
  antal lämnar optionen orörd. Färgoptioner (`SWATCH_CHOICES`, eller ett namn med
  färg, colour, kulör eller mönster) rörs aldrig.
- Kan regeln inte avgöra en axel vid importen tar den gamla sorteringen över
  (volym, vikt, el, klädskala). Det är bara där den nya inte har något svar.

Volym är regeln också när den ser udda ut: på en hundbur står "27x10x10 tum"
(≈69 × 25 × 25 cm) först, för den rymmer minst.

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
- ☠️ Aldrig i ett synkfönster: Aosoms :12–:29 var tredje timme och
  VEVOR-synkens minut 45–57. Prövas före varje skrivning.
- Svaret bär produktens namn och valens namn, aldrig SKU, kostnad eller
  artikelnummer: loggen är publik.

### Inte gjort

- Utkasten. De sorteras när de poleras eller slås ihop, och importen sorterar
  nya rätt.
- Optioner med blandade sorter (mått och antal i samma val, två storlekar i ett
  val). De lämnas orörda med flit.
