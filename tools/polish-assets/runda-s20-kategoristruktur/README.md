# Runda S20: 88 sortssidor och alla varor på rätt kategori (2026-12-30)

Leonard 2026-12-30: full granskning av kategoristrukturen, varorna och brödsmulorna. "Kom ihåg
att våra ändringar ska leda till förbättrad seo o inte tapp". Bakgrunden och reglerna står i
`docs/claude/51-kategoristrukturen.md`.

**Läget: Leonard sa ja 2026-12-30, och 2026-12-31 05:05 svensk tid: "allt mergas nu kategorierna
också".** Planen är omräknad 04:09 UTC den 31 december.

## Planen

| Vad | Antal |
|---|--:|
| Varor i butiken, alla genomgångna | 15 434 |
| Nya sidor | 88, och Bil & Cykel som blir Cyklar & cykeltillbehör |
| Varor som berörs | 3 398 |
| Nya länkar | 3 815 |
| Länkar som tas bort | 1 675 |
| Kategorier som döljs när de är tomma | 2 |

Ingen gammal adress försvinner utom Verktyg & Hemmafix och Bil & Cykel. De hade inga klick från
Google på fyra veckor, och båda leder vidare (butikens `next.config.ts`).

## Körningen, samma natt

Aldrig i synkfönstren: VEVOR minut 45–57 varje timme, Aosom :12–:29 var tredje timme (UTC).

```
cd tools/polish-assets/runda-s20-kategoristruktur
NODE_USE_ENV_PROXY=1 node las_butiken.mjs /tmp/varor.json
python3 -I bygg_flytt.py /tmp/varor.json flytt.json      # commit och push
sha256sum flytt.json
```

1. Motorns PR mergas (rutten måste vara ute).
2. Workflowen "Kategori — flytta varor i en runda", steg `skapa` och sedan `till`, varje steg
   torr → skriv med antalet → verifiera (skriv läser själv tillbaka).
3. Butikens PR mergas. Vänta tills de nya sidorna är läsbara.
4. Steg `bort` och sedan `dolj`.
5. Läs sidorna: `livekoll.py` i runda S17, menyn, brödsmulan på tio varor och Google-flödet.

Går något fel: samma workflow med `tillbaka`, i ordningen visa, till, bort, dolj. Rundan är
provad åt båda hållen mot en låtsas-Wix med alla riktiga varor.

## Filerna

- `*-text.json`: titel, beskrivning, brödtext och frågor för de 89 sidorna. `byten.json`: de
  ändrade meningarna på äldre sidor.
- `rattningar.py`: vilka varor som låg fel och vart de ska.
- `bygg_flytt.py`, `typer.mjs`, `las_butiken.mjs`: räknar planen.
- `flytt.json`: planen.
- `butiken.patch.xz`: butikens del (headless-site, ovanpå 430f18630) tills den har en egen PR.
  Läses in med `xz -dc butiken.patch.xz | git am`. Tas bort när PR:n finns.
- `kortet.patch.xz`: produktkortets nya utseende (vitt kort med mjuk skugga, namnet i två delar,
  "Fri frakt"), ovanpå butikens del. ☠️ Läggs ut bara om Leonard har sagt ja efter att ha sett det
  färdigt. Provat: 4 583 prov, lokalt bygge, åtta bredder. Läses in på samma sätt, efter
  `butiken.patch.xz`, och tas bort samtidigt.
