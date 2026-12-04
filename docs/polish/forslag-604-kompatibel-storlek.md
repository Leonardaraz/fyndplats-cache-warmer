# Förslag till fråga 604: en rad som heter *Kompatibel knappstorlek* är en storleksrad

*(Claude, 2026-12-04, runda vevor-626 och 627. **Inte applicerat.** Patchen ändrar `lib/vevor/axelklass.ts` och ger en deploy,
så den väntar på Leonards ja. Fråga 604 står i `tools/polish-gates/FLAGGADE-VEVOR.md`, blocken för runda 626 och 627.)*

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

Provat med Node 22 mot den oförändrade filen (ingen `node_modules` fanns i sessionen, så `vitest` kördes inte):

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
