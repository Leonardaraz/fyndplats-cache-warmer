# De 883 texterna som pratar om källan (2026-12-23)

883 publicerade sidor hade texter som jämförde "specifikationen", "punkterna", "titeln" och
"säljbilden" med varandra i stället för att berätta om varan. `tools/seo-negativt/kallprat.js`
städade de vanliga formerna 2026-12-13. Det som var kvar gick inte att städa maskinellt: varje
sida hade mellan 5 och 20 sådana stycken, så de skrivs om.

Leonard sa ja till att skriva dem i butiken 2026-12-23 ("Fixa alla dom där texterna som inte var bra").

## Läget 2026-12-24, 08:04 svensk tid

- **1 760 sidor är skrivna i butiken och tillbakalästa.** 878 av dem är av de 883. De andra är sidor med
  samma sorts text som dök upp när resten av katalogen lästes in (Leonards ja 2026-12-23).
- **Kön är tom.** Plats 1 till 1721 och de 39 första är klara. De sista 184 hittades när hela den synliga
  butiken lästes om 2026-12-24 med samma ordlista som grinden KÄLLPRAT. De flesta var milda fall: ett
  "uppges" eller "anges som" i en annars bra text.
- Åtta AliExpress-sidor har samma sorts ord och är lämnade med flit. Frågan "Vad visas på bilderna?" står
  kvar på ungefär 3 400 andra publicerade sidor. Den är utfyllnad men inget fel, och att ta bort den kräver
  Leonards ja.
- Fem av de 883 är inte med i kön: taklampan nedan och fyra sidor till. De är kontrollerade i butiken och har
  inga meningar av det här slaget.
- **Googles korta beskrivning** (metabeskrivningen, fältet `seoData`) bar samma sorts mening på 111 av de 320
  första sidorna. De är bytta 2026-12-23 med planerna `kallprat-1` till `kallprat-3` i
  `tools/polish-assets/seo-titel/` och verifierade (Leonards ja samma dag). För sidorna från plats 282 finns
  395 förslag i `meta2.cjs`, färdiga som planerna `kallprat-4` till `kallprat-13` och rena i grinden. De är
  **inte skrivna i butiken**: det kräver ett nytt ja.
- AliExpress-varorna rörs inte (Leonard 2026-12-23).

| Fil | Vad |
|---|---|
| `ordning.txt` | De 883 adresserna, mest visade i Google först (22/11 till 19/12). De 100 första står för 68 % av visningarna. |
| `omgang01.cjs`, `omgang02a.cjs`, `omgang02b.cjs` | De 39 första, plats 1 till 40 utom 38. Nyckeln är det flaggade styckets nummer på sidan. Byggs av `bygg.cjs`. |
| `ordning2.txt` | Kön efter det, bara de sidor som är skrivna: 1 721 adresser. Radnumret är nyckeln ("platsen") i handfilerna. Plats 1 till 281 är de först inlästa, därefter mest visade i Google först. Sortera aldrig om den. |
| `hand1.cjs` till `hand13.cjs` | Texten per plats: 1 till 281 i `hand1` till `hand8`, 282 till 339 i `hand9`, 340 till 599 i `hand10`, 600 till 1537 i `hand11`, 1538 till 1553 i `hand12` och 1554 till 1721 i `hand13`. Nyckeln är styckets nummer på den gamla sidan, `null` tar bort det. |
| `bygg.cjs`, `bygg2.cjs`, `stada.cjs` | Rena funktioner som bygger sidan av den gamla texten och planen, och prövar den. |
| `skriv.cjs` | Samma byggare i den form som skickas till Wix, och kontrollsumman. |
| `gamla-texter.jsonl` | De gamla texterna för de 1 760 skrivna sidorna, en rad per sida: `[adress, html]`. Behövs om en text ska läggas tillbaka. Tre modellnummer på en sida är borttagna. |
| `bygg-alla.cjs` | Bygger om alla skrivna sidor ur de gamla texterna och planerna. Resultatet är tecken för tecken det som skrevs. |
| `meta.cjs` | De 111 nya metabeskrivningarna, en per adress. |
| `meta2.cjs` | 395 förslag till nya metabeskrivningar för sidorna från plats 282. Nyckeln är platsen i `ordning2.txt`. Inte skrivna. |
| `gamla-beskrivningar.tsv` | De 111 gamla metabeskrivningarna med sidans titel, för att kunna lägga tillbaka dem. |
| `gamla-beskrivningar-2.tsv` | Detsamma för de 395 sidorna i förslagen: det som butiken visar i dag. |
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

Wix stryper tempot (429) när två skriver samtidigt. Kör därför aldrig medan en körning i gruppen `polish-write`
pågår i GitHub Actions, och skicka samma anrop igen efteråt om den gjorde det.

Tum och fot byts till metriskt mått först, med tum inom parentes (regeln `kryss` i `bygg2.cjs` och `skriv.cjs`).
Till 2026-12-23 delade regeln bråk och decimaler: "1/2 tum (12,7 mm)" blev "1/12,7 mm (2 tum)". Ingen skriven
sida hann få felet, och `prov.cjs` fäller om det kommer tillbaka.

## Googles korta beskrivningar

De skrivs inte med samma anrop som texten. Huset har en egen väg för titel och metabeskrivning på publicerade
sidor (`docs/claude/47-seo-titlar-egna.md`): planen byggs och grindas av `bygg-seo-titel.py`, workflowen
"SEO — titel och metabeskrivning på publicerade sidor" kör den i tre lägen (torr, skriv, verifiera), och rutten
jämför varje titel med alla andra publicerade sidor innan något skrivs. Titeln i planerna är sidans egen, så som
butiken visar den nu. Bara beskrivningen är ny.

- Beskrivningen säger vad varan är och vad den är bra för, sedan de mått eller ingående delar som avgör köpet.
- Varje tal i den står på sidan. Fem gamla beskrivningar bar ett tal som inte står i den nya texten.
- Körningen delar kö (`polish-write`) med de andra chattarnas poleringar. Starta den bara när inget annat körs.
