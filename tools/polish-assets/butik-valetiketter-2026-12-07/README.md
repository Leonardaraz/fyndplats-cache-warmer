# Butiken: valetiketter med bokstavsmått i tum (order 10383, 2026-12-07)

Patch mot `headless-site` (bas `ec73a795b`), nu också **PR #959** (draft, gren
`claude/butik-valetiketter`, 2026-12-07). En merge till `headless-site` deployar
butiken och tömmer dess ISR-cache, och nattens deploy (en per dag) gick redan
2026-12-07 03:38 UTC. PR:en ska mergas i nästa nattliga butiksdeploy, inte i
dagtid.

## Felet

Trädgårdsspaljén (`165fce9c`, "Bitar - Storlek") har sju val som VEVOR skriver
med bokstavsprefix i tum:

```
1 st - H60 x B15 tum     2 st - H60 x B15 tum     2 st - H71 x B20 tum
2 st - H87 x B20 tum     4 st - H71 x B20 tum     4 st - H87 x B20 tum
6 st - H71 x B20 tum
```

Butiken visade `38 cm` på två av dem och `51 cm` på de andra fem, alltså samma
text för förpackningar som kostar 649 till 1 419 kr. Leonard såg det på order
10383 (kunden köpte "4 st - H71 x B20 tum", 1 029 kr) och skrev att sidan såg
rörig ut. Två led i butiken gav felet, och båda måste rättas:

1. `appendCmToInch` (`lib/option-i18n.ts`) hoppar över dimensioner, men vakten
   letar efter `siffra x siffra`. I `H71 x B20` står en bokstav emellan, så
   vakten slog inte till, och bara det SISTA måttet (`B20`) fick en cm-siffra:
   `4 st - H71 x B20 tum (51 cm)`.
2. `utanTum` (`lib/variant-lage.ts`) antar att allt före ordet `tum` är
   tum-måttet och kastar bort det. `4 st - H71 x B20 tum (51 cm)` blev `51 cm`.
   Samma fel gäller varje val med text före ett enda tum-mått (`4 st - 20 tum`
   blev `51 cm`, `Svart 20 tum` blev `51 cm`).

## Ändringen

- `appendCmToInch`: ett mått där minst ett tal bär en versal framför sig
  (`H71 x B20`, `L22 x B22 x H14`, `B16,93 x D15,75 x H44,49`) eller står inom
  parentes (`(15-16) x 40`) konverteras helt: `4 st - H71 x B20 tum` blir
  `4 st · H180 × B51 cm`. Texten före och efter följer med. Vanliga `NxN`-mått
  utan bokstav rörs inte, som förut.
- `utanTum`: texten före tum-måttet följer med i stället för att kastas
  (`4 st - 20 tum (51 cm)` blir `4 st · 51 cm`). Ett rent tum-mått, också ett
  intervall (`62-65 tum`), visas som förut.
- Ingen lookbehind i någon av filerna: `variant-lage.ts` går också till
  webbläsare, och iOS före 16.4 saknar den. Måttets början hittas i stället med
  en token-gräns i mönstret.

Spaljéns sju val blir sju olika: `1 st · H152 × B38 cm`, `2 st · H152 × B38 cm`,
`2 st · H180 × B51 cm`, `2 st · H221 × B51 cm`, `4 st · H180 × B51 cm`,
`4 st · H221 × B51 cm`, `6 st · H180 × B51 cm`. (87 tum är 220,98 cm och
avrundas till 221; sidans titel säger 220.)

Samma två funktioner bygger valnamnen i varukorgsraden, Google-flödet
(`variantOptioner`) och kontaktformuläret, så de följer med.

## Omfattning (skanning 2026-12-07)

Alla 19 192 produkter i Wix (9 480 synliga) lästes med `products/query`, och
varje valnamn kördes genom gammal och ny kod. Etiketten ändras på bara sex
produkter, och två av dem är synliga:

| Produkt | Synlig | Val | Gammal etikett | Ny etikett |
| :-- | :-: | :-- | :-- | :-- |
| `165fce9c` trädgårdsspaljén | ja | `4 st - H71 x B20 tum` (sju val) | `51 cm` (sju val, fem lika) | `4 st · H180 × B51 cm` |
| `e4aec6ef` trädgårdsbänken | ja | `Metall 50 tum` och `Trä 50 tum` | `127 cm` för båda | `Metall · 127 cm`, `Trä · 127 cm` |
| `16690330` motorsågen | nej | `25cc-12 tum` | `30 cm` | `25cc · 30 cm` |
| `956e8d39` gräståket | nej | `(15-16) x 40 tum` | `102 cm` | `(38-41) × 102 cm` |
| `76dbbfba` eldstadsvärmeavvisaren | nej | `Rotunditet-20 tum` | `51 cm` | `Rotunditet · 51 cm` |
| `dca535bd` skumpanelerna | nej | `L12 x B12 x H2 tum` | `5 cm` | `L30 × B30 × H5 cm` |

Felet är alltså smalt: en sida med sju val som blev fem lika, en bänk med två
lika, och fyra utkast som inte syns än. Allt annat ger exakt samma etikett som
förut.

## Varför inte en dataändring

Ett valnamn går inte att döpa om i Wix efteråt (`docs/polish/varianter.md`,
*Döpa om variantalternativ i efterhand*). Omdöpningen kräver att optionen byggs
om, och då byter varianterna id, lagerposterna försvinner och mappningen måste
pekas om. På en publicerad VEVOR-sida med en betald order (10383) vore det en
risk för en visningsfel som koden rättar för alla sidor på en gång.

## Prövat

- `lib/variant-lage.test.ts` 17 av 17 (2 nya) och nya `lib/option-i18n.test.ts`
  10 av 10 (bland dem spaljéns sju val, bänkens sex och utkastens mönster).
- Gammal mot ny kod på 43 handskrivna etiketter: 17 ändrade, alla förbättringar
  (bokstavsmåtten, texten före ett tum-mått, `in` som enhet), 26 lika, ingen
  försämring (`62 tum`, `62-65 tum`, `18x12 tum`, `4 in 1`, `Tumme`,
  `Sand-1P-20D`, garagehyllans namn och `31.5 tum ( 800mm )` ger samma som
  förut).
- Butikens hela svit (`lib/**/*.test.ts`): 4 018 av 4 026. De åtta som faller
  är `MODULE_NOT_FOUND` (`sharp`, `next`, `@vercel/functions`,
  `@stripe/stripe-js`), eftersom provkatalogen saknar `npm install`. Inget av
  dem rör valnamn.
- Patchen tillämpas rent mot `ec73a795b` (`git apply --check`), och de två
  testfilerna ger 27 av 27 på en ren utcheckning efter `git apply`.

## Så tillämpas den

```
git checkout -b <gren> origin/headless-site
git apply tools/polish-assets/butik-valetiketter-2026-12-07/butik-valetiketter.patch
node --test --experimental-strip-types --no-warnings lib/variant-lage.test.ts lib/option-i18n.test.ts
```

Efter deployen: öppna spaljén (`/produkt/tradgardsspalje-klattervaxter-svart-stal-tre-hojder-1-till-6-delar`)
och kontrollera att väljaren visar sju olika val.
