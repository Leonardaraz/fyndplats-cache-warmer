## 5. Skriv texten

Skriv allt i rundans filer. Ingen text skrivs direkt i ett anrop.

### Namn, slug, titel och meta

| fält | fil | regel |
|---|---|---|
| **Namn** (H1) | `namn.tsv` (`kort ⇥ namn`) | Börjar med fokussökordet. Högst 80 tecken, eftersom Wix avvisar fler. Produkttypen är vad varan faktiskt är. Måste namnet kortas stryks färgen före det som hindrar en missuppfattning om vad som ingår (`utan stomme`). |
| **Slug** | `slugs.txt` (`kort slug`) | ASCII, gemener och bindestreck, med fokussökordet. |
| **SEO-titel** | `seo.tsv` (`kort ⇥ titel ⇥ meta`) | Börjar med fokussökordet. Högst 60 tecken inklusive ` \| Fyndplats`. Skiljer den sig inte från namnet struntar butiken i både titeln och metan och visar `{namn} \| Fyndplats` och första stycket. ☠️ Titeln får inte stå på en annan publicerad sida: textsteget frågar butiken och vägrar hela planen, och ett kommatecken eller tankstreck gör inte en ny titel. Lägg det som skiljer varan från syskonen i titeln: mått, material, färg eller en funktion. |
| **Meta** | `seo.tsv` | Sikta på högst 155 tecken (`gate-seo.py` fäller över 160), med nyttan och sökordet och inga påståenden som inte är verifierade. Samma regel som titeln: två publicerade sidor får inte dela metabeskrivning. |

Fokussökordet står i namnet, sluggen och titeln. Det som skiljer produkten från ett syskon
som får en egen sida ska synas i alla tre. Ett färg- eller storlekssyskon som ska bli ett val
på sidan får däremot ingen egen sida. Skriv då namn, slug och titel utan färgen och måttet,
eftersom sammanslagningen vägrar ett namn som bär sidans färg eller mått.

**Sluggen byts bara på utkast.** Butiken är headless och gör ingen automatisk
omdirigering, så en ändrad slug på en publicerad sida ger en 404. Måste en publicerad slug
ändras, eller en publicerad produkt tas bort, kör du workflowen **"Lägg till 301-redirect
(manuell trigger)"** efter skrivningen, mot den nya sidan eller mot kategorin, aldrig mot
startsidan. Rutten vägrar så länge den gamla sluggen fortfarande är synlig.

Så byter du slugen på en publicerad sida (T113, rosenträdet, 2026-11-04): gör en liten runda
med bara den sidan. Kopiera rundans filer för kortet, ändra raden i `slugs.txt` och kör
`bygg-skrivplan.py`, och skriv den med `polish-write` (torr först, sedan skriv) som vilken runda
som helst. Skriv den gamla adressens 301 FÖRE skrivningen, med `force`, så att det aldrig finns
ett ögonblick med en 404 utan omdirigering. Flytta efter skrivningen varje redan skriven
omdirigering som pekar på den gamla adressen (en givares adress, till exempel) till den nya, i
normalt läge, annars blir det en kedja av två 308:or. Läs hela `FyndplatsRedirects` ur Wix Data
(`wix-data/v2/items/query`, limit 1000): listläget i workflowen tar bara de 200 senast ändrade
raderna av över 500. Mediasteget och variantbilderna i `polish-write` rör inte färg- och
storlekslänkarna på en sammanslagen sida (mätt: länkarna oförändrade efteråt).

### Beskrivningen (`<kort>.html`)

```html
<p>Ingress: vad varan är, i två till tre meningar med fokussökordet.</p>

<h2>En rubrik som säger något</h2>
<p>Ett säljargument per avsnitt, två till fyra avsnitt.</p>

<h2>Egenskaper</h2>
<ul>
<li><p>Kort egenskap</p></li>
</ul>

<h2>Tekniska specifikationer</h2>
<ul>
<li><p><span style="font-weight: 700">Mått:</span> 90 × 60 × 4 cm</p></li>
</ul>

<h2>Användning och skötsel</h2>
<p>Montering, placering och skötsel för just den här varan.</p>

<h2>Vanliga frågor</h2>
<p><span style="font-weight: 700">Fråga?</span></p>
<p>Svar.</p>

<h2>Produktsäkerhet</h2><ul><li>Maxbelastning: 120 kg.</li></ul>
```

- ☠️ **Flikrubrikerna måste stå ordagrant.** Butiken gör flikar av exakt
  `Tekniska specifikationer`, `Användning och skötsel` och `Vanliga frågor`. Den lägger
  själv till `Kontakta oss` och lyfter ut `Produktsäkerhet` till fliken med samma namn. Skriv
  rubrikerna som rena `<h2>` utan fetstil. `Specifikationer` eller `Montering och skötsel`
  blir ingen flik, och då hamnar avsnittet mitt i brödtexten utan att se trasigt ut.
