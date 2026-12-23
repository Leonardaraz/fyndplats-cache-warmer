# De 883 texterna som pratar om källan (2026-12-23)

883 publicerade sidor har texter som jämför "specifikationen", "punkterna", "titeln" och
"säljbilden" med varandra i stället för att berätta om varan. `tools/seo-negativt/kallprat.js`
städade de vanliga formerna 2026-12-13. Det som är kvar går inte att städa maskinellt: varje
sida har mellan 5 och 20 sådana stycken, så de skrivs om.

⚠️ **Ingenting är skrivet i butiken än.** Det väntar på Leonards ja. När en omgång är
skriven står det här nedanför.

| Fil | Vad |
|---|---|
| `ordning.txt` | De 883 adresserna, mest visade i Google först (22/11–19/12). De 100 första står för 68 % av visningarna. |
| `omgangNN.cjs` | Färdig text per sida. Nyckeln `0`, `1`, … är det flaggade styckets nummer på sidan. `null` tar bort stycket. |
| `bygg.cjs` | `byggOm(html, plan)` byter styckena och prövar sidan. Ren funktion, samma kod körs i Wix körmiljö. |
| `prov.cjs` | `node tools/polish-assets/kallprat-883/prov.cjs` |

## Vad bygget gör

- Byter varje flaggat stycke. Saknas text till ett stycke, eller finns en rad för mycket, skrivs sidan inte.
- Tar bort avsnittet *Det som syns på bilderna*, frågor utan svar och rubriker utan text.
- Lägger till fliken *Användning och skötsel* där den saknas (`skotsel`).
- Fäller ett tal som inte stod på sidan. Ett tal som är rätt ändå godkänns med `tal: ['9']`.
- Fäller källprat som är kvar, flikar i fel ordning och färre än fyra egenskaper.

## Så skrivs texterna

- Reglerna i `docs/polish/runbook/05-skriv-texten.md` gäller.
- Säger källorna olika väljs talet som skyddar kunden: det större för yttermått, det
  mindre för innermått och last. Går de inte att förena utgår uppgiften.
- Skrivningen bär bara `plainDescription` (fältmask), med sidans revision, och läses
  tillbaka. Aldrig i synkfönstren.

## Läget 2026-12-23, 15:20 svensk tid

- `omgang01.cjs`: plats 1–20, färdiga. Tre är torrkörda mot de riktiga sidorna utan fel, 17 återstår.
- `omgang02a.cjs`: plats 21–30, färdiga. En av dem använder formen `byt`: bara några ord är fel, resten av sidan rörs
  inte.
- `omgang02b.cjs`: plats 31–40 utom 38, färdiga.
- De 19 i omgång 2 är torrkörda lokalt mot sidornas gamla text utan fel. Samma prov körs mot den riktiga sidan precis
  före varje skrivning.
- Taklampan `taklampa-32-cm-rafflad-akrylskarm` (plats 38) är rätt som den är. Sökningen tog "ljuskällan" för "källan".
  Listan i `ordning.txt` kan alltså ha fler sidor utan källprat: räkna om den med uttrycket i `bygg.cjs`.
- Ingenting är skrivet i butiken. Det görs först efter Leonards ja.
