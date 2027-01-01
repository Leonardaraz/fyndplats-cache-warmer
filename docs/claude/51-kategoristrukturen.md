# Kategoristrukturen: avdelning › samling › sort (2026-12-30)

Leonard 2026-12-30: "Dags att göra full audit på vår kategoristruktur om det går att göra den
bärttre och att alla produkter o deras brödsmulor är på rätt kategori". Runda S20,
`tools/polish-assets/runda-s20-kategoristruktur/`.

**Ute sedan 2026-12-31 04:31 UTC** (motorns PR 1009, butikens PR 1008). Leonard sa ja den 30
december och 05:05 svensk tid den 31: "allt mergas nu kategorierna också".

| Steg | UTC | Resultat |
|---|---|---|
| Planen omräknad | 04:09 | 15 434 varor, 3 398 berörs. Tio länkar till och sex bort mer än dagen före, för nya varor |
| `skapa` | 04:15–04:17 | 89 av 89 kategorier finns och syns |
| `till` | 04:18–04:21 | 3 815 av 3 815 länkar |
| Butikens deploy | 04:27–04:31 | Alla 89 sidor lästa på www: 200, rätt rubrik, egen titel, text, frågor och kort |
| `bort` | 04:31–04:34 | 1 675 av 1 675 länkar |
| `dolj` | 04:34–04:36 | Verktyg & Hemmafix och Bil & Cykel |
| Google-flödet läst | 05:41 | 19 145 rader före och efter, inga id:n borta, ingen rad utan kategori. 134 varor fick en Google-kategori som var fel eller för grov; de rättas i PR 1011 |

- ☠️ **Förhandsbygget går inte att granska om det byggdes före `skapa`.** Varje driftsättning har
  sin egen kopia av varukatalogen. De nya sidorna svarade 307 till /butik i förhandsvisningen,
  för dess kopia var äldre än kategorierna. Bygg lokalt efter `till`, eller läs www efter deployen:
  där byggs kopian om.
- Butikens bygge tar tre och en halv minut i stället för tretton. Prissidorna räknas en gång per
  katalog (`lib/per-katalog.ts` på `headless-site`).

## Så hänger det ihop

Wix har två nivåer: avdelning och underkategori. Butiken visar tre, utan att någon adress
ändras:

- **Avdelning** (Möbler) och **underkategori** ligger i Wix.
- En **samling** är en underkategori som blandar sorter (Skrivbord, Belysning, Handverktyg).
- En **sort** är en underkategori för en enda sorts vara (Höj- & sänkbara skrivbord). Den ligger
  direkt under avdelningen i Wix. Vilken samling den hör till står bara i butikens kod
  (headless-site `lib/typsidor.ts`: `TYPSIDOR`, `MODER` och `SAMLINGAR`).

En sort kan höra till flera samlingar (`aven` i samma fil). En rullpall ligger i Pallar och en
ritstol i Kontorsstolar, och båda är Arbetsstolar & sadelstolar. Varans brödsmula visar den
samling varan ligger i.

En vara ligger i avdelningen, i samlingen och i sorten. Brödsmulan blir då
"Möbler / Skrivbord / Höj- & sänkbara skrivbord". Ligger varan bara i sorten hoppas samlingen
över.

Mätt på alla 15 354 varor den 30 december: 756 varor låg i minst en kategori de inte hör
hemma i, och samma sorts vara låg på upp till sex ställen (bordsben, spännband). Två sidor
blandade allt möjligt: Verktyg & Hemmafix är upplöst, och Bil & Cykel heter Cyklar &
cykeltillbehör. De gamla adresserna leder vidare.

☠️ **De gamla sidorna får inte tappa.** Varorna ligger kvar i sin samling när sorten får en
egen sida. Räkna länkarna från varornas brödsmulor före och efter för varje sida som får klick
från Google, och ge sorten en samling när en sådan sida annars tappar. Så fick Sittbänkar &
förvaringsbänkar samlingen Sittpuffar & fotpallar (82 länkar hade annars blivit 48), och sju
sorter till fick en samling när räkningen gjordes om mot fyra månaders klick.

Sorterna har ingen egen prissida (/under-1000-kr/barstolar leder till /kategori/barstolar).
66 av de 88 hade annars fått en sida till med nästan samma varor, som tävlat om samma ord. De
äldre kategoriernas prissidor är kvar (`harPrissida` i butikens `lib/typsidor.ts`).

Verktyg & Hemmafix och Bil & Cykel ligger kvar som dolda i Wix. En polerplan som ändå pekar dit
stoppas i torrkörningen, med besked om vart varan ska (`UPPLOSTA` i `lib/polish/typregler.ts`).

## En ny sortssida: så gör du

1. Regeln i `lib/polish/typregler.ts` (motorn) med ett riktigt varunamn i provet. Den fyller
   sidan, och den stoppar poleringen av en ny vara som saknar sidan.
2. Raden i butikens `lib/typsidor.ts`, texten i `category-seo.ts` och `category-content.ts`,
   en plats i `lib/meny-grupper.ts` (i samma lista som sin samling), bilden i
   `lib/meny-bild-val.ts` och filtren i `lib/spec-config.ts`. Proven säger vad som saknas.
3. Planen i `tools/polish-assets/<runda>/flytt.json`, som i runda S20.
4. Wix före butikens deploy (stegen `skapa` och `till`), annars svarar sidan 404 tills någon
   kör dem.

## Flyttverktyget

