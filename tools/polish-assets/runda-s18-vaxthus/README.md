# Runda S18: Växthus och Tunnelväxthus (2026-12-22)

Två egna sidor för växthusen (Leonard 2026-12-22: "Kör punkt 2 och 5"), och en ny text
till Växthus & Odling så att de tre sidorna inte tävlar om samma ord.

**Läget: ute.** Leonard sade ja samma kväll. Kategorierna skapades i Wix 2026-12-23
kl. 02:00 UTC och butiken mergades 02:01 UTC (#987, `7e3ee40a`).

## 1. Varför

| Sida | Sökningar i månaden (Keyword Planner, 2026-12-22) | Varor | I lager |
|---|---|--:|--:|
| Växthus | 33 100, i mars och april 74 000. Litet växthus 3 600, växthus mot vägg 2 900, miniväxthus 1 900 | 106 | 98 |
| Tunnelväxthus | 2 900, i mars och april 5 400. Odlingstunnel 720 | 47 | 45 |
| Växthus & Odling (omskriven) | växthusplast 2 900 (8 100 i april), kanalplast växthus 1 300, drivbänk 590 | 272 | 212 |

Växthusen låg i Växthus & Odling bland odlingslådor, spaljéer och dukar. Från mars till
19 december 2026 visades den sidan omkring 250 gånger i Google, på plats 25 till 80, i
stort sett utan klick. Det finns alltså inget att förlora på att byta dess ämne.

⚠️ **Vänta dig inte sida ett.** Sidorna från september låg på plats 11,5 till 35 efter
tre månader. Därför är det bråttom: våren börjar i mars. Bromsen är domänens länkar
(`docs/claude/32-domanens-lankar.md`).

Tittade på men utan egen sida: växtbelysning (9 900 sökningar, bara fyra varor), växthus
i glas (vi har inga) och miniväxthus, som kan bli en tredje sida senare.

## 2. Wix (gjort 2026-12-23)

Alla 153 kopplingar gick igenom utan fel. Läst tillbaka i ett eget anrop:
kontrollsumman stämmer, 209 kategorier, båda synliga under Trädgård & Utemöbler, och
varje vara bär sin nya kategori (106 och 47).

Skripten är förra rundans, med `--runda`:

```
cd tools/polish-assets/runda-s17-varens-kategorier
python3 -I bygg_skapa.py torrt  --runda ../runda-s18-vaxthus     # bara vakterna
python3 -I bygg_skapa.py skarpt --runda ../runda-s18-vaxthus     # skapar och kopplar
python3 -I bygg_skapa.py las    --runda ../runda-s18-vaxthus     # läser tillbaka
```

- Kontrollsumma **2825138201**. Avdelningen är Trädgård & Utemöbler.
- Torrkörd mot Wix 2026-12-22 22:31 UTC: inga stopp, 203 kategorier, alla 110 varorna
  finns och är synliga, och båda namnen är lediga (också bland de dolda).
- ☠️ **Skapa kategorierna FÖRE butikens merge**, utanför synkfönstren (:12–:29 UTC var
  tredje timme och :45–:57 varje timme).
- Växthus har 106 varor och kopplas i två anrop. Wix svarar med högst 100 rader per
  anrop, så skriptet delar upp dem. Hela ordningen, S17 och sedan S18, är provad med
  `node prova_skapa.mjs . ../runda-s18-vaxthus`.
- Kopplingarna är additiva. Varorna ligger kvar i Växthus & Odling, och en tunnel ligger
  på båda de nya sidorna.
- Inte med, med flit: dukar, växthusplast, värmare, fläktar, växtlampor, odlingstält,
  drivbänkar, odlingslådor med överdrag och en hylla med växtlampor som heter
  "Inomhusväxthus".

☠️ **Polerspärren känner bara igen orden "växthus" och "tunnelväxthus".** Miniväxthus,
väggväxthus, tomatväxthus, plastväxthus, foliehus och drivhus tvingas inte in i Växthus,
och foliehus och odlingstunnlar inte i Tunnelväxthus. Lägg dit dem i kategoristeget
(`docs/polish/runbook/05-skriv-texten.md`). Provat mot hela flödet: 58 namn kräver någon
av sidorna, och alla 58 finns i planen.

## 3. Texterna

`*-text.json`, alla RENT genom `tools/polish-gates/gate-kategori.py`:

| | titel | beskrivning | intro | frågor |
|---|--:|--:|--:|--:|
| vaxthus | 44 | 151 | 183 ord | 5 |
| tunnelvaxthus | 41 | 154 | 183 ord | 5 |
| vaxthus-odling | 41 | 154 | 156 ord | 4 |

`facit` i varje fil visar vilken produkttext eller källa som bär påståendet.
Bygglovsreglerna är lästa hos Boverket samma dag. Frågorna är Googles egna följdfrågor.

## 4. Butiken (`headless-site`)

```
python3 infoga.py <butiken> vaxthus tunnelvaxthus --runda ../runda-s18-vaxthus --ersatt vaxthus-odling
python3 byten.py  <butiken> --runda ../runda-s18-vaxthus
node --experimental-strip-types --no-warnings jamfor.mts <butiken> "$PWD/../runda-s18-vaxthus"
```

| fil | ändring |
|---|---|
| `lib/category-seo.ts`, `lib/category-content.ts` | två nya sidor, Växthus & Odling omskriven, och Trädgård & Utemöbler nämner dem |
| `lib/category-evergreen-baseline.ts` | raden för `vaxthus-odling` är borta |
| `lib/category-groups.ts`, `lib/meny-grupper.ts`, `lib/meny-bild-val.ts` | `/butik`, menyn under Odling, och bilder utan logga |
| `lib/spec-config.ts` | filter: längd, bredd, höjd, UV-skydd, vattenavvisande, material |
| `app/feed/google.xml/route.ts` | Googles kategori 693, samma som varorna hade |
| `content/blog/` | länkar från hobbyinlägget och fyndkalendern |

Sidorna är sedda i en lokal kopia där kategorierna låtsades finnas: rubrik, texter,
frågor, filter, meny och brödsmula stämmer.

## 5. Mät efter mergen

1. `python3 livekoll.py --runda ../runda-s18-vaxthus`: tre av tre rätt.
2. Menyn: Växthus och Tunnelväxthus först under Odling.
3. Brödsmulan på ett tunnelväxthus: Trädgård & Utemöbler, Tunnelväxthus.
4. Search Console i mars: plats och visningar för *växthus*, *litet växthus*,
   *tunnelväxthus* och *växthusplast*.
