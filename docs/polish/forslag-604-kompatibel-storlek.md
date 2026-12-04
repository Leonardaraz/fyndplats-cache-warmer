# Förslag till fråga 604: en rad som heter *Kompatibel knappstorlek* är en storleksrad

*(Claude, 2026-12-04, runda vevor-626 och 627. **Applicerad 2026-12-04 20:35 UTC** som en egen liten PR (#952, merge-commit `009f21aa6`),
eftersom Leonard sa samma dag att en deploy är okej när den inte nollar hemsidans cache. Patchen ändrar `lib/vevor/axelklass.ts`.
Fråga 604 står i `tools/polish-gates/FLAGGADE-VEVOR.md`, blocken för runda 626 och 627, och ligger kvar där som historik.)*

## Problemet

`vevor-sammanslagning.yml` stoppar en sammanslagning med `hinder: funktion_skiljer:<etikett>` när två artiklar har en
specifikationsrad med samma etikett och olika värden, och etiketten räknas som en funktion (`arFunktionsrad` i
`lib/vevor/axelklass.ts`). Regexen `FUNKTION` har ordet `kompatib`, så **en rad som bara skriver vilken knappstorlek maskinen
gör** räknas som funktion. Planen för den gröna plastlinjen (körning 47369591663, 2026-12-04 15:52:15) slutade med
`funktion_skiljer:Kompatibel knappstorlek`, och tre av de fyra återstående knappmaskinslinjerna har samma sorts rad (listan är inte uttömmande):

| Linje | Etikett i specifikationen | Värden | Utkast |
|---|---|---|---|
| Den gröna plastlinjen | *Kompatibel knappstorlek* | 25 mm, 32 mm, 2,28 tum / 58 mm | `ba5a1555`, `a204f689`, `dd5ac0a6` (och `98600783` med fyra olika foton) |
| Snabbbytesmaskinerna | *Kompatibel märkesform* | Φ25 rund, Φ32 rund, Φ58 rund, Φ75 rund | `b746e356`, `37f4df86`, `33c684e1`, `1fd4ae2c`, `f4e8b5db` |
| Uppsättningarna av samma maskin | *Kompatibel märkesform* och *Kompatibla knappstorlekar* | Φ32 + Φ58, Φ58 + Φ75, … | `220cbece`, `17f78e26`, `7259b7e5`, `2ae1cf98`, `c689fe83`, `96d02f12`, `bee50f5e` |

Raderna skiljer bara i storlek, och storlek är en tillåten axel (familjeregeln, 2026-10-30).

## Ändringen

I `FUNKTION` ersätts `kompatib` med `kompatib(?!(?:el|elt|la|le)?\s+(?:knapp|märkes)?(?:storlek(?:ar)?|mått|form|diameter))`: ordet
räknas som funktion utom när det följs direkt av en storleksuppgift (*knappstorlek*, *märkesform*, *storlek*, *mått*, *form* eller
*diameter*). Allt annat med *kompatibel* är oförändrat funktion (*Kompatibel modell*, *Kompatibla fordon*, *Kompatibel med*,
*Kompatibelt batteri*, *Kompatibel storlek på fordon*). Patchen (`docs/polish/forslag-604-kompatibel-storlek.patch`, 48 rader)
lägger också till tester i `lib/vevor/axelklass.test.ts`.

Provat först med Node 22 mot den oförändrade filen och därefter med vitest (se *Provat med vitest* nedan):

| Etikett | Före | Efter |
|---|---|---|
| Kompatibel knappstorlek | funktion | **inte funktion** |
| Kompatibel märkesform | funktion | **inte funktion** |
| Kompatibla knappstorlekar | funktion | **inte funktion** |
| Kompatibel modell | funktion | funktion |
| Kompatibla fordon | funktion | funktion |
| Kompatibel med | funktion | funktion |
| Kompatibelt batteri | funktion | funktion |
| Kompatibel storlek på fordon | funktion | funktion |
| Effekt | funktion | funktion |

## Provat med vitest (2026-12-04, runda vevor-628)

Körd i en scratch-installation (`vitest@2.1.8`, en git-worktree på main med patchen applicerad, `vitest run lib/vevor`):
**562 av 562 tester passerar med patchen** (553 före och 9 nya: de tre etiketter som släpps och de sex som förblir funktion).
27 av 29 testfiler laddas. De två som inte gör det (`spec-ratta.test.ts` och `spec-ratta-sparr.test.ts`) saknar `@anthropic-ai/sdk` i
scratch-installationen och ger samma fel före och efter patchen, så patchen påverkar dem inte.

**Med verkliga specifikationsrader** ur utkastens avläsningar och den riktiga `funktionSomSkiljer` i `lib/vevor/sammanslagning.ts`:
utan patchen ger alla tre paren i den gröna linjen (`ba5a1555` och `a204f689`, `ba5a1555` och `dd5ac0a6`, `a204f689` och `dd5ac0a6`)
`Kompatibel knappstorlek` i båda riktningarna, och `98600783` mot `ba5a1555` likaså. Med patchen ger alla fyra paren en tom lista. De
nitton andra paren som provades (flerstorleksmaskinerna `220cbece`, `2ae1cf98`, `7259b7e5`, `c689fe83` och `17f78e26` sinsemellan och ett
urval blandade par) gav en tom lista redan före patchen och ändras inte. Snabbbytesmaskinerna (`b746e356` med flera) och de färgade
utkasten lästes inte in här och är inte provade. Efter ett ja återstår att köra `plan` på main, eftersom andra hinder
(`familjeregeln_*`, `sku_upptagen` med flera) inte går att prova utanför servern.

## Vad den påverkar

`arFunktionsrad` används på två ställen: sammanslagningen (`lib/vevor/sammanslagning.ts`, `funktionSomSkiljer`) och
familjeregelns plan för importerade utkast (`lib/vevor/familj.ts`, rad 547). Efter ändringen kan alltså också importen
behandla en familj med olika *Kompatibel knappstorlek* som en storleksfamilj, vilket är vad familjeregeln säger. Kör
`pnpm vitest run lib/vevor` före merge.

## Så görs det

1. Leonard svarar ja på fråga 604.
2. `git apply docs/polish/forslag-604-kompatibel-storlek.patch`, kör testerna och merga till main i en deploy tillsammans med dagens
   andra ändringar (`docs/claude/01-bunta-ihop-deploys.md`). Workflowen läser koden på main, så en ändring på en gren hjälper inte.
3. Kör `vevor-sammanslagning.yml` i läget `plan` för varje linje ovan (se *Syskon som återstår* i runda 627). Planen visar annars
   en rad som fortfarande räknas som funktion.

## Utfall (2026-12-04, runda vevor-631)

Merge-commiten fick sitt produktionsbygge för motorn 20:37, och butiksprojektets bygge hoppades över av `ignoreCommand`
(*Canceled by Ignored Build Step*). Sex butikssidor mättes före och efter (20:30 och 20:39 UTC): samma `date`-stämpel på alla sex och
åldrar som växte med de gångna sekunderna, ingen MISS, alltså ingen nollad cache. `plan` på servern för den gröna plastlinjen gick
igenom direkt efter (körning 47421037996, 20:41), där den före patchen stoppade med `funktion_skiljer:Kompatibel knappstorlek`.
Den gröna linjen (tre storlekar) och lådskenorna blev sammanslagna sidor i runda vevor-631.