- **Allt som ska stå i brödtexten står före den första flikrubriken.** En annan `<h2>`
  efter en flikrubrik hamnar inne i den fliken.
- **Alla tre flikarna ska finnas**, i den här ordningen. Skötseln ska vara konkret och gälla
  just varan: efterdra skruvarna efter en månad, torka upp vatten på spånskivan direkt,
  stäng av strömmen innan glaset torkas. "Torka av vid behov" säger ingenting. Varje vara
  har skötsel.
- **Tekniska specifikationer** är en `<ul>` med en uppgift per rad och fet etikett. Skriv
  måtten som tre tal utan axelord (`90 × 60 × 4 cm`). I löptexten bestäms bredd, djup och
  höjd av ritningen, och `gate-axel.py` jämför det du skriver med källans totalmåttrad.
  Fraktvikt heter `Fraktvikt`.
- **Vanliga frågor:** fyra till åtta verkliga köpfrågor. Högst en får besvaras med ett tal
  som redan står i tabellen; de andra svarar på det tabellen inte säger: vad som ingår och
  inte, vad som behövs till (verktyg, VVS, el, batterier), montering och var varan passar.
  Fråga och svar skrivs som två `<p>`, eftersom Wix tar bort `<br>`.
- **Svensk sifferstil:** decimalkomma (`4,5 kg`), `×` med mellanslag (`72 × 57 × 56 cm`),
  tankstreck i intervall (`18–36 månader`) och snedstreck i talserier i spec-tabellen
  (`10/20/30 cm`). I löptexten går det bra med "20, 40 och 60 cm".
- **Samma tal överallt.** Ett mått eller antal är detsamma i namn, titel, meta, ingress,
  spec, frågor, alt-texter och produktsäkerhet. Rättar du ett tal söker du efter det i alla
  rundans filer.
- **Inga länkar i produkttexten.** Karusellen *Liknande produkter* länkar mellan
  produktsidorna och menyn till kategorierna. `gate.py` fäller en länk.

#### Så visar produktsidan texten (2026-12-07)

Produktsidan visar inte beskrivningen uppifrån och ned. Den plockar ut fyra delar, och det
mesta som kunden läser utan att trycka kommer ur dem:

| Del på sidan | Var den står | Kommer ur |
|---|---|---|
| **Det viktigaste**, en ruta med fyra bockar | vid priset, ovanför köpknappen | de fyra första `<li>` under `<h2>Egenskaper</h2>`, ordagrant |
| **Måtten**, en tabell och ibland en ritning på huvudbilden | före *Om produkten* | raderna `Mått`, `Vikt` och `Material` i *Tekniska specifikationer* |
| **Om produkten** | under måtten | ingressen, alltså det första `<p>`. Resten ligger bakom *Läs mer* |
| Fällbara rader med plus | under *Om produkten* | flikrubrikerna, med samma regler som ovan |

- **Ingressen är det enda stycket som kunden ser utan att trycka.** Skriv den som ett
  enda `<p>` som säger vad varan är och varför den är bra, med fokussökordet, och skriv
  ingenting före den. Allt efter den första `</p>` ligger bakom *Läs mer*, alltså
  säljavsnitten och *Egenskaper*. Den texten står kvar i sidans HTML, så Google läser den
  som förut. Delas ingressen i två stycken syns bara det första.
- **De fyra första punkterna under *Egenskaper* är de som säljer.** Lägg de fyra starkaste
  först: skälen att köpa, som vad som ingår, kapaciteten, den viktigaste funktionen eller
  måttet som avgör. Varje punkt ska gå att förstå utan texten runt omkring. Håll den under
  ungefär 45 tecken, så ryms den på en rad på telefonen. Mätt 2026-12-07: 34 tecken på den
  minsta telefonen, 45 på en iPhone 13 och 51 på den största. Längre punkter bryts på flera
  rader och trycker ned köpknappen. Listan ska stå direkt under rubriken: en annan rubrik
  eller ett fetstilt stycke emellan gör att rutan uteblir, och utan lista finns ingen ruta.
- **Måtten läses ur *Tekniska specifikationer*.** `Mått: 90 × 60 × 75 cm` blir Längd 90,
  Bredd 60 och Höjd 75 i tabellen. När talen är bredd och djup (skåp, hyllor, soffor)
  skriver du axlarna efter talen, `Mått: 80 × 40 × 180 cm (B × D × H)`, så står det Bredd
  och Djup. Filtren läser båda formerna likadant. Ritningen kräver alla tre talen. `Vikt`
  är varans egen vikt; `Fraktvikt` och `Paketmått` visas aldrig. `Material` visas med stor
  första bokstav när raden har högst 120 tecken. En sida där valen gäller storlek eller mått
  får ingen måttsektion, eftersom beskrivningens mått då bara gäller ett av valen.

