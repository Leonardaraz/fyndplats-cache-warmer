#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""forkoll.py <m_id8.py> [<m_id8.py> ...]: förkontroll av modulfilerna INNAN bygget (runda 601, 2026-12-03).

Fångar de två fällor som fällde bygget eller grindarna om och om igen trots att de redan stod i `docs/polish/vevor.md`:

1. **Fraserna *anger ingen* och *anges ingen*** fäller `gate.py` som `[LEVERANTÖR]` (runda 564 och 589). Skriv *innehåller ingen*, *nämner ingen* eller
   *har ingen uppgift om*. Runda 601 skrev frasen i tre av fem moduler och fick det först efter en gate-körning på 40 s.
2. **En slug eller SKU med en token på tre tecken före en token på minst tre tecken med en siffra** (*216-fixturhal*, *100-mm-slang*) nekas av
   `bygg_runda.py` och `gate-sku.py` (runda 575 och 583). Skriv talet före sin enhet eller ett kort ord (*216-st-fixturhal*), eller efter ett längre ord
   (*fixturhal-216*). Runda 601 fick bygget att avbryta på en slug.

Läser bara modulfilernas text (slug, SKU och de svenska strängarna, inte den engelska `matt`) och skriver ut varje träff med filnamn och rad. Slutar med
exitkod 1 om något hittades. Kör den på alla moduler direkt efter att de skrivits: `python3 tools/polish-kedja/vevor/forkoll.py $SP/vl501/m_*.py`."""
import re
import sys

# Samma form och samma undantag som `bygg_runda.py` (BRED_FORM och TILLATEN_FORM): ett rent talspann som *600-510* släpps igenom.
BRED = re.compile(r"\b[0-9A-Za-z]{3}-[0-9A-Za-z]{3,}\b")
TILLATEN = re.compile(r"^\d{2,4}-\d{2,4}(V|W|HZ|MM|CM)?$", re.I)
FRAS = re.compile(r"\b(?:anger|anges)\s+ingen", re.I)
ADRESS = re.compile(r"""\b(slug|sku)\s*=\s*["']([^"']+)["']""")

fel = 0
for fil in sys.argv[1:]:
    for nr, rad in enumerate(open(fil, encoding="utf-8"), 1):
        for m in FRAS.finditer(rad):
            print(f"{fil}:{nr}: frasen *{m.group(0)}* fäller gate.py som LEVERANTÖR: skriv innehåller ingen, nämner ingen eller har ingen uppgift om")
            fel += 1
        for m in ADRESS.finditer(rad):
            for b in BRED.finditer(m.group(2)):
                if re.search(r"\d", b.group(0)) and not TILLATEN.match(b.group(0)):
                    print(f"{fil}:{nr}: {m.group(1)} bär artikelnummerformen {b.group(0)}: skriv talet före sin enhet eller efter ett längre ord")
                    fel += 1
print("FÖRKONTROLL:", "ren" if not fel else f"{fel} fynd")
sys.exit(1 if fel else 0)
