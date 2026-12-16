## Adminsidans översikt: snabb, och utan lönsamhetstabellen (2026-12-15)

Leonard 2026-12-15: /admin var "inte speciellt snygg eller strukturerad" och "väldigt långsam",
och "hela lönsamhet per produkt sektionen är helt onödig den kan gå bort helt".

### Vad som gjorde den långsam

- Sidan läste alla rader i `FyndplatsMappings` vid varje visning (`listMappings()`): 20 509 rader
  i 42 anrop om 500, 28,6 MB och 19,3 sekunder, mätt 2026-12-15.
- Raderna behövdes till två saker: lönsamhetstabellen (en rad per produkt, tusentals rader HTML)
  och antalet utkast i granskningskön.
- Tabellen är borttagen. Antalet räknas av Wix: `countPendingReview()` i `lib/store/` gör ett
  `POST /items/count` med filtret `draftStatus: "pending_review"`. Det tog 0,26–0,29 sekunder.
- ✅ Kvittot 2026-12-15: räkningen gav 8 046 både före och efter en full genomläsning, och
  genomläsningen av alla 20 509 rader hittade exakt 8 046 med `pending_review`. Den gamla
  sidan räknade `(draftStatus ?? "published") === "pending_review"`, alltså samma sak.
- Sidan läser nu tre saker samtidigt: orderuppgifterna (en sida, ~470 rader, 0,4 sekunder), de
  15 senaste händelserna och köns antal. Går en av dem inte att läsa visas resten ändå, med ett
  besked där den saknas.

☠️ Läs inte alla mappningar för att räkna dem. `rakna()` i `lib/db/wix-data-klient.ts` räknar
med ett filter i ett anrop.

### Granskningskön: Wix räknar och sorterar (2026-12-15)

Leonard 2026-12-15, efter översikten: "Ja fortsätt fixa". `/admin/queue` läste också alla
mappningar för att visa 300 kort och sju antal, samma 15–19 sekunder.

- Antalen är räkningar i Wix: hela kön, EU-lager, AI-polering, overifierade priser och en per
  leverantör, plus antalet med de filter som är på. Ett anrop var, 0,26–0,56 sekunder.
- Korten läses med filtret och ordningen i Wix och läsningen slutar vid 300
  (`listPendingReview` i `lib/store/`). 300 hela rader tog 0,5 sekunder och 356 kB.
- "EU först" är två läsningar: EU-raderna nyast först och sedan resten. En sortering på
  `hasEuWarehouse` i Wix hade lagt raderna utan fältet för sig, och sidan lägger dem bland
  `false`.
- Allt läses samtidigt och ingenting växer med katalogen. "Visa alla" läser fortfarande alla
  utkast som matchar filtret, med flit: den länken säger "tung sida".
- AI-sammanfattningen (bilder och kategorier) gäller nu korten som visas, och säger det när
  kön är längre. Förut gällde den hela kön, och det krävde alla rader.
- `GET /api/admin/queue` (för skript, se `HUR-DU-IMPORTERAR.md`) läser också bara utkasten,
  alla och nyast först, i stället för alla mappningar.

Urvalet står i två former i `lib/store/granskningsko.ts`: koden för minneslagringen och
Wix-filtren. ☠️ De ska svara exakt lika. `granskningsko.test.ts` kör Wix-filtren genom en
liten tolk med Wix uppmätta regler och jämför med koden för alla 32 filterkombinationer.
Ändras det ena utan det andra fäller provet.

Wix regler som filtren bygger på, uppmätta 2026-12-15 mot 20 509 rader:

- `$ne: true` matchar också en rad utan fältet (118 = 10 `false` + 108 utan fältet).
- `$not` negerar: 11 657 med VEVOR-prefix + 8 852 utan = 20 509.
- En rad utan `createdAt` sorteras sist nyast först, som `""` i koden.
- En rad utan `supplier` klassas på id-prefixet, som i `mappingSupplier()`. Alla 905 sådana
  rader är AliExpress-rader och räknades rätt.

✅ Kvittot 2026-12-15: de exakta förfrågningarna som koden skickar, med markören, gav samma
antal som den gamla sidans beräkning över alla rader (8 030 utkast; 7 319 VEVOR, 703 Aosom och
8 AliExpress) och samma 300 kort i samma ordning, med och utan filter och i båda
sorteringarna. "Senast granskade" gav samma tio.

### Fyra sidor till: bara det som används (2026-12-16)

