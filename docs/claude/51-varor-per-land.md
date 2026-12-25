# Varor per land: texter på ett annat språk blir färdiga varor (2026-12-24)

Ett annat lands butik läser sina varor i en egen samling (`FyndplatsDkVaror`), en rad
per vara. Raden byggs av `/api/cron/land-varor` (`lib/landvaror/`), varje timme minut 31.
Den tar texten på landets språk ur `FyndplatsDkTexter`, hämtar bilder, val, varianter och
mått ur den svenska produkten och översätter dem med ordlistan. Priset kommer från
`land-pris` (`14-prissattningen.md`).

Den svenska produkten läses men rörs aldrig.

De svenska varorna läses hundra åt gången (`lib/landvaror/hamta.ts`): en fråga efter
produkterna och en efter deras varianter. En i taget blev ett anrop per vara, och Wix
bromsar på antalet anrop, för den svenska butiken också. ☠️ Produktfrågan lämnar INTE med
varianterna, och variantfrågan ger dem i en egen ordning, så de sorteras efter valen.
Jämfört 2026-12-25 på 58 varor med 194 varianter: allt annat är likadant. En vara som
saknas i svaret läses för sig, och bara ett 404 från Wix stänger den.

## Så läggs en vara till

En rad i `FyndplatsDkTexter`: `_id` är `n_` och de åtta första tecknen i produktens id,
`kategori` är kategorins adress, `ordning` är platsen i listan och `markup` är texten.
Har varan el eller batterier sätts `el: true`, och då stoppar `land-pris` den tills
bolaget är registrerat för sådana varor i landet. Ansluts
den till vägguttaget får sidan också landets fråga om stickproppen
(`lib/landvaror/stickpropp.ts`), för en schukopropp får inte jord i ett danskt uttag
utan adapter.
Ska en elektriker koppla in varan, eller är det en taklampa, ställs inte frågan, för
då finns ingen stickpropp.

Varor som enligt lag ska visas med energimärke och produktblad (kyl, frys, vinkyl,
varmvattenberedare, luftvärme och liknande) får `energi: true`. De står stilla i
`land-pris` med skälet `saknar_energimarke`, också när el är tillåtet. Ta bort fältet
först när märket och bladet finns på varans sida.

Varor som kanske inte får säljas i landet får `vantar: true` tills beskedet har kommit.
De står stilla med skälet `vantar_pa_besked`. Det gäller till exempel möbler och
kabelvindor med inbyggda uttag: ett uttag som säljs i Danmark ska följa den danska
standarden (DS 60884-2-D1, § 43 i BEK 2516 av 14/12/2021), och det kan bara
tillverkaren svara på.

Texten har en rad per del. Första raden är `#` och id:t. Sedan:

| Rad | Vad det är |
| --- | --- |
| `N` | namnet, högst 54 tecken |
| `I` | ingressen, två meningar |
| `- Rubrik: text` | ett stycke |
| `? Fråga? Svar` | en fråga (annars tas två ur tabellen) |
| `m Namn: värde` | en rad i tabellen |
| `x namn` | tabellrader som inte ska med |
| `k` | en säkerhetsrad |
| `v` | skötsel (annars efter materialet) |
| `o Svart=Sort` | ett val som ordlistan inte ska översätta |
| `T`, `B`, `S` | egen titel, egen beskrivning, sökord |

## Varor som saknar text räknas varje dygn (2026-12-25)

En vara som publiceras i Sverige får ingen text på landets språk av sig själv, och då finns
den inte i landets butik. Ingenting felar. Den 25 december saknades över tusen varor fast
texterna troddes vara klara: urvalet hade gjorts när varorna var färre.

Därför räknar `land-varor` klockan 04:31 UTC varorna som syns i den svenska butiken men
saknar text (`lib/landvaror/utan-text.ts`), och skriver antalet i loggen när det inte är noll.
`?utanText=1` ger talet när som helst.

- Bara leverantörerna som säljs i landet räknas. AliExpress stannar i Sverige.
- ☠️ **Butikens egen synlighet gäller, inte registrets `draftStatus`.** Samma dag syntes
  drygt trehundra varor i butiken som registret kallade `pending_review`.
- Varor som lagts åt sidan med flit står i raden `undantag` i `FyndplatsDkTexter`: de åtta
  första tecknen i id:t, skilda med blanktecken. Det är leksaker (varningar och bruksanvisning
  måste finnas på danska), cyklar (ramen ska märkas och importören registreras), hjälpmedel,
  gas, kattgårdar, köks- och tvättställsblandare (kräver godkännande för dricksvatten),
  barngrindar, skyddsutrustning, öppna lasrar, vapentillbehör, fällor och destillering.
