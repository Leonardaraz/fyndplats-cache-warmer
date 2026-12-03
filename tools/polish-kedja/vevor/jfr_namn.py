#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""jfr_namn.py <arbetskatalog> [<id8> ...]: skriver utkastets namn och avläsningens namn sida vid sida för varje kandidat i `cand/<id8>/` och
fäller (utgångskod 1) när ett tal i utkastets namn saknas i avläsningens namn (runda 582, 2026-12-03).

☠️ Runda 582: kylarsatsen `15a2b2f5` hade titeln *31 delar* men en avläsning som började *47 delar*, och det 47-delade syskonet låg 60 steg bort, så
avläsningen hörde antagligen till fel utkast. Det syntes bara av en slump när de två namnen skrevs ut bredvid varandra. Alla grindar läser samma källa
och hade släppt en sida med fel delar, mått och tillbehör. Kör den här direkt efter `ingest.py`, före bildkoll och före något namn skrivs.

Utkastets namn är oftast början av avläsningens namn (VEVOR kapar titeln), så talen i utkastets namn ska finnas i avläsningens namn. Läser
`cand/<id8>/data.json` (utkastet) och `ut.json` (avläsningen). Utan id8 tas alla kataloger under `cand/`. Inga artikelnummer, bildadresser eller modellrader skrivs ut."""
import glob, json, os, re, sys

ARB = sys.argv[1]
ids = sys.argv[2:] or sorted(os.path.basename(p) for p in glob.glob(f"{ARB}/cand/*"))
TAL = re.compile(r"\d+(?:[.,]\d+)?")


def tal(s):
    return {t.replace(",", ".") for t in TAL.findall(s or "")}


fel = 0
for k in ids:
    d = f"{ARB}/cand/{k}"
    try:
        D = json.load(open(d + "/data.json", encoding="utf-8"))
        U = json.load(open(d + "/ut.json", encoding="utf-8"))
    except Exception as e:
        print(k, "SAKNAR data.json eller ut.json:", e)
        fel += 1
        continue
    D0 = D[0] if isinstance(D, list) else D
    a = re.sub(r"^VEVOR\s+", "", D0.get("name") or "")
    b = re.sub(r"^VEVOR\s+", "", U.get("namn") or "")
    saknas = sorted(tal(a) - tal(b), key=float)
    prefix = b.lower().startswith(a.lower()[:30])
    print(f"{k}  utkast : {a[:110]}")
    print(f"{' ' * len(k)}  källa  : {b[:110]}")
    if saknas:
        fel += 1
        print(f"{' ' * len(k)}  AVVIKER: talen {', '.join(saknas)} i utkastets namn finns inte i avläsningens namn (fel avläsning?)")
    elif not prefix:
        print(f"{' ' * len(k)}  obs: utkastets namn är inte början av avläsningens namn, men inga tal saknas")
print(f"{len(ids)} kandidater, {fel} avvikelser")
sys.exit(1 if fel else 0)