Prissättningen, källuppslaget, marginalerna och mappningarna läste hela
FyndplatsMappings. Mätt mot Wix 2026-12-16, bara läsning: 20 532 rader i 42 anrop,
27,4 MB och 19,0 sekunder. Mätningarna står i `lib/store/mappningsfalt.ts`.

- `/admin/pricing` läste allt för fem exempel. Nu läses de 100 första raderna i samma
  ordning, med bara titel, varianter och kategoriförslag, i ett anrop
  (`listMappingFalt` med `forsta`). Alla 100 hade en inköpskostnad, så exemplen är
  desamma.
- SKU-sökningen på `/admin/source-lookup` läste allt för en SKU. Nu söker Wix i
  varianterna (`mappningarMedSku`). `$startsWith` på `variants.sku` struntar i stora och
  små bokstäver, `$eq` gör det inte. Därför får Wix `$startsWith`, och koden gallrar bort
  SKU:er som bara börjar likadant. Wix hittade också en SKU på en senare variant än den
  första.
- `/admin/margins` måste se alla rader. Den läser nu bara titel och varianter, 1 000
  rader per anrop: 21 anrop och 11,0 sekunder i stället för 19,0. Det är antalet anrop
  som kostar, inte storleken. Samma 2 000 rader tog 2,6 sekunder hela med 500 per anrop
  och 0,8 sekunder med bara fälten och 1 000 per anrop.
- `/admin/mappings` är oförändrad. Den läser butikens alla 19 504 produkter, 100 åt
  gången (Stores tak), samtidigt som mappningarna. En sida om 100 tog 0,86 sekunder mätt
  från Wix egen miljö, alltså runt 196 anrop och nästan tre minuter. Sidans gräns är 120
  sekunder. Vercel visade inga fel för sidan på sju dagar, så antingen går det fortare
  därifrån eller så har ingen öppnat den. En lättare läsning av mappningarna hade inte
  märkts. Sidan är byggd för AliExpress-mappning, och AliExpress-synken är avstängd.

### Vad som finns kvar att göra

- `/admin/mappings` blir inte snabb utan att byggas om (se ovan). Knappen som lagar
  syntetiska variant-id (`repairSyntheticMappingsAction`) läser också alla mappningar.
- Kösidan har formulär inuti formuläret för "Publicera valda" ("Ta bort bild" och
  "Godkänn" för kategoriförslag). Provat i en riktig webbläsare 2026-12-16: före
  laddningen hamnar knapparna utanför det stora formuläret och gör ingenting, efter
  laddningen skickas bara de ikryssade, också kryss som sattes före. Ofarligt.
  Leonard använder inte granskningskön (2026-12-16), så det lämnas.
- `/admin/profitability` finns kvar. Den räknar lönsamhet för sålda varor ur ordrarna och var
  inte den tabell som togs bort.
- `listTasks()` läser alla orderuppgifter, också de skickade. Det är en sida i dag. Den växer
  med antalet orderrader och blir fler anrop vid 1 000.

### Ramen och menyn

- `app/admin/layout.tsx` ger alla sidor under /admin en mörk topprad med meny
  (`app/admin/admin-nav.tsx`). Stilmallen `app/admin/admin.css` gäller bara inuti `.adm`.
- Undersidorna har kvar sina egna inline-stilar och sina länkar tillbaka till admin.
- Reglerna för vilka ordrar som hamnar i vilken lista står i `lib/admin/oversikt.ts`, med prov.
  En flaggad orderrad (återbetalning, annullering under orderläggningen eller osäkert utfall)
  står bara under "Kräver granskning" och räknas bara där.

### Så provas sidan lokalt

- `next dev` med `STORE_BACKEND=memory` visar /admin och /admin/queue utan inloggning
  (`lib/sakerhetslage.ts`).
- ☠️ Minneslagringen delas inte mellan en rutt under `app/api/` och en sida, varken med Turbopack
  eller webpack (provat 2026-12-15). Prov-data som läggs in via en rutt syns inte på sidan. En
  tillfällig sida under `app/admin/` som lägger in datan delar däremot lagringen med /admin.
- Undersidorna `sync-alerts` och `medlemmar` läser Wix direkt, oavsett `STORE_BACKEND`. Lokalt
  utan riktiga nycklar svarar de 500. `profitability` visas, med varningar i loggen.
- Prov-datan ska vara påhittad och committas aldrig. Ta bort den tillfälliga sidan och
  `.next/dev` efteråt: typerna där pekar annars på den borttagna sidan och fäller `tsc`.