`lib/polish/kategori-flytt.ts`, rutten `/api/admin/kategori-flytt` och workflowen "Kategori —
flytta varor i en runda". Det skapar kategorier och flyttar tusentals varor, i ordningen
skapa, till, [butikens deploy], bort, dolj. Varje steg körs torrt, skarpt med torrkörningens
antal och läses tillbaka. `tillbaka` kör samma plan baklänges och ger exakt det gamla läget.
Hela rundan är provad åt båda hållen mot en låtsas-Wix med alla 15 354 riktiga varor.

☠️ Räkna om planen samma natt. Andra chattar publicerar och slår ihop varor varje dag. Fler
än två procent försvunna varor stoppar körningen.

☠️ **Flytta FÖRE butikens deploy när inga sidor är nya.** Bygget läser varulistan en gång, och
kategorisidorna, menyn och flödena lever på den kopian tills den är en timme gammal
(`lib/katalog-alder.ts` i butiken). Den 1 januari 2027 byggdes butiken 02:04 UTC och flytten skrevs
02:06–02:10. Varusidornas brödsmula stämde direkt. Kategorilistorna bytte först efter en timme,
och de som då byggdes om på en server med den gamla listan i minnet först ett varv till. Googles
flöde byggdes om 02:37 ur samma kopia och fick det nya i nästa varv, 04:37. Läst 04:10 och 04:40:
alla 126 nya platser på kategorisidorna syns, de 54 borttagna är borta, och ingen vara visar sin
gamla kategori i flödet. Med flytten först hade allt stämt när sidorna kom ut. Ordningen skapa,
till, [deploy], bort gäller bara när en ny sida behövs.

Rättar du en enstaka vara räcker `kategori-bort.yml` (högst 30 rader).

## Kategorikollen

Workflowen "Kategorikoll" räknar vilka synliga varor som saknar kategorin som namnet pekar ut,
med samma regel som stoppar poleringen. Efter planen saknar 69 av 15 354 varor den, och alla är
medvetna undantag (pop-up-tält i Partytält, spännband till båttrailer, gravyrskruvstäd).

### ☠️ Kollen såg bara två slag av kategorier (2026-12-31)

Leonard samma dag, om menyn: "Gör audit att det inte finns andra sånna buggar hur kunde du missa
det där". Efter runda S20 skrev jag att alla varor var genomgångna. 129 låg ändå fel: två
domkrafter under Cyklar, en kaffeurna under glassmaskiner, träningsskor under arbetskläder,
dieselpumpar som bara stod i verkstadsutrustning.

- **Orsaken.** Spärren kände igen kategorier med ett enda ord i namnet (Vinschar) och de 88
  sorterna från S20 (`typregler.ts`). Ungefär hundra äldre kategorier med flera ord ("Domkrafter
  & billyftar", "Takräcken & lastbärare") hade ingen regel alls. En vara i dem kunde ligga var som
  helst utan att något sa ifrån, och kollen rapporterade 69 undantag som om det vore allt.
- **Rättelsen.** `lib/polish/namnregler.ts` har en regel för varje äldre kategori där namnet säkert
  avgör. Orden är mätta mot alla 15 354 varunamn: ett ord som bara ofta stämmer står inte där.
  Med de reglerna saknar 170 varor sin kategori före runda S21 och 69 efter, samma medvetna
  undantag som förut.
- **Så hittades resten.** Reglerna fångar inte allt. Två prov till: varans närmaste grannar (varorna
  med mest lika namn ligger i en annan kategori) och huvudordet som är ensamt i sin kategori.
- **En kategori utan regel är inte kontrollerad.** Skriv aldrig "alla varor är genomgångna" ur en
  koll utan att ha räknat vilka kategorier den faktiskt prövar.

Flytten är runda S21 (`tools/polish-assets/runda-s21-fel-hylla`): 129 varor, inga nya sidor.
Körd 2027-01-01 kl. 03:06–03:10 svensk tid: 189 länkar till, 82 bort, 0 fel. Hela butiken lästes
före och efter: 129 av 129 ligger rätt, ingen annan vara är ändrad och ingen saknar kategori.

Kollen efteråt: 70 varor. 69 är undantagen ovan och en är ny, en fatpump med handvev som
publicerades den 30 december under Verkstadsutrustning och borde stå under Pumpar som de fem
andra. Den kom till efter listan, så den är inte flyttad. **Kör kollen efter varje
publiceringsrunda**, inte bara efter en flytt.

### ☠️ Fyra varor låg bara i avdelningen, och kollen såg dem inte (2027-01-01)

Fyra linjära ställdon låg i Verktyg & Maskiner utan underkategori. De syntes i avdelningens lista
men på ingen underkategorisida, och brödsmulan blev två steg. Kollen räknade bara varor vars namn
pekar ut en kategori, och ingen regel nämnde ställdon. Jag skrev samma natt att ingen vara saknar
kategori. Det stämde för kategorier, inte för underkategorier.

- **Poleringen stoppar det nu.** 67 av 4 487 varor i planerna har publicerats med bara en
  avdelning. Kategoristeget skriver ingenting förrän planen har en synlig underkategori, eller
  avdelningen är undantagen i `katUndantag` med ett skäl (`saknarUnderkategori` i
  `lib/polish/typkategori.ts`).
- **Kollen räknar dem.** `utanUnderkategori` i svaret ska vara 0. Det kräver ingen regel per sort,
  så det fångar också sorter som ingen har tänkt på.
- Ställdon har fått en egen regel (El & installation).

De fyra och fatpumpen ovan flyttas i `tools/polish-assets/runda-s22-utan-underkategori`.

☠️ Till runda S20 hade motorn en kopia av butikens brödsmuleregel. Kopian byttes 2026-11-05,
men butikens PR 860 släpptes aldrig, så kollen mätte i två månader en regel som inte fanns.
Butikens regel bor nu bara i butiken (`lib/breadcrumb-category.ts`).
