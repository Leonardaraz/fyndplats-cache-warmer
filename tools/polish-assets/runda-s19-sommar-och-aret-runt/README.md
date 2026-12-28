# Runda S19: 22 egna sidor för sommaren och hela året (2026-12-27)

Punkt 3 och 4 i SEO-rapporten (Leonard 2026-12-27: "Gör 3,4,6,7,8,9"). Ämnen som folk
söker mycket på, där vi har tjugo varor eller fler men ingen egen sida.

**Läget: ute sedan natten till 2026-12-28.** Kategorierna skapades 02:01 UTC och butikens
PR 1003 mergades 02:02 (Leonards ja 2026-12-27). 27 av 27 texter är lästa på den riktiga
sidan.

## 1. Sidorna

| Sida | Avdelning | Sökningar i månaden (Keyword Planner, 2026-12-27) | Varor | I lager |
|---|---|---|--:|--:|
| Parasoller | Trädgård & Utemöbler | 27 100, maj 74 000 | 21 | 20 |
| Pergolor | Trädgård & Utemöbler | 27 100, maj 49 500 | 28 | 26 |
| Paviljonger | Trädgård & Utemöbler | 14 800, maj 40 500 | 85 | 80 |
| Partytält | Trädgård & Utemöbler | 18 100, juni 49 500 | 22 | 21 |
| Markiser | Trädgård & Utemöbler | 8 100, maj 18 100 | 25 | 19 |
| Insynsskydd | Trädgård & Utemöbler | 9 900, maj 22 200 | 34 | 33 |
| Hammockar | Trädgård & Utemöbler | 14 800, maj 40 500 | 45 | 43 |
| Hängmattor & hängstolar | Trädgård & Utemöbler | 9 900 och 8 100, juni 27 100 | 29 | 25 |
| Solsängar & solstolar | Trädgård & Utemöbler | 18 100 och 14 800, maj 60 500 | 46 | 43 |
| Studsmattor | Barn & Familj | 22 200, maj 60 500 | 35 | 21 |
| Gungställningar | Barn & Familj | 6 600, april 14 800 | 30 | 27 |
| Tält | Sport & Fritid | 18 100, juli 49 500 | 67 | 66 |
| Taktält | Sport & Fritid | 14 800 | 10 | 10 |
| Sminkbord | Möbler | 33 100, november 49 500 | 32 | 25 |
| Avlastningsbord & konsolbord | Möbler | 18 100 och 6 600 | 33 | 29 |
| Brevlådor & paketlådor | Bygg & Renovering | 14 800 | 23 | 23 |
| Ismaskiner | Kök & Husgeråd | 12 100, juni 22 200 | 25 | 24 |
| Klädställningar | Möbler | 9 900 | 30 | 28 |
| Färgsprutor | Bygg & Renovering | 6 600 | 36 | 36 |
| Diskhoar & diskbänkar | Bygg & Renovering | 6 600 och 2 900 | 35 | 35 |
| Gungstolar | Möbler | 5 400 | 45 | 40 |
| Hundtrappor & hundramper | Husdjur | 2 900 och 1 000 | 58 | 50 |

Tretton sommarsidor och nio som söks hela året. Sommarens ord vänder uppåt i mars, och en
ny sida behöver två till tre månader i Google. Därför nu och inte i april.

⚠️ **Vänta dig inte sida ett.** Septembersidorna låg på plats 11,5 till 35 efter tre
månader. Bromsen är domänens länkar (`docs/claude/32-domanens-lankar.md`).

Pergola och paviljong är två sidor: orden söks för sig och varorna är olika. Taktält fick
en egen sida bredvid Tält: ordet söks nästan lika ofta (14 800 mot 18 100).
Utan sida: kylboxar (de ligger redan samlade i Camping & kylboxar), basketkorgar
(Bollsport) och cykelvagnar (Hundvagnar och Bil & Cykel).

## 2. Wix (gjort 2026-12-28 02:01 UTC)

231 kategorier (209 + 22) och 779 av 794 kopplingar, inga fel. Femton varor hoppades över:
en annan chatt hade slagit ihop dem med andra varor samma dygn. Tolv av mottagarna fanns i
planen. Tre gör det inte och lämnades utanför: två brevlådor ligger på en sida som heter
nyckelinkast, och en skuggväv på en solskyddsduk.

```
cd tools/polish-assets/runda-s17-varens-kategorier
python3 -I bygg_skapa.py torrt  --korta --hoppa-dolda --runda ../runda-s19-sommar-och-aret-runt
python3 -I bygg_skapa.py skarpt --korta --hoppa-dolda --runda ../runda-s19-sommar-och-aret-runt
python3 -I bygg_skapa.py las    --korta --hoppa-dolda --runda ../runda-s19-sommar-och-aret-runt
```

- Kontrollsumma **3166093427**, 794 kopplingar, 784 varor.
- `--korta` är ny. Med 794 hela id:n blir koden för lång för ExecuteWixAPI, så planen bär
  de åtta första tecknen. De slås upp bland avdelningarnas varor, och kontrollsumman
  räknas på de hela id:na, så en krock stoppar körningen i stället för att koppla fel vara.
- `--hoppa-dolda` är ny. Samma eftermiddag som planen gjordes slog en annan chatt ihop
  färger, och fjorton varor doldes på en halvtimme. Dolda varor hoppas över och står i
  svaret, resten kopplas. Är de fler än var tjugonde stoppas allt. Kör `torrt` först och
  titta på `hoppade`: varan som tog emot färgen ska finnas i planen.
