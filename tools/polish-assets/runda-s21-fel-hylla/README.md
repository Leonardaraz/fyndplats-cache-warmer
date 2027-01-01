# Runda S21: 129 varor på rätt hylla (2026-12-31)

Leonard 2026-12-31: "Gör audit att det inte finns andra sånna buggar". Bakgrunden står i
`docs/claude/51-kategoristrukturen.md` under Kategorikollen.

**Läget: klar 2027-01-01 kl. 03:10 svensk tid.** Leonard sa ja den 31 december ("Ja rätta allt").

| Steg | UTC | Svar |
|---|---|---|
| Butiken läst, planen räknad | 02:02 | 15 462 varor, 129 berörs |
| `till` skriv och verifiera | 02:06–02:07 | 189 av 189, 0 fel |
| `bort` skriv och verifiera | 02:09–02:10 | 82 av 82, 0 fel |
| Hela butiken läst igen | 02:12 | 129 av 129 rätt, 0 andra varor ändrade, 0 utan kategori |

| Vad | Antal |
|---|--:|
| Varor som berörs | 129 |
| Nya sidor | 0 |
| Länkar till (avdelningen medräknad) | 189 |
| Länkar bort (avdelningen medräknad) | 82 |

Varje vara är läst för hand. En vara tas bara ur en kategori när den inte hör dit alls. Ligger den
rätt men saknar den smalare kategorin läggs den bara till.

## Körningen

Aldrig i synkfönstren: VEVOR minut 45–57 varje timme, Aosom :12–:29 var tredje timme (UTC).

```
cd tools/polish-assets/runda-s21-fel-hylla
NODE_USE_ENV_PROXY=1 node ../runda-s20-kategoristruktur/las_butiken.mjs /tmp/varor-nu.json
python3 -I bygg_flytt.py /tmp/varor-nu.json flytt.json      # samma natt, commit och push
sha256sum flytt.json
```

Sedan workflowen "Kategori — flytta varor i en runda": steg `till` och sedan `bort`, varje steg
torr → skriv med antalet → verifiera. Ingen deploy behövs emellan: inga sidor är nya.

Vägen tillbaka: samma workflow med `tillbaka`.

## Filerna

- `varor.json`: varorna och vilka kategorier de ska in i och ut ur.
- `bygg_flytt.py`: räknar planen ur butikens läge samma natt.
- `flytt.json`: planen. Skrivs när rundan körs.
