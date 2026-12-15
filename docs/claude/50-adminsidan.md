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

### Vad som finns kvar att göra

- `/admin/queue` läser också alla mappningar, alltså samma 19 sekunder. Den visar raderna
  (8 046 utkast 2026-12-15), så där räcker inte en räkning. Den behöver sidindelning.
- Samma läsning finns i `/admin/mappings`, `/admin/margins`, `/admin/pricing` och i sökningen
  på `/admin/source-lookup`.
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

- `next dev` med `STORE_BACKEND=memory` visar /admin utan inloggning (`lib/sakerhetslage.ts`).
- ☠️ Minneslagringen delas inte mellan en rutt under `app/api/` och en sida, varken med Turbopack
  eller webpack (provat 2026-12-15). Prov-data som läggs in via en rutt syns inte på sidan. En
  tillfällig sida under `app/admin/` som lägger in datan delar däremot lagringen med /admin.
- Undersidorna `sync-alerts` och `medlemmar` läser Wix direkt, oavsett `STORE_BACKEND`. Lokalt
  utan riktiga nycklar svarar de 500. `profitability` visas, med varningar i loggen.
- Prov-datan ska vara påhittad och committas aldrig. Ta bort den tillfälliga sidan och
  `.next/dev` efteråt: typerna där pekar annars på den borttagna sidan och fäller `tsc`.
