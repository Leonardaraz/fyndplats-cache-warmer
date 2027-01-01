## Google Shopping: huvudfeed i butiksrepot, TILLÄGGSFEED här (2026-09-15)

Butiksrepot (`fyndplats-headless`, gren `headless-site`) har sedan 2026-07 en
huvudfeed till Merchant Center: `/feed/google.xml`, RSS på variantnivå med
`g:id` = Wix-variantens id, `g:item_group_id` = produktens, brand Fyndplats,
`identifier_exists` no, kategori via kollektionens slug, upp till tio bilder,
ISR en gång i timmen. **Den behöver ingen tvilling.** Briefens "ingen feed
finns" gällde det här repot.

⚠️ **Huvudfeeden skickar `g:mpn` = Wix-variantens SKU ("FP-…").** Det är vårt
eget, inte Aosoms nummer, så det läcker inget — men briefens beslut #3 är
"ingen mpn", och Google förväntar sig ingen mpn på en rad med
`identifier_exists: no`. Tas bort i butiksrepot (marknadsplan v3, vecka 1).

☠️ **Kategorin i huvudfeeden är varans FÖRSTA underkategori i Wix ordning (mätt
2026-12-23).** `taxonomyFor` i butikens `app/feed/google.xml/route.ts` tar den första,
inte den smalaste, och ordningen går inte att styra. En ny smal kategori ger därför bara
en del av sina varor en ny nod hos Google: av femton varor i Dieselvärmare som låg
bland hushållsapparaterna bytte sju. Räkna utfallet ur flödet före och efter, inte ur planen
(`tools/polish-assets/runda-s17-varens-kategorier/`).
Samma sak efter runda S21: 92 av de 129 flyttade varorna visar en ny kategori i flödet, och 37
visar en annan av sina rätta.

Räknat 2027-01-01, inte gjort: låter man flödet välja samma underkategori som brödsmulan
(`valjBrodsmula`) byter 1 012 av 15 457 varor nod hos Google. 168 får en djupare, 122 en grundare
och 722 hamnar i en annan gren. Många blir bättre (tält, färgsprutor, dieselvärmare) och en del
sämre (ett viktställ blir vikter, en snöskyffel blir en trädgårdsmaskin), för namnreglerna i
`lib/feed/djupare-kategori.ts` hör till den gamla underkategorin. Det kräver nya namnregler först.

☠️ **Huvudfeeden kom fram packad två gånger 25–31 december 2026.** Next 16.4.5 och senare
tar bort `Content-Encoding` ur en rutts svar men skickar den packade kroppen, och Vercels CDN
packade den en gång till. Alla butikens flöden drabbades, inte bara Googles. Google läste den
ändå (nya priser och nya varor inne den 31:a, inga kontofel), och Prisjakt läste nya
artikelnummer den 28:e. De andra läsarna är inte mätta. Räkna inte med det: läs det läsaren
får, inte "200" i loggen. En hämtning med `curl --compressed` ska ge XML, inte en gzip-fil.
Rättelsen och spärrarna står i butikens CLAUDE.md på `headless-site`, "Packa aldrig ett svar
själv" (PR 1011).

Det huvudfeeden inte kan bära är det som bara finns i mappningarna här:
prisgruppen (A/B), prisbandet och konkurrensläget. Därför
en **tilläggsfeed** (`lib/feed/google-shopping.ts`,
`/api/feed/google-shopping-tillagg?nyckel=<GOOGLE_FEED_SECRET>`): bara `id`
+ `custom_label_0/1/2`. Merchant Center slår ihop den med huvudfeeden på `id`,
och kampanjen väljer produkter på `custom_label_0` (A/B — tom = inte med).
`?lage=status` (räknarna) nås även med CRON_SECRET — workflow
**"Google Shopping — tillaggsfeedens status"**.

### Fyra egenskaper som inte ska tas bort

1. ☠️ **Id:t är VARIANTENS** (`variants[0].wixVariantId`), inte produktens.
   En rad på produkt-id matchar ingenting i huvudfeeden och etiketten sätts
   tyst aldrig. Utan variant-id utelämnas raden och räknas.
2. ☠️ **Inget artikelnummer, inget inköpspris, inget belopp** — etiketterna
   är ord. Inga belopp står i feeden. Testet låser det.
3. ☠️ **Band och läge räknas på BUTIKENS pris** (`listV3ProductPrices`),
   aldrig på mappningens `grossSek`. Tvetydigt pris → ingen etikett.
4. ☠️ **Under 200 rader svarar rutten 503**, så Google behåller förra
   tilläggsfeeden. Ett tomt svar hade strukit varje etikett — och därmed
   varje produkt ur kampanjen — tills nästa hämtning.

Nyckeln ligger bara på Vercel och matas in i Merchant Center för hand; fel
nyckel ger 404, inte 401. Nio tester.

⚠️ **Prisgrupp och konkurrensläge är avvecklade 2026-10-21** (Leonard: vi jämför inte med
dealproffsen). Ingen rad har `prisgrupp`, så `custom_label_0` är tomt för alla och en kampanj som
väljer på den får inga produkter. Vad kampanjen väljer på i stället är Leonards beslut.
Tilläggsfeeden svarar 503 under 200 rader, så Google behåller förra versionen.
