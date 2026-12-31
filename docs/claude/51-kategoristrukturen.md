# Kategoristrukturen: avdelning › samling › sort (2026-12-30)

Leonard 2026-12-30: "Dags att göra full audit på vår kategoristruktur om det går att göra den
bärttre och att alla produkter o deras brödsmulor är på rätt kategori". Runda S20,
`tools/polish-assets/runda-s20-kategoristruktur/`.

**Läget: Leonard sa ja 2026-12-30. Går ut natten till 2027-01-01.** Ingenting är ändrat i Wix eller butiken än.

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

Rättar du en enstaka vara räcker `kategori-bort.yml` (högst 30 rader).

## Kategorikollen

Workflowen "Kategorikoll" räknar vilka synliga varor som saknar kategorin som namnet pekar ut,
med samma regel som stoppar poleringen. Efter planen saknar 69 av 15 354 varor den, och alla är
medvetna undantag (pop-up-tält i Partytält, spännband till båttrailer, gravyrskruvstäd).

☠️ Till runda S20 hade motorn en kopia av butikens brödsmuleregel. Kopian byttes 2026-11-05,
men butikens PR 860 släpptes aldrig, så kollen mätte i två månader en regel som inte fanns.
Butikens regel bor nu bara i butiken (`lib/breadcrumb-category.ts`).