#### Filtren på kategorisidorna läser texten (2026-09-27)

Kategorisidorna filtrerar på mått, material, klädsel, antal, form, placering och
egenskaper. Wix har inga fält för det, så butiken läser uppgifterna ur beskrivningen
(`lib/spec-facets.ts` på headless-site). En uppgift som inte står där den läses finns inte
för filtret, och varan försvinner när kunden använder det. En fel uppgift är värre: då
hamnar varan i fel filter. **Skriv bara det som stämmer, och hoppa över det varan inte har.**

Filtren läser **namnet, ingressen, punkterna under `Egenskaper` och raderna i `Tekniska
specifikationer`**. De läser inte brödtextens avsnitt, `Vanliga frågor`, `Passar inte den
här?` eller länkar, eftersom där ofta jämförs med andra varor. En egenskap som bara står i
en fråga räknas alltså inte.

Raderna i `Tekniska specifikationer`. Formerna nedan är provade mot butikens tolkning:

| Filter | Skriv så här |
|---|---|
| Bredd, djup, höjd | `Mått: 90 × 60 × 75 cm`, alltid bredd × djup × höjd |
| Sitthöjd | `Sitthöjd: 45 cm` eller `Sitthöjd: 45–52 cm` |
| Maxlast | `Maxlast: 120 kg` |
| Vikt | `Vikt: 14,5 kg` |
| Effekt | `Effekt: 2000 W` |
| Volym | `Volym: 1,7 liter` |
| Ålder | `Rekommenderad ålder: 3–8 år` |
| Material | `Material: stål och MDF` |
| Klädsel | `Klädsel: sammet` (manchester, bouclé, chenille, linne, konstläder, nätväv) |
| Lådor | `Antal lådor: 5` |
| Sittplatser | `Sittplatser: 3` |
| Hyllplan, våningar | `Antal hyllplan: 4` eller `Våningar: 3` |
| Sängbredd | `Madrassmått: 140 × 200 cm` |
| Djur | `Passar för: katt och kanin` |
| Placering | `Placering: vägghängd` eller `Placering: fristående` |
| Bränsle | `Bränsle: gasol` (kol, ved, el, pellets, bioetanol). Läses bara på grillar, eldstäder, kaminer och värmare |

- **Form** läses ur namnet (`Runt matbord`, `Oval spegel`) eller ett `Ø` i måttet. Bord
  och speglar utan formord får formen ur måtten.
- **Egenskaperna** skrivs som punkter under `Egenskaper`, så som kunden läser dem:
  `Fyra hjul, två med broms`, `Höj- och sänkbar 72–116 cm`, `LED-belysning i tre
  ljusfärger`, `Batteridriven, 3 × AA (ingår inte)`, `Fjärrkontroll ingår`, `Timer
  1–8 h`, `UV-skyddad duk`, `Vattenavvisande duk`, `Solcellspanel`.
- **Nekat räknas inte:** "inte hjul", "utan batteri". En del av varan räknas inte heller
  som varan: "höjdjusterbart styre", "löphjul", "rullbar dörr". Skriv därför egenskapen
  om varan själv, inte om en del av den.
- **Batterierna till fjärrkontrollen** gör inte lampan batteridriven. Skriv `Fjärrkontroll
  ingår (2 × AAA, ingår inte)` på samma rad, så läses de rätt.

**Måtten** (provade mot tolkningen 2026-09-28):

- **Förpackningens mått** skrivs på en egen rad, `Paketmått: 120 × 60 × 15 cm`. Den läses
  aldrig som produktens mått, så den kan aldrig ersätta `Mått`-raden. Står bara
  kartongens mått på sidan har varan inget måttfilter.
- **Tre tal.** Två tal utan förklaring (`Mått: 60 × 180 cm`) kan vara en spegel, en matta
  eller ett växthus, och ger därför bara bredden. Skriv alltid bredd × djup × höjd. Står
  talen i en annan ordning, skriv axlarna efter: `Mått: 180 × 60 × 2 cm (H × B × D)`.
- **Justerbar höjd** skrivs som intervall, `Mått: 60 × 55 × 73–89 cm` eller `Höjd: 73–89
  cm`. Varan passar då både den som söker 75 och den som söker 85 cm.
- **Ett mått i namnet** räknas bara när där står minst två ("Kaninhus 122 × 93,5 cm"). Ett
  ensamt tal i namnet är för ofta en del av varan ("bred sits på 79 cm"), så skriv
  måtten i `Tekniska specifikationer` även när namnet bär ett.

