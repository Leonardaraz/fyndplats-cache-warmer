"""Ändrar texter som redan finns i butiken, så att ingen gammal sida konkurrerar
med en ny S17-sida om samma sökord och så att avdelningarna nämner de nya.

    python3 byten.py <sökväg till headless-site>                 de tre sidorna
    python3 byten.py <sökväg till headless-site> dieselvarmare   den fjärde

Varje byte kräver att den gamla texten står exakt en gång i filen. Står någon
inte där, eller mer än en gång, skrivs ingenting alls.

En senare runda lägger sina byten i byten.json, {"sidorna": [[fil, gammal, ny], …]}:

    python3 byten.py <sökväg till headless-site> --runda ../runda-s18-vaxthus
"""
import json
import sys

RUNDA = None
if "--runda" in sys.argv:
    i = sys.argv.index("--runda")
    RUNDA = sys.argv[i + 1]
    del sys.argv[i:i + 2]
BUTIK = sys.argv[1]
SEO, TEXT = "lib/category-seo.ts", "lib/category-content.ts"

BYTEN = {
    "sidorna": [
        # Klaffbord tar "klaffbord" och "slagbord". Matbord & stolar tar de runda
        # matborden i stället: runt matbord söks 18 100 gånger i månaden.
        (SEO, 'title: "Matbord & matstolar – klaffbord och barstolar",',
              'title: "Matbord & matstolar – runda bord och barstolar",'),
        # Fotbollsmål tar "fotbollsmål". Bollsport har flest basketkorgar i
        # butiken och tar ordet från Utelek & Spel, som har gungställningarna.
        (SEO, 'title: "Fotbollsmål & basketställ – volleyboll, tennis",',
              'title: "Basketkorg & rebounder – volleyboll, tennis",'),
        (SEO, '"Fotbollsmål från 90 × 60 till 300 × 200 cm, basketställ och väggkorgar, nät för volleyboll, badminton och pickleball, studsnät och tennisbollsvagnar.",',
              '"Basketkorgar för väggen, basketställ på hjul, rebounders för fotboll, nät för volleyboll, badminton och pickleball, tennisbollsvagnar och fotbollsmål.",'),
        (SEO, 'title: "Studsmatta för barn, basketkorg & gungor",',
              'title: "Studsmatta för barn, gungställning & hoppborg",'),
        # Avdelningarnas uppräkning av sina underkategorier.
        (TEXT, "Matplats samlar Matbord & stolar med klaffbord och utdragbara bord, färdiga Matgrupper, Barbord och Pallar.",
               "Matplats samlar Matbord & stolar med runda och utdragbara bord, Klaffbord som fälls ihop när middagen är slut, färdiga Matgrupper, Barbord och Pallar."),
        (TEXT, "Gruppen Spel & bollsport har två nya underkategorier: Spel & bordsspel har pingisbord, biljardbord, pokerset och elektroniska darttavlor, och Bollsport har basketkorgar för väggen, basketställ, fotbollsmål och volleybollnät.",
               "Gruppen Spel & bollsport har Spel & bordsspel med pingisbord, biljardbord, pokerset och elektroniska darttavlor, Bollsport med basketkorgar för väggen, basketställ, rebounders och volleybollnät, och Fotbollsmål med mål för trädgården."),
        (TEXT, "Sandlådor med tak eller lekkök, och Utelek & Spel, som har flyttat hit från Trädgård.",
               "Sandlådor med tak eller lekkök, Rutschkanor för inne och ute, och Utelek & Spel, som har flyttat hit från Trädgård."),
    ],
    "dieselvarmare": [
        (TEXT, "Där finns också dieselvärmare som värmer kupén utan att motorn går, spännband, lastramper, starthjälp och stödben och överdrag till husvagnen.",
               "Där finns också spännband, lastramper, starthjälp och stödben och överdrag till husvagnen. Dieselvärmarna, som värmer kupén eller garaget utan att motorn går, har en egen sida: Dieselvärmare."),
    ],
}

if RUNDA:
    with open(f"{RUNDA}/byten.json", encoding="utf-8") as fil:
        BYTEN = json.load(fil)
val = sys.argv[2] if len(sys.argv) > 2 else "sidorna"
filer = {f: open(f"{BUTIK}/{f}", encoding="utf-8").read() for f in (SEO, TEXT)}
for fil, gammal, _ in BYTEN[val]:
    antal = filer[fil].count(gammal)
    if antal != 1:
        sys.exit(f"{fil}: {gammal[:60]!r} står {antal} gånger, väntade 1. Ingenting skrivet.")
for fil, gammal, ny in BYTEN[val]:
    filer[fil] = filer[fil].replace(gammal, ny)
for f, t in filer.items():
    open(f"{BUTIK}/{f}", "w", encoding="utf-8").write(t)
print(f"klart: {len(BYTEN[val])} byten ({val})")
