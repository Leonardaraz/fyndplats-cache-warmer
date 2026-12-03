#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""diffbild.py <a.jpg> <b.jpg> <ut.jpg> [förstärkning] [spegla] [normera]: lägger två foton över varandra och skriver ett ark med båda och skillnaden (förstärkt, som standard sex
gånger), samt medelskillnad och andel pixlar som skiljer mer än 30 av 255 (runda 582, 2026-12-03).

Används på ett par som `bildkoll_fore.py` kallar *misstänkt* (0,02 till 0,04) eller som `gate-bildspegel.py` listar att se med ögonen. Svart i differensbilden är
identiskt: är tillbehörsraden eller bakgrunden svart men produkten ljus är det samma foto med en del tagen i en ny vinkel (en dubblett: stryk den ena), och
ljusa konturer överallt är två olika renderingar eller två olika vinklar (inte samma foto). Runda 582: avloppssatsens position 1 och 3 (tillbehörsraden svart,
avloppet vridet) ströks, och lyftkrokens position 3 och 4 (kroken vriden, en last tillagd, konturer överallt) behölls. Kör med /usr/bin/python3 (PIL och numpy).

`spegla` (runda 599, 2026-12-03) speglar b före jämförelsen, för par som `gate-bildspegel.py` listar som spegelvända. Verktyget söker då också den förskjutning
(högst 32 bildpunkter åt varje håll) där fotona täcker varandra bäst och skriver medelskillnaden bara på varans pixlar (de som inte är vita i båda fotona), så att en
golvskugga som bara finns i det ena fotot inte räknas. Samma rendering ger några få av 255 (konferensbordets position 1 mot position 3 speglad: 2,5 efter 13 bildpunkters
förskjutning, trots en golvskugga som gav 9,2 på hela bilden, och mot position 5 speglad: 2,0), och två olika vyer eller renderingar ger tiotals (konferensbordets
position 1 mot position 4: 48,2, bandvagnens position 3 mot 5: 27,5 med spegling och 39,2 på hela bilden utan).

`normera` (runda 600, 2026-12-03) beskär båda fotona till varans omgivande ruta (de pixlar som inte är nästan vita) och skalar b till a:s ruta före jämförelsen, för par
som är samma foto i två beskärningar eller i två skalor (rå differens på hela bilden ser då olika ut). Det är samma jämförelse som `gate-bilddubblett.py` gör, och verktyget
skriver också varje rutas bredd genom höjd: lika förhållande är ett tecken på samma foto. Mätt: Montessorihyllans position 1 mot position 6 (samma foto i en annan beskärning,
båda rutorna 0,702) gav 5,7 av 255 med 0,3 procent av pixlarna över 30, och samma hyllas position 1 mot position 4 och 5 (andra vinklar, rutorna 0,646 och 0,667) gav 35,9 och
29,6 med mer än 50 procent av pixlarna över 30. Flaggorna kan kombineras."""
import sys
import numpy as np
from PIL import Image, ImageChops, ImageOps

arg = [a for a in sys.argv[1:] if a not in ("spegla", "normera")]
spegla = "spegla" in sys.argv[1:]
normera = "normera" in sys.argv[1:]
a = Image.open(arg[0]).convert("RGB")
b = Image.open(arg[1]).convert("RGB")
ut = arg[2]
x = float(arg[3]) if len(arg) > 3 else 6.0
if spegla:
    b = ImageOps.mirror(b)


def ruta(img):
    """Beskär till varans omgivande ruta (pixlar som inte är nästan vita)."""
    ys, xs = np.where(np.asarray(img.convert("L")) < 235)
    if len(ys) == 0:
        return img
    return img.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))


if normera:
    a, b = ruta(a), ruta(b)
    print(f"varans ruta: a {a.width} x {a.height} (bredd genom höjd {a.width / a.height:.3f}), b {b.width} x {b.height} ({b.width / b.height:.3f})")
if b.size != a.size:
    b = b.resize(a.size)


def varan(g):
    """Maskens grund: pixlar som inte är nästan vita."""
    return g < 235


if spegla:
    ga = np.asarray(a.convert("L")).astype(float)
    gb = np.asarray(b.convert("L")).astype(float)
    best = None
    for dy in range(-32, 33, 4):
        for dx in range(-32, 33, 4):
            sb = np.roll(np.roll(gb, dy, axis=0), dx, axis=1)
            m = varan(ga) & varan(sb)
            if m.sum() < 1000:
                continue
            d = np.abs(ga - sb)[m].mean()
            if best is None or d < best[0]:
                best = (d, dx, dy)
    d0, bx, by = best
    for dy in range(by - 3, by + 4):
        for dx in range(bx - 3, bx + 4):
            sb = np.roll(np.roll(gb, dy, axis=0), dx, axis=1)
            m = varan(ga) & varan(sb)
            d = np.abs(ga - sb)[m].mean()
            if d < best[0]:
                best = (d, dx, dy)
    d, bx, by = best
    sb = np.roll(np.roll(gb, by, axis=0), bx, axis=1)
    m = varan(ga) & varan(sb)
    print(f"spegelvänd: bästa förskjutning {bx} och {by} bildpunkter, medelskillnad {d:.1f} av 255 på de {int(m.sum())} pixlar där varan syns i båda fotona")
    barr = np.roll(np.roll(np.asarray(b).astype(np.uint8), by, axis=0), bx, axis=1)
    b = Image.fromarray(barr)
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