- ☠️ **En vara kan ligga bara i underkategorin.** Då saknas den i avdelningens egen lista,
  och så är det för 499 varor (läst 2026-12-27). Första torrkörningen mot Wix hade hoppat
  över nio varor som syns i butiken. Uppslagningen läser därför med
  `includeItemsFromSubcategories`. En vara som inte ligger någonstans hamnar i `okanda` i
  svaret från `las`: slå upp den på hela numret, den kan vara synlig.
- Torrkörd mot Wix 14:27 UTC 2026-12-27: alla namn och adresser lediga, 3 av 784 varor
  dolda, och de tre mottagarna finns i planen.
- ☠️ **Skapa kategorierna FÖRE butikens merge**, utanför synkfönstren (:12–:29 UTC var
  tredje timme och :45–:57 varje timme). Annars är menyns 22 länkar döda.
- Kopplingarna är additiva. Varorna ligger kvar i sina gamla kategorier, och inget namn
  ändras: Solskydd & Paviljonger och Garderober & klädställ heter som förut.
- Provat i minnet: `node prova_skapa.mjs . ../runda-s18-vaxthus` och
  `KORTA=1 node prova_skapa.mjs ../runda-s19-sommar-och-aret-runt` (sexton prov).
- Läst mot Wix 2026-12-27: 209 kategorier, inget av de 22 namnen är taget, femton
  avdelningar och inga två varor med samma åtta tecken.

☠️ **Polerspärren känner bara igen enordsnamn** (`lib/polish/typkategori.ts`). Parasoller,
Pergolor, Markiser, Tält och de andra enordsnamnen krävs av sig själva för nya varor. De
här måste läggas till för hand i kategoristeget: Hängmattor & hängstolar, Solsängar &
solstolar, Avlastningsbord & konsolbord, Brevlådor & paketlådor, Diskhoar & diskbänkar och
Hundtrappor & hundramper. VEVOR-importen (`lib/vevor/kategorier.ts`) lägger fortfarande
nya varor i de gamla, breda kategorierna.

## 3. Texterna

22 nya sidor och fem omskrivna (`*-text.json`), alla RENT genom
`tools/polish-gates/gate-kategori.py`. `facit` i varje fil säger vilken produkttext eller
källa som bär påståendet. Bygglovsreglerna är lästa hos Boverket och tältreglerna hos
Naturvårdsverket samma dag.

Före mergen prövades påståendena mot alla 784 varusidor, och åtta texter skärptes: akryl
och spärr står på de flesta varor men inte alla, isen tar sex till tjugo minuter, och
bygglovsreglerna fick med höjden och gränsen på 45 kvadratmeter tillsammans. Skriv "de
flesta" så fort en enda vara avviker, och räkna i stället för att minnas.

De breda sidorna hade orden i titeln. Nu släpper de dem, så att två sidor inte tävlar:

- Helt ny text: Solskydd & Paviljonger, Utelek & Spel, Kalas & Fest, Färg & tapet och Lek &
  Tillbehör för husdjur.
- Ny titel, och en mening som visar vidare: tretton sidor till (`byten.json`, 46 byten).
  Sju avdelningstexter räknar upp de nya sidorna.
- Ett prov i butiken (`lib/category-seo.test.ts`) vaktar att varje huvudord står i exakt en
  titel. 36 ord är nya där.

## 4. Butiken (`headless-site`)

```
python3 infoga.py <butiken> <de 22 sluggarna> --runda ../runda-s19-sommar-och-aret-runt --ersatt <de fem>
python3 byten.py  <butiken> --runda ../runda-s19-sommar-och-aret-runt
node --experimental-strip-types --no-warnings jamfor.mts <butiken> "$PWD/../runda-s19-sommar-och-aret-runt"
```

Meny (ny rubrik Sol & skugga), `/butik`, bilder utan text, filter, Googles kategori,
länkar från tretton blogginlägg. `/butik` och startsidan saknade två avdelningar, Bygg &
Renovering och Företag & Proffs; de är med nu.

I samma utkast ligger punkt 6 till 9: bildraden på prov (`lib/seo/item-list.ts`), de lättare
avdelningssidorna (`lib/slutsalda-lankar.ts`), omslagen (`lib/blogg-amnen.ts`) och de gamla
adresserna (`next.config.ts`).

## 5. Småfelen i Wix (gjort 2026-12-28 02:03 UTC, 23 av 23)

`smafel.json`: vanliga frågor på 13 växthus, fyra titlar och fyra beskrivningar som två
varor delade, och två paviljongtak som hette exakt likadant fast det lilla taket är 90 × 90
på det ena och 86 × 86 cm på det andra.

```
node prova_smafel.mjs            # fyra prov mot en låtsad Wix
node bygg_smafel.mjs torrt       # klistra in i ExecuteWixAPI, skriver ingenting
node bygg_smafel.mjs skarpt      # efter Leonards ja
```

## 6. Mät efter mergen

1. `python3 livekoll.py --runda ../runda-s19-sommar-och-aret-runt`: 27 av 27 rätt
   (02:20 UTC 2026-12-28).
2. Menyn, `/butik` och brödsmulan på en vara ur varje ny sida. ☠️ Startsidan byggdes med
   den sparade menyn från före kategorierna och hade 189 länkar när alla andra sidor hade
   211. Den rättar sig själv: sidan byggs om en gång i timmen.
3. Googles bildrad: Search Console, Förbättringar, "Produktutdrag". Ger den inget på åtta
   veckor töms listan `BILDRAD_PA_PROV`.
4. Search Console i mars: plats och visningar för orden i tabellen.