- ☠️ **Läs igenom namnen i ett sådant urval innan det gäller.** Ett sökord räcker inte: bland
  de undanlagda låg motionscyklar som "cykel", en degblandare som "blandare" och kattmöbler
  som "leksak".

## Betyget är tillverkarens eget

`karakter` på raden är tillverkarens snitt och antal (`lib/landvaror/karakter.ts`), på alla
köpares röster. ☠️ Räkna det aldrig ur våra egna recensioner: importen tar bort omdömen
under tre stjärnor, och det snittet är ett urval. Danska riktlinjer förbjuder att välja ut
omdömen efter om de är bra eller dåliga
(`forbrugerombudsmanden.dk`, retningslinjer om brugeranmeldelser, afsnit 7 och 9).

## Dagens fynd: priset räknas ur klockan (2026-12-25)

`/api/cron/land-fund` (`lib/landvaror/fund.ts`) väljer tio varor klockan 04:04 UTC och skriver
en rad per vara i `FyndplatsDkFund`: vilken dag, när det börjar och slutar, och hela dagens
prisstege per variant. Priset sjunker varje timme från sju till sex, som i Sverige, men inget
pris skrivs om under dagen. Butiken och kassan räknar ut det ur klockan med samma stege.

- ☠️ **Det överstrukna priset är startpriset**, och måste vara det lägsta de trettio dagarna
  före. Därför krävs ett prisminne (`hist`) som täcker hela perioden, och samma vara väljs
  aldrig två gånger inom 31 dagar.
- ☠️ **Tiden före öppningen räknas inte.** Första fyndet kommer trettioen dagar efter
  `aabnet` i `FyndplatsDkInstallningar`. Fram till dess läser jobbet bara den raden.
- ☠️ **När dagen är slut går dagens lägsta pris in i prisminnet** (`medFundpriser`, körs av
  `land-pris`). Utan det hade butiken veckan efter kunnat stryka över ett för högt pris.
- Golvet är `golv` på prisraden, eller femton procent under startpriset om det är högre.
- Butiken skriver `solgt` och `solgtTrin` på raden när någon har köpt.

## Produktfilmen: ingen svensk text i ett annat land (2026-12-25)

Den svenska varans film följer med raden bara när den saknar text (`lib/landvaror/film.ts`).
Alla 692 VEVOR-filmer gicks igenom 2026-12-25: 674 har svensk text i bild. Aosoms 2 054
filmer har ingen. Därför avgör leverantören, och en ny VEVOR-film visas inte i landet av
sig själv.

- **En film på landets språk tar över av sig själv** inom ett dygn. Den läggs i mappen
  `produktvideor-dk` i Media Manager med samma filnamn som den svenska filmen
  (`fyndplats-<svensk adress>.mp4`, `.v2` för en omgjord). Högsta versionen gäller.
- ☠️ **Koppla aldrig en dansk film till produkten i Wix.** Då syns den i den svenska butiken.
- VEVOR-filmer som någon tittat igenom och som saknar text står med sitt fil-id i raden
  `filmutantext` i `FyndplatsDkTexter`.
- Går mappen inte att läsa bygger jobbet ingenting den timmen. Annars hade de danska
  filmerna försvunnit från sidorna.

## Fem egenskaper som inte ska tas bort

1. ☠️ **En tabellrad med ett ord som saknas i ordlistan utelämnas.** Hellre en kortare
   tabell än svenska ord på en utländsk sida. Orden står i
   `lib/landvaror/ordlista-dk.ts`: `sv=da`, skilda med blanktecken, `_` i stället för
   mellanslag. Ord som ska gälla före nästa deploy läggs i en rad `ordlista…` i
   `FyndplatsDkTexter`; de går före filens.
2. **En rad byggs om när texten eller ordlistan har ändrats**, och annars när den är
   äldre än ett dygn, de äldsta först. Så följer en ny bild eller färg i Sverige med.
3. **Bilder som är kort med svensk text följer inte med.** De känns igen på alt-text och
   filnamn, och resten står i raderna `kortbort…`.
4. **En svensk vara som är borta stänger raden** (`aktiv: false`). Det räknas inte som fel.
5. **En vara som ska bort ur landets butik får `dold: true` på raden i Wix.** Det märket
   står kvar när raden byggs om. `aktiv` skrivs över varje gång.
