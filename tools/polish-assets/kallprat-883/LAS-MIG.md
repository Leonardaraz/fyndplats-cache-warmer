# De 883 texterna som pratar om källan (2026-12-23)

883 publicerade sidor hade texter som jämförde "specifikationen", "punkterna", "titeln" och
"säljbilden" med varandra i stället för att berätta om varan. `tools/seo-negativt/kallprat.js`
städade de vanliga formerna 2026-12-13. Det som var kvar gick inte att städa maskinellt: varje
sida hade mellan 5 och 20 sådana stycken, så de skrivs om.

Leonard sa ja till att skriva dem i butiken 2026-12-23 ("Fixa alla dom där texterna som inte var bra").

## Läget 2026-12-23, 19:10 svensk tid

- **320 sidor är skrivna i butiken och tillbakalästa.** 187 av dem är av de 883, de 133 andra är sidor
  med samma sorts text som dök upp i det som redan var inläst.
- **696 av de 883 är kvar.** De ligger i den del av katalogen som inte är inläst (skapade 30 till 31 oktober),
  och läsningen väntar på Leonards ja. De bär ungefär hälften av de 883 sidornas visningar i Google.
- **Googles korta beskrivning** (metabeskrivningen, fältet `seoData`) bar samma sorts mening på 111 av de 320
  sidorna. Nya står i `meta.cjs` och ligger som tre planer, `kallprat-1` till `kallprat-3`, i
  `tools/polish-assets/seo-titel/`. **Ingen av dem är skriven i butiken**: det är ett annat fält än texten, och
  Leonard ska säga ja först.
- AliExpress-varorna rörs inte (Leonard 2026-12-23).

| Fil | Vad |
|---|---|
| `ordning.txt` | De 883 adresserna, mest visade i Google först (22/11 till 19/12). De 100 första står för 68 % av visningarna. |
| `omgang01.cjs`, `omgang02a.cjs`, `omgang02b.cjs` | De 39 första, plats 1 till 40 utom 38. Nyckeln är det flaggade styckets nummer på sidan. Byggs av `bygg.cjs`. |
| `ordning2.txt` | Kön efter det: 281 adresser. Radnumret är nyckeln ("platsen") i handfilerna. |
| `hand1.cjs` till `hand8.cjs` | Texten för plats 1 till 281. Nyckeln är styckets nummer på den gamla sidan, `null` tar bort det. |
| `bygg.cjs`, `bygg2.cjs`, `stada.cjs` | Rena funktioner som bygger sidan av den gamla texten och planen, och prövar den. |
| `skriv.cjs` | Samma byggare i den form som skickas till Wix, och kontrollsumman. |
| `gamla-texter.jsonl` | De gamla texterna för de 320 sidorna, en rad per sida: `[adress, html]`. Behövs om en text ska läggas tillbaka. Tre modellnummer på en sida är borttagna. |
| `bygg-alla.cjs` | Bygger om alla 320 sidorna ur de gamla texterna och planerna. Resultatet är tecken för tecken det som skrevs. |
| `meta.cjs` | Nya metabeskrivningar, en per adress. |
| `prov.cjs` | `node tools/polish-assets/kallprat-883/prov.cjs` |

## Så skrivs texterna

- Reglerna i `docs/polish/runbook/05-skriv-texten.md` gäller.
- Säger uppgifterna olika väljs talet som skyddar kunden: det större för yttermått, det
  mindre för innermått och last. Går de inte att förena utgår uppgiften.
- Ett varnande eller begränsande faktum ("bara inomhus", "inget fallskydd", "bilden är AI-genererad")
  står kvar även när meningen runt det skrivs om. Städningen kan inte se skillnaden, så varje färdig sida
  läses i sin helhet innan den skrivs.
- Taklampan `taklampa-32-cm-rafflad-akrylskarm` var rätt som den var. Sökningen tog "ljuskällan" för "källan".

## Så skrivs de i butiken

Motorns skrivväg (`skrivplan.ts`) skriver namn, adress, text, synlighet och SEO-fält i samma anrop och är
gjord för utkast. Den passar inte för en publicerad sida som bara ska få en bättre text. Därför går de här
skrivningarna genom Wix-kopplingen i chatten, med samma skydd:

- texten skrivs i en fil och prövas lokalt först (orden, talen, enheterna, varningarna, flikarna);
- anropet läser sidan, bygger den nya texten av den gamla och planen och räknar en kontrollsumma. Stämmer den
  inte med den lokalt granskade texten skrivs sidan inte;
- bara `plainDescription` skrivs, med fältmask och sidans revision. Namn, adress, pris, bilder och SEO-fält
  står inte i anropet;
- sidan läses tillbaka och jämförs tecken för tecken;
- en skrivning i taget, aldrig i synkfönstren. Anropet vägrar själv där.

Ett 504 från Wix kan ha sparat ändå. Kontrollsumman avgör: står den nya texten redan där räknas sidan som klar.

## Googles korta beskrivningar

De skrivs inte med samma anrop som texten. Huset har en egen väg för titel och metabeskrivning på publicerade
sidor (`docs/claude/47-seo-titlar-egna.md`): planen byggs och grindas av `bygg-seo-titel.py`, workflowen
"SEO — titel och metabeskrivning på publicerade sidor" kör den i tre lägen (torr, skriv, verifiera), och rutten
jämför varje titel med alla andra publicerade sidor innan något skrivs. Titeln i planerna är sidans egen, så som
butiken visar den nu. Bara beskrivningen är ny.

- Beskrivningen säger vad varan är och vad den är bra för, sedan de mått eller ingående delar som avgör köpet.
- Varje tal i den står på sidan. Fem gamla beskrivningar bar ett tal som inte står i den nya texten.
- Den torra körningen läser alla publicerade titlar, alltså också den del av katalogen som Leonard inte har
  sagt ja till än. Kör den inte före hans svar.
