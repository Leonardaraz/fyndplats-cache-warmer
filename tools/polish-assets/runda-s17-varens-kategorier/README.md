# Runda S17: Vårens kategorier (2026-12-22)

Klaffbord, Fotbollsmål och Rutschkanor får egna sidor (Leonards ja till punkt 3
i planen för bättre placeringar, 2026-12-22). Dieselvärmare var ett extra förslag,
eftersom köpguiden saknade en samlad sida att länka till. Leonard sade ja till alla
fyra samma kväll.

**Läget: ute.** Kategorierna skapades i Wix 2026-12-23 kl. 01:59 UTC och butiken
mergades 02:01 UTC (#987, `7e3ee40a`).

## 1. Varför de här fyra

| Sida | Sökningar i månaden (Keyword Planner, 2026-12-22) | Varor | I lager | Under |
|---|---|--:|--:|---|
| Klaffbord | 8 100. Slagbord 2 900 | 23 | 23 | Möbler |
| Fotbollsmål | 8 100, i april 14 800, i maj och juni 18 100 | 20 | 16 | Sport & Fritid |
| Rutschkanor | 9 900, i mars 12 100, i april och maj 14 800 | 34 | 33 | Barn & Familj |
| Dieselvärmare | 9 900, i januari och februari 27 100 | 47 | 41 | Bil & Garage |

I dag landar "klaffbord" på fem olika produktsidor omkring plats 30. Regeln att
lägga ett mindre sökord på en smal kategori står i
`docs/claude/31-langsvansen.md`.

⚠️ **Vänta dig inte sida ett.** De fem sidorna från september (runda S14) låg
22 november till 19 december på plats 11,5, 22,8, 29,0, 34,6 och 35,0. Sidorna gör
det lättare för kunden att hitta och ger bloggen något att länka till. Bromsen är
domänens länkar (`docs/claude/32-domanens-lankar.md`).

## 2. Wix (gjort 2026-12-23)

Alla 124 kopplingar gick igenom utan fel. Läst tillbaka i ett eget anrop:
kontrollsumman stämmer, 207 kategorier, alla fyra synliga under rätt avdelning, och
varje vara bär sin nya kategori (23, 20, 34 och 47).

`koppling.json` är planen, med kontrollsumman **595306171** (alla fyra) eller
**3571801323** (utan Dieselvärmare). `bygg_skapa.py` gör den till ett anrop:

```
python3 -I bygg_skapa.py torrt     # bara vakterna
python3 -I bygg_skapa.py skarpt    # skapar och kopplar
python3 -I bygg_skapa.py las       # läser tillbaka, eget anrop
```

- ☠️ **Kategorierna skapas FÖRE butikens merge.** Menyn och bloggen länkar till
  dem, och butiken svarar 404 på en kategori som inte finns i Wix. Från det att de skapas tills bygget är ute ligger de under
  "Mer" i menyn med den allmänna texten.
- Kör utanför synkfönstren: :12–:29 UTC var tredje timme och :45–:57 varje timme.
- Skriptet är provat mot en påhittad butik (`node prova_skapa.mjs`, utan nät). Alla sex felfallen stoppar innan något
  skrivs (namnet upptaget av en dold kategori, adressen upptagen, avdelningen dold,
  en vara dold, borta eller av fel sort), och en andra körning stoppas.
- Läst i Wix 2026-12-22: 203 kategorier, 186 synliga. Inget av de fyra namnen finns,
  inte heller bland de 17 dolda. Avdelningarna finns och är synliga. Alla 124
  varorna finns och är synliga.
- **Kopplingarna är additiva.** Varorna ligger kvar i sina gamla kategorier.
- Inte med, med flit: tre köksöar, ett barbord, ett festbord och ett väggskrivbord
  (inte klaffbord), rebounders (kvar i Bollsport), hoppborgar och skumklossar
  (inte rutschkanor), och byggvärmaren "Dieselvärmare 50 kW med termostat och hjul",
  som publicerades samma kväll. Den värmer verkstäder och byggen och ligger i Värme,
  ventilation & AC. Sidans råd om avgasrör och 12 eller 24 volt gäller inte den.

Nya varor hamnar rätt av sig själva: `lib/polish/typkategori.ts` läser trädet ur
Wix, och alla fyra namnen går att känna igen i ett produktnamn utan kodändring.

## 3. Texterna

`*-text.json`, alla RENT genom `tools/polish-gates/gate-kategori.py`:

| | titel | beskrivning | intro | frågor |
|---|--:|--:|--:|--:|
| klaffbord | 42 | 155 | 186 ord | 5 |
| fotbollsmal | 43 | 155 | 162 ord | 5 |
| rutschkanor | 41 | 149 | 150 ord | 4 |
| dieselvarmare | 41 | 154 | 197 ord | 4 |

Inget i texterna beror på vilka varor som råkar ligga i kategorin: inga antal, inga
priser, inga superlativ.

## 4. Butiken (`headless-site`)

`infoga.py` lägger in texterna, `byten.py` ändrar grannsidorna och `jamfor.mts`
jämför mot källan (0 avvikelser 2026-12-22).

| fil | ändring |
|---|---|
| `lib/category-seo.ts`, `lib/category-content.ts` | fyra nya sidor. Matbord & stolar, Bollsport och Utelek & Spel har släppt orden till dem |
| `lib/category-groups.ts` | på `/butik`, och bild i sidhuvudet |
| `lib/meny-grupper.ts`, `lib/meny-bild-val.ts` | rubrik och bild i menyn |
| `lib/spec-config.ts` | filter |
| `app/feed/google.xml/route.ts`, `lib/feed/djupare-kategori.ts` | Googles kategori: 4355, 1113, 2867 och 2805 |
| `content/blog/` | länkar från dieselguiden, leksaksguiden, förvaringsinlägget och fyndkalendern |
| `lib/varens-kategorier.test.ts` | räknar upp alla ställen en ny kategori ska stå på |

Varornas kategori hos Google, mätt i det skarpa flödet 2026-12-23 02:09 UTC, efter
butikens bygge:

| sida | varor | Googles kategori |
|---|--:|---|
| Klaffbord | 23 | 21 bär 4355, en 453 och en 6347 |
| Fotbollsmål | 20 | alla bär 1113 |
| Rutschkanor | 34 | 26 bär 2867, fyra 6271, två 729, en 3172 och en 6270 |
| Dieselvärmare | 47 | 39 bär 2805 och åtta 1626 |

Åtta av 124 bytte kategori: sju från Dieselvärmare och en rutschkana.

☠️ **Planen räknade med 20, och femton av dem låg i Dieselvärmare. Den räknade fel.**
Flödet tar varans FÖRSTA underkategori i Wix ordning, inte den smalaste
(`taxonomyFor` i `app/feed/google.xml/route.ts`). Åtta varor, tre värmare och fem
tillbehör, har Värme, ventilation & AC före Dieselvärmare i listan (läst i Wix samma
natt) och ligger därför kvar bland hushållsapparaterna.
Ordningen kommer från Wix och går inte att styra. Kunden märker inget, men de åtta
rättas först när flödet väljer underkategori som brödsmulan gör
(`lib/breadcrumb-category.ts`).

## 5. Mät efter mergen

1. `python3 livekoll.py`: titel, beskrivning, texter och frågor på de fyra sidorna.
2. Menyn: Klaffbord under Matplats, Fotbollsmål under Spel & bollsport, Rutschkanor
   under Barnrum & utelek, Dieselvärmare under Släp & husbil.
3. Google-flödet: tabellen i avsnitt 4. Räkna varje vara, inte en av varje sort.
4. Pinterest: 120 varor bär nu en av de sex nya underkategorierna (S17 och S18) som
   produkttyp, och en ny underkategori ligger inte i någon av de 13 produktgrupperna
   förrän den läggs till för hand. Inte gjort: grupperna syns inte utåt, och det finns
   inget annonskonto.
5. Search Console i mitten av februari: plats och visningar för *klaffbord*,
   *slagbord*, *dieselvärmare*, *rutschkana* och *fotbollsmål*.