**När ett filter syns.** Filtret visas bara när tillräckligt många produkter i kategorin
har uppgiften:

| Filter | Visas när |
|---|---|
| Reglagen (mått, sitthöjd, maxlast, vikt, effekt, volym, ålder) och material | minst 60 % av kategorins produkter har uppgiften, och värdena skiljer sig åt |
| Knapparna (klädsel, djur, form, placering, bränsle, lådor, sittplatser, våningar, sängbredd) | minst 40 % har uppgiften och det finns minst två val |
| En egenskap (hjul, LED, timer …) | minst 3 produkter har den, men inte nästan alla (över 90 %) |

En kategori där hälften saknar `Mått`-raden får alltså inget måttfilter alls, inte ens för
de produkter som har den. Varje ifylld rad i en sådan kategori räknas.

Var det lönar sig att börja står i `docs/polish/filterluckor.md`: kategorier där några få
produkter till tänder ett nytt filter, och produkter som faller bort ur filter som redan
syns.

### Tonen

Leonard, 2026-08-14: *"Vi ska ju försöka sälja produkter, inte försöka få dom att skita i
att köpa."* Och 2026-08-21: *"Du ska inte skrämma kunderna från att köpa, allt behöver man
inte veta, o andra saker som man måste veta kan stå med på ett snyggt sätt."*

- Skriv inget block med rubriken **"Det du bör veta innan du köper"** eller **"Bra att
  veta"**. Förbudet gäller formen, så det hjälper inte att byta rubrik.
- Mot kunden är det **vi** som är leverantören. Lägg aldrig en uppgift på någon annan
  ("leverantören anger", "tillverkaren rekommenderar", "enligt uppgift") och visa aldrig
  att vi inte vet ("framgår inte", "vi har inga uppgifter om", "vi kan inte lova").
  `gate.py` fångar de vanligaste formerna, inte alla.
