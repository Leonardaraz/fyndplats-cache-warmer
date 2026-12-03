#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""diffbild.py <a.jpg> <b.jpg> <ut.jpg> [förstärkning]: lägger två foton över varandra och skriver ett ark med båda och skillnaden (förstärkt, som standard sex
gånger), samt medelskillnad och andel pixlar som skiljer mer än 30 av 255 (runda 582, 2026-12-03).

Används på ett par som `bildkoll_fore.py` kallar *misstänkt* (0,02 till 0,04) eller som `gate-bildspegel.py` listar att se med ögonen. Svart i differensbilden är
identiskt: är tillbehörsraden eller bakgrunden svart men produkten ljus är det samma foto med en del tagen i en ny vinkel (en dubblett: stryk den ena), och
ljusa konturer överallt är två olika renderingar eller två olika vinklar (inte samma foto). Runda 582: avloppssatsens position 1 och 3 (tillbehörsraden svart,
avloppet vridet) ströks, och lyftkrokens position 3 och 4 (kroken vriden, en last tillagd, konturer överallt) behölls. Kör med /usr/bin/python3 (PIL och numpy)."""
import sys
import numpy as np
from PIL import Image, ImageChops

a = Image.open(sys.argv[1]).convert("RGB")
b = Image.open(sys.argv[2]).convert("RGB")
ut = sys.argv[3]
x = float(sys.argv[4]) if len(sys.argv) > 4 else 6.0
if b.size != a.size:
    b = b.resize(a.size)
arr = np.asarray(ImageChops.difference(a, b)).astype(float)
print(f"medelskillnad {arr.mean():.1f} av 255, {(arr.max(axis=2) > 30).mean() * 100:.1f} procent av pixlarna skiljer mer än 30")
d = Image.fromarray(np.clip(arr * x, 0, 255).astype("uint8"))
ark = Image.new("RGB", (a.width * 3, a.height), "white")
ark.paste(a, (0, 0))
ark.paste(b, (a.width, 0))
ark.paste(d, (2 * a.width, 0))
ark.thumbnail((1800, 700))
ark.save(ut, quality=88)
print("skrev", ut)
