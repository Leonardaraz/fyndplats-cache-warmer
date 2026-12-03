#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""etikett.py <arbetskatalog> <id8> <foto 1-6> <x0,y0,x1,y1> [grader] [skala]: beskär, vrider och förstorar ett område på ett av kandidatens foton.

Läser <arbetskatalog>/cand/<id8>/d<foto>.jpg (utkastets foton i full storlek, som ingest.py hämtade) och skriver
<arbetskatalog>/etikett_<id8>_d<foto>.jpg. Rutan anges i bildpunkter (fotona är 1600 x 1600) eller som bråkdelar av bilden (alla fyra tal
högst 1). Grader vrider rutan medurs med positivt tal (en etikett som sitter snett på en cylinder rätas ut med -30 till 30), och skalan är
förstoringen (standard 2).

Varför: runda 584 (lyftmagneten), runda 585 (cylinderns etikett) och runda 586 (däckkantsätarens, golvdomkraftens och släpvagnsdomkraftens
etiketter) visade att etiketten på varan, läsbar först i fullstorlek, bär det källans text saknar: påfyllning och tömning, femton varningar,
kranktyp och svetsning. Läs varje läsbar etikett med det här skriptet INNAN en mening om vad källan saknar skrivs, och lägg uppgifterna i
modulens `matt` (på engelska, som på etiketten). Märken, modellrader, importörer och adresser på etiketten skrivs aldrig i en sida.
Kör med /usr/bin/python3 (PIL)."""
import os, sys
from PIL import Image

if len(sys.argv) < 5:
    sys.exit(__doc__)
ARB, K, N = sys.argv[1], sys.argv[2], sys.argv[3]
ruta = [float(x) for x in sys.argv[4].split(",")]
grader = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
skala = float(sys.argv[6]) if len(sys.argv) > 6 else 2.0
im = Image.open(f"{ARB}/cand/{K}/d{N}.jpg").convert("RGB")
w, h = im.size
if max(ruta) <= 1.0:
    ruta = [ruta[0] * w, ruta[1] * h, ruta[2] * w, ruta[3] * h]
c = im.crop(tuple(int(v) for v in ruta))
if grader:
    c = c.rotate(-grader, expand=True, resample=Image.BICUBIC, fillcolor=(255, 255, 255))
c = c.resize((int(c.size[0] * skala), int(c.size[1] * skala)), Image.LANCZOS)
ut = f"{ARB}/etikett_{K}_d{N}.jpg"
c.save(ut, quality=92)
print(ut, c.size)