- ☠️ **Inga negativa meningar om vad sidan saknar** *(Leonard 2026-12-13: "du skriver inte det
  finns ingen uppgift om", "vi skriver inte negativa saker")*. Skriv aldrig "Det finns ingen
  uppgift om …", "Källan innehåller ingen …", "Sidan lovar ingen …", "Sidan bekräftar inte
  …", "Specifikationen anger inte …", "uppgift saknas" eller "kan inte garanteras", varken i
  brödtexten, i Vanliga frågor, i spec-tabellen eller i **Produktsäkerhet**. Saknar källan
  ett intyg, ett prov, en vikt eller ett mått skriver du ingenting om saken och låter raden
  eller meningen utgå. En Produktsäkerhet-rad ska säga något som gäller varan, till
  exempel *Rostfritt stål för livsmedel.*; finns inget sådant skrivs
  ingen rad. Skriv inte heller en fråga i Vanliga frågor som bara har ett "nej" eller
  "det framgår inte" till svar. Faktaegenskaper hos varan är inget förbud ("Batterier ingår
  inte", "Ingen montering krävs"). Grinden NEGATIV fäller formerna ovan.
- ☠️ **Texten handlar om varan, aldrig om underlaget** *(Leonard 2026-12-23: "Fixa alla dom där
  texterna som inte var bra")*. 1 760 publicerade sidor lät som anteckningar: "Specifikationen
  anger 88 cm, medan en punkt säger 90", "Hjulen anges vara tysta", "Vad visas på bilderna?".
  De är omskrivna. Skriv uppgiften rakt: *Hyllan är 90 cm hög.* Nämn aldrig specifikationen,
  punkterna, beskrivningen, titeln, säljbilden eller sidan som avsändare, och skriv inte att
  något "anges", "uppges" eller "beskrivs som".
  - Säger underlagen olika väljer du talet enligt steg 4 och **nämner inte valet**. Går de inte
    att förena utgår uppgiften. Lista den i `FLAGGADE.md` eller `FLAGGADE-VEVOR.md`.
  - Säg vad varan gör, inte vad den "är avsedd att" eller "ska" göra: *Filten håller värmen*, inte
    *Filten ska hålla värmen*. En riktig anvisning är undantaget: *Hålet ska vara 650 × 380 mm.*
  - Berätta inte vad bilderna visar: kunden ser dem. Syns något på bilden som inte ingår skriver
    du det som ett villkor: *Säcken på bilderna köper du separat.*
    Frågan "Vad visas på bilderna?" är borttagen på alla 3 400 sidor som hade den
    (`tools/polish-assets/bildfraga/`, Leonards ja 2026-12-24). Skriv den inte igen.
  - Grinden KÄLLPRAT (`gatelib.KALLPRAT`, kör i `gate.py`, `gate-seo.py`, `gate-alt.py`,
    `gate-kort.py`, `gate-fragment.py` och `gate-kategori.py`) fäller formerna. Skriv om
    meningen, kvittera den inte.
- Be aldrig kunden mäta, väga eller kontrollera om varan duger, och lägg inte till ett
  tvivel om ett mått som redan står i tabellen.
- En gräns som är en del av köpet, som maxlast, förankring i väggen, batterier som inte
  ingår eller att en elektriker ska koppla in varan, skrivs som ett **positivt villkor med
  egen rubrik**, till exempel *"Passar bilar med fabriksmonterad CarPlay"* eller
  *"Batterier: 3 × AA, ingår inte"*. Den skrivs aldrig som en varning.
- En rättslig upplysning (djurbostäder, hundburar) står kvar, med samma ordalydelse på
  varje sida i gruppen.
- Skriv aldrig *rundan*, *omgången* eller *batchen*. Det är våra arbetsord, och `gate.py`
  fäller dem. En jämförelse med en annan varugrupp ("samma volym som en inbyggnadsugn")
  skriver du som måttet i stället.
- **Jämför inte produkten med andra varor i vårt sortiment**, inte ens med en mätning bakom.
  Det gäller rankningar ("den enda i sammet", "fem av våra sex"), jämförelser ("högre än de
  övriga modellerna", "mer än dubbelt så mycket som vår sammetspall") och rangord i en
  länktext ("– störst"). Påståendet handlar om andra produkter och blir fel när sortimentet
  ändras. `gate-superlativ.py` ser bara ett superlativ och ett omfång i samma mening, och
  städrundan 2026-09-27 hittade 63 sidor där det gick förbi. En korshänvisning som inte
  rankar står kvar: "Vill du ha massage finns …" med länk.
- Syskonsidor får egna rubriker med det tal som skiljer dem åt. En sida får inte läsas som
  en kopia av syskonets.

### Produktsäkerhet (GPSR) — sista avsnittet, skrivs vid varje polering (2026-09-27)

**Varför.** EU:s produktsäkerhetsförordning (EU) 2023/988, artikel 19, kräver att
varje produktsida visar tillverkare, ansvarig i EU, produktens identitet och
**säkerhetsinformation på svenska**. Den föreslagna svenska kompletteringslagen ger
sanktionsavgift för brott mot just artikel 19 (lägst 10 000 kr). Butiken visar det i
en hopfälld flik **Produktsäkerhet** före *Kontakta oss*.

**Vem gör vad.**

| Del av fliken | Kommer från | Du gör |
|---|---|---|
| Varumärke (HOMCOM, Outsunny …) | Motorn (`lib/gpsr/aosom-data.json`) | Ingenting |
| Tillverkare och ansvarig i EU (MH Handel GmbH, Hamburg) | Motorn, samma för alla Aosom-märken (VEVOR: standardraden i `FyndplatsVevorGpsr`) | Ingenting |
| Produkt (namn + bild) | Sidan själv | Ingenting |
| **Säkerhetsinformation** | **Ditt avsnitt i beskrivningen** | **Skriv det** |
| *"Läs bruksanvisningen … och spara den."* | Butiken, på varje produkt | Ingenting |

Butiken lyfter ut ditt avsnitt ur beskrivningen och lägger det i fliken under
tillverkaren. Det blir **inte** en egen flik bredvid och syns inte i brödtexten.
Skriver du inget avsnitt använder fliken motorns förhandsöversättning (hela feeden,
2026-09-27) — **ditt avsnitt vinner alltid**, för det är skrivet för den polerade sidan.

#### Så skriver du det

Sist i rundans källfil `<kort>.html` (den som blir `plainDescription`), efter *Vanliga frågor*:

```html
<h2>Produktsäkerhet</h2><ul><li>Maxbelastning: 120 kg.</li><li>Rekommenderad ålder: 3–5 år.</li><li>Endast för användning under tillsyn av vuxen.</li></ul>
```

- Ren `<h2>Produktsäkerhet</h2>` — samma flikregel som ovan, ingen fetstil på rubriken.
- En uppgift per `<li>`, en fristående mening som slutar med punkt. Högst 12 rader.
- Inga stycken före eller efter listan, ingen egen underrubrik.

#### Källan och vad som ska med

Läs källtexten (`kallor.json`): för Aosom feed-radens tyska text — **punktlistan,
`Produktdetails`/`Technische Daten` och brödtexten**, för VEVOR utkastets svenska text och
fliken *Tekniska specifikationer* — och ta med **bara** det som står där:

| Typ | Tyskt i källan | Skriv så här |
|---|---|---|
| Maxbelastning | `Belastbarkeit: 35 kg (gesamt), 5 kg (pro Regal)` | `Maxbelastning: 35 kg totalt, 5 kg per hylla.` |
| Användarvikt / -längd | `Max. Benutzergewicht: 120 kg` · `bis 190 cm` | `Max användarvikt: 120 kg.` · `Lämplig för en kroppslängd upp till 190 cm.` |
| Ålder | `Empfohlenes Alter: 3–5 Jahre` · `ab 18 Monaten` | `Rekommenderad ålder: 3–5 år.` · `Rekommenderad ålder: från 18 månader.` |
| Ålderspärr | `Nicht geeignet für Kinder unter 36 Monaten` | `Ej lämplig för barn under 36 månader.` |
| Tillsyn | `unter Aufsicht eines Erwachsenen` | `Endast för användning under tillsyn av vuxen.` |
| Tillsyn, skarp | `nur unter **unmittelbarer** Aufsicht` | `Endast för användning under direkt tillsyn av vuxen.` |
| Tippskydd medföljer | `Anti-Kipp-Set zur Wandbefestigung` | `Levereras med tippskydd för förankring i väggen.` |
| Förankring krävs | `**muss** an der Wand befestigt werden` | `Möbeln ska förankras i väggen för att förhindra att den tippar.` |
| Inomhus / utomhus | `Nur für den Innenbereich` | `Endast för inomhusbruk.` |
| Ej yrkesmässigt | `nicht für gewerbliche Nutzung` | `Ej för yrkesmässigt bruk.` |
| Uttrycklig varning | `Achtung: …` · `Warnung: …` | `Varning: …` (översätt meningen) |
| Standard, certifierad | `Sicherheitsstandard: EN71-1-2-3` | `Uppfyller EN 71-1, EN 71-2 och EN 71-3.` |
| Standard, provad | `Geprüft nach EN71` | `Testad enligt EN 71.` |
| Standard, antagen (Aosom) | *(källan nämner ingen standard)* | `Uppfyller EN 71.` — bara leksaker och barnfordon från Aosom, Leonards beslut 2026-10-08 |

Även el-, brand-, värme-, kläm- och kvävningsrisk (smådelar) och batterisäkerhet —
när källan säger det. Håll dig till formuleringarna ovan, så att katalogen läser
likadant.

**Inte med:** säljtext som nämner säkerhet (*"kippsicheres Design"*, *"stabil"*,
*"sicher für Kinder"* utan gräns), mått och funktioner som inte är en gräns,
*"Montage erforderlich"* utan krav på vuxen, *"Batterien nicht enthalten"* (det är
leveransinnehåll — hör hemma i specifikationerna), varumärken och
leverantörsnamn. **Finns ingen säkerhetsinformation i källan: skriv inget avsnitt.**

#### Fyra regler — alla hittades när hela feeden översattes

1. ☠️ **Skärp aldrig källan.** *"direkt tillsyn"* bara vid *unmittelbar/direkt*;
   *"ska förankras"* bara vid *muss/sollte*. Översättningen av feeden skärpte
   150 rader som fick rättas — en säkerhetsuppgift som låter strängare än varan är
   lika fel som en som låter mildare.
2. ☠️ **Varje siffra ska stå i källan**, med decimalkomma. Månader förblir månader
   (*36 månader*, inte *3 år*). `gate.py` kontrollerar det redan mot källtexten,
   liksom varje EN-norm — ett fynd där är ett riktigt fel, inte ett falsklarm.
   **Undantag: pund till kilo** *(Leonard 2026-11-03, "Ja")*. En vikt eller last som källan bara
   anger i pund (`lb`) skrivs om till kilo i stället för att stå kvar som *400 lb (pund)*,
   eftersom svenska kunder tänker i kilo. Räkna `lb × 0,4536`: en maxlast avrundas nedåt till
   hela kilo (400 lb blir 181 kg) och en vikt till en decimal. Kvittera omräkningen i
   `foto-tal.txt` med en rad `<kort> <kg> <omräkningen>`, till exempel
   `2e775ecd 181 400 lb × 0,4536 = 181,4 kg, avrundat nedåt`. Står både pund och kilo i källan
   skrivs kilovärdet ur källan, och gäller två källor olika värden gäller det lägre. Samma
   undantag gäller inte tum eller andra enheter: fråga Leonard först. Kilon står först och
   pund inom parentes (*181 kg (400 lb)*, aldrig *400 lb (pund)*), och värdet byts överallt
   där det förekommer: löpande text, punkter, spec-tabell, frågor, *Produktsäkerhet* och
   metabeskrivningen i `seo.tsv`. Sök rundans alla filer efter `lb` och `pund` innan planen
   byggs, inte bara HTML-filen (2e775ecd: första rättelsebygget lämnade *Bär 400 lb (pund)*
   i metabeskrivningen, som är det Google visar).
3. ☠️ **Samma värde i spec-tabellen och i avsnittet.** Aosoms text säger ofta emot
   sig själv: produktdatan säger `max. Belastbarkeit: 98 kg`, punktlistan
   `Bis max. 100 kg`. Uppmätt 2026-09-27: 38 produkter i feeden anger mer än ett
   belastningsvärde; i åtta är det SAMMA del med två olika tal, och alla åtta gånger
   bär punktlistan det högre, avrundade. **Produktdatan gäller** — och säger även
   den emot sig själv tar du **det lägre värdet**. Skriv sedan SAMMA tal i
   *Tekniska specifikationer* och i *Produktsäkerhet*; två olika maxlaster på samma
   sida är två påståenden om varan, och ett av dem är fel.
4. ☠️ **Hitta inte på.** Hellre en rad för lite än en varning som inte står på varan.
   Är det oklart vad en mening syftar på (*"Um dies zu verhindern …"*) — ta med
   uppmaningen, gissa inte risken.

#### Det här är inte ett varningsblock

Förbudet mot *"Det du bör veta"*-block ovan gäller text högt upp som kunden läser som
skäl att avstå. Det här är en hopfälld, lagkrävd flik sist på sidan. Skriv den alltid
när källan har uppgifterna — och flytta **aldrig** upp raderna i ingressen eller
egenskapslistan.

#### Grindarna

- **`gate.py`** läser avsnittet som all annan text: siffror och normer mot källan,
  husmärken, fraktland, leverantörsord. Märket och tillverkaren hör inte hemma i ditt
  avsnitt — fliken lägger dit dem själv.
- **`livegrind.py`** klipper ut fliken innan sidsvepet, eftersom fliken *ska* visa
  `HOMCOM` och `Tyskland` (lagen kräver tillverkarens namn och adress). Dina rader
  svepas och orddiffas som vanligt. Har källfilen ett avsnitt fäller grinden en sida
  där fliken saknas, eller där den saknar tillverkaren (motorn svarade inte när sidan
  renderades — hämta om efter ISR-fönstret).

**AliExpress-varor omfattas inte** (Leonard 2026-09-27) — skriv inget avsnitt för dem.

### SKU (`sku.tsv`)

Skriv `kort ⇥ FP-…`: `FP-` följt av svenska ord som skiljer varan från syskonen, med mått
före färg, till exempel `FP-tvattstallsskap-76cm-svart`. Högst 40 tecken, eftersom Wix avvisar fler
(`gate-sku.py` fäller). Bara gemener, siffror och bindestreck, inget husmärke och ingen tysk
råtext. SKU:n beskriver produkten, inte kategorin. Ska sidan få syskon som val blir deras
SKU sidans SKU plus syskonets mått och färg, så håll den kort (`FP-tvattstallsskap-76cm`).

SKU:n ska vara unik i rundan och mot familjens publicerade sidor, som du ändå läser en i
taget (`variantsInfo` finns bara då). Den syns inte för kunden och går inte ut i
Google-flödet, så det behövs inget katalogsvep. Importen gav produkter med samma början på
den tyska titeln samma SKU, så varje produkt i rundan måste få en egen. Rör aldrig `FYND-`-
eller `AE-`-SKU:er på andra produkter.

### Kategori (`kategori.tsv`)

Första raden skrevs redan i steg 2 ([Kontrollera kategorin](02-hamta-kallan.md#kontrollera-kategorin-tidigt)),
var det avgjordes *var* varan hör hemma. Här är texten klar, och du prövar raden mot den:
passar sökordskategorin fortfarande, och finns det ett smalare löv nu när du har läst
varan noga? Ändra raden om svaret är ja.

Skriv `kort ⇥ Förälder + Löv + Sökordskategori` (ett till sex namn), med kategorinamnen
exakt som i Wix. Läs trädet varje runda (`POST /categories/v1/categories/query` med
`treeReference: {"appNamespace": "@wix/stores"}`, `returnNonVisibleCategories: true` och
`cursorPaging: {"limit": 100}`, med markören tills den tar slut, som
`lib/wix/kategoritrad.ts`). Trädet har drygt 200 kategorier, och utan flaggan saknas de dolda.
Gissa aldrig ur minnet. Koppla
föräldern, det smalaste lövet som passar och den sökordskategori som finns för
produkttypen. ☠️ Föräldern ensam räcker inte (2027-01-01): 67 varor publicerades så, och fyra
ställdon låg kvar utan underkategori. Kategoristeget stoppar det nu. Passar inget löv alls
skriver du `kort ⇥ avdelning ⇥ skäl` i `kategori-undantag.tsv`. Välj aldrig `All Products`,
eftersom Wix lägger till den själv. Workflowen slår upp namnen, och torrkörningen fäller ett
namn som inte finns.

☠️ **Produkttypens kategori får inte saknas (2026-11-04).** Runda n328 kopplade en
uppresningsfåtölj till Möbler, Fåtöljer och Massage & Återhämtning men inte till
Uppresningsfåtöljer. Butikens brödsmula hamnade då under Skönhet & Hälsa, och ChatGPT:s audit
hittade det. Kategoristeget stoppar nu hela planen, redan i torrkörningen, när ett ord i
namnets huvudfras (texten före första *med*, *för*, *i*, *på*, *till*, *och* eller tankstreck)
är exakt namnet på en synlig underkategori i singular eller plural och kategorin saknas i
raden. "Uppresningsfåtölj" kräver Uppresningsfåtöljer; "fåtöljskydd" och "med pall" kräver
ingenting (`lib/polish/typkategori.ts`). Ska produkten medvetet inte ligga där skriver du
`kort ⇥ kategori ⇥ skäl` i `kategori-undantag.tsv`, och `bygg-skrivplan.py` lägger det i
planens `katUndantag`. Skälet står kvar i rundans katalog.

☠️ **Avdelningen, samlingen och sorten (runda S20, 2026-12-30).** Butikens brödsmula har tre
nivåer: "Möbler / Skrivbord / Höj- & sänkbara skrivbord". De 88 sortssidorna har egna regler i
`lib/polish/typregler.ts`, och spärren kräver både sorten och samlingen den hör till. Säger
felet att två kategorier saknas lägger du till båda. Skriv raden `Möbler + Skrivbord + Höj- &
sänkbara skrivbord`. Sortssidorna finns i Wix först när rundan är körd
(`docs/claude/51-kategoristrukturen.md`); till dess kräver spärren dem inte.

⚠️ **Sammansatta ord ser spärren inte, så de lägger du dit själv (2026-12-22).** Miniväxthus,
väggväxthus, tomatväxthus, plastväxthus, foliehus och drivhus ska ligga i Växthus. Är det en
tunnel eller ett foliehus med stålbågar och ingång i gaveln, eller en låg odlingstunnel, ska
den också ligga i Tunnelväxthus. Låga odlingstunnlar ligger bara i Tunnelväxthus. Dukar,
växthusplast, värmare och drivbänkar ligger bara i Växthus & Odling. Båda kategorierna finns
i Wix sedan 2026-12-23 (runda S18).

⚠️ **En byggvärmare på diesel hör inte till Dieselvärmare (2026-12-22).** Den sidan handlar om
värmare till garage, husbil och båt, med avgasrör och 12 eller 24 volt. En varmluftsvärmare för
verkstad och bygge, ofta 10 kW och uppåt, ligger i Värme, ventilation & AC. Heter den
"Dieselvärmare …" kräver spärren kategorin: undanta den med `katUndantag` och skriv skälet.

Sökordskategorin är den sida som rankar på huvudordet. **Dess text beskriver varutypen och
aldrig sortimentet** *(Leonard 2026-11-04: "Fixa kategoribeskrivningarna och skriv så det
inte kan bli fel igen")*: inga antal ("fyra av speglarna"), inga tak eller spann ("upp till
100 × 80 cm", "120 till 180 cm"), inga *alla*, *ingen*, *flera* eller *de flesta* om
produkterna, ingen enskild produkt med mått och inget "står i produktnamnet". Sortimentet
ändras vid varje runda och sidan cachas i sex timmar, så en räknad uppgift är fel någon gång
under dagen den publiceras. Fem sökordskategorier hann bli det den 2026-11-04. Spärren är
`lib/category-evergreen.test.ts` i butiken, som läser alla kategoritexter, och
`gate-kategori.py` i rundan, som har samma mönster (ändra bara båda tillsammans). Kategorier
som ännu bär sådana uppgifter står i `lib/category-evergreen-baseline.ts`, som bara kan
krympa, och rättas en i taget. Skriv aldrig en kategoritext ur minnet: avstäm exempel och
typer mot `/api/lista?k=kategori/<slug>`, och skriv "kontrollera åldern i beskrivningen"
hellre än "åldern står i beskrivningen".

En kategori som står i baslinjen påstår ännu saker om sina produkter. Läs dess facit
(`tools/polish-assets/runda-s*/<slug>-text.json`, fältet `facit`) och pröva varje *alla*,
*varje* och *ingen* mot den nya produkten. Bryter produkten ett påstående skriver du en rad i
`FLAGGADE.md` i stället för att koppla den.
