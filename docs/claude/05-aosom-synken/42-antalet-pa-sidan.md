## ☠️ Antalet på produktsidan var upp till ett dygn gammalt (2026-12-25)

Butikens produktsida skriver "Endast 3 kvar i lager" när högst fem är kvar.
Sidan ligger i butikens cache i ett dygn, och `/api/cron/uppdatera-andrade`
tömmer den när produktens `updatedDate` flyttas i Wix.

**En lagerskrivning flyttar `updatedDate` bara när varan tar slut eller kommer
tillbaka.** Butikens kommentar sa att den alltid gör det ("lagret verifierat
2026-09-30"). Uppmätt 2026-12-25:

| Synliga varor | Antal | `updatedDate` flyttad |
| :-- | --: | --: |
| Tog slut 00:00–09:30 UTC | 23 | 23 |
| Lagret ändrat 07:50–09:07 UTC | 271 | 6 |

En slutsåld vara byts alltså på sidan inom några minuter, men antalet var så
gammalt som sidan. När det började är inte känt. Säkerhetsnätet var sex timmar
fram till 2026-12-13, så dessförinnan rättade en gammal sida sig fortare.

### Synken säger till själv

Synken vet både det gamla och det nya saldot. `andringSyns`
(`lib/sync/synlig-andring.ts`) svarar på om kunden ser skillnad: slut, tillbaka i
lager, eller ett annat antal upp till fem. De varorna samlas under körningen, och
`fornyaLagersidor` (`lib/headless/lagersidor.ts`) skickar dem till butikens
`/api/admin/uppdatera-produkter` i ett anrop sist i körningen. Gäller Aosom och
VEVOR, för de delar motor.

- **Nästan alla lagerändringar syns inte** (300 blir 298) och bygger inte om
  någon sida. VEVOR:s lager ändras runt 6 500 gånger per dygn. Att tömma sidan
  varje gång hade kostat mer än hela synken.
- **`FA_KVAR` är butikens gräns.** Ändras den i `components/productview.tsx` på
  `headless-site` ska den ändras här.
- **De dolda sorteras bort på Wix `visible`**, inte på mappningens `draftStatus`.
- **En rad i taget.** Föll en färg av två är den andra färgens antal ändå
  skrivet. Nästa körning ser ingen skillnad på den, så den måste sägas till om nu.
- ☠️ **Ett besked som inte kom fram kommer inte igen.** Nästa körning ser ingen
  skillnad. Därför görs anropet om en gång, och felet står sist i loggraden:
  `BUTIKENS SIDOR FÖRNYADES INTE`.

Loggraden: `40 med nytt synligt antal, 12 sidor förnyade`. Det första talet räknar
även dolda utkast.
