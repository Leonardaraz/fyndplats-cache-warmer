#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""kapacitet.py <arbetskatalog> [<id8> ...]: jämför kapacitetstalet i en VEVOR-avläsning med volymen räknad ur måtten (runda 577).

☠️ VEVOR:s kapacitetstal på kassaskåp (kubikfot och liter) stämde inte med måtten på någon av de sex första skåp som lästes: den invändiga eller yttre volymen
var mindre än kapacitetstalet (1,7 kubikfot mot cirka 27 L invändigt, 3,6 kubikfot mot cirka 86 L utvändigt). Ett kapacitetstal i ett namn är ett löfte
kunden räknar med. En spärr man måste komma ihåg glöms bort, så kör den här efter `ingest.py` och före namnen skrivs.

Läser `<arbetskatalog>/cand/<id8>/ut.json` (specifikationsrader) och `data.json` (utkastets namn), plockar kapacitet i kubikfot eller liter ur en rad
som heter Kapacitet (eller ur namnet) och en måttrad i cm eller mm (Invändig..., Produktmått...), och skriver för varje kandidat volymerna i liter.
Fäller (utgångskod 1) när den största volymen som går att räkna ur måtten är mindre än 90 procent av kapacitetstalet: skriv då inget kapacitetstal i namnet,
skriv det som källans uppgift och att måtten rymmer mindre. Kör med /usr/bin/python3. Inga artikelnummer, bildadresser eller modellrader skrivs ut."""
import glob, json, os, re, sys

ARB = sys.argv[1]
IDN = sys.argv[2:]
KUBIKFOT_L = 28.3168


def tal(s):
    return float(s.replace(",", ".").replace(" ", ""))


def kapacitet(spec, namn):
    """Kapaciteten i liter ur en rad som heter Kapacitet, annars ur namnet. Returnerar (liter, källa) eller (None, None)."""
    kandidater = [(v, "rad") for k, v in spec if re.search(r"kapacitet|volym|capacity", k, re.I)] + [(namn or "", "namn")]
    for text, kalla in kandidater:
        m = re.search(r"(\d+(?:[.,]\d+)?)\s*(kubikfot|cu\.?\s*ft|cubic feet|liter|l)\b", text, re.I)
        if m:
            v = tal(m.group(1))
            enhet = m.group(2).lower()
            return (v * KUBIKFOT_L if enhet.startswith(("kubik", "cu", "cubic")) else v), kalla + " " + m.group(0)
    return None, None


def volymer(spec):
    """Volymerna i liter ur måttrader i cm eller mm: {radnamn: liter}. Bara den metriska delen av en rad (efter ett snedstreck om det finns ett)."""
    ut = {}
    for k, v in spec:
        if not re.search(r"mått|storlek|size|dimension|inner|invänd", k, re.I):
            continue
        for del_ in re.split(r"\s*/\s*", v):
            m = re.search(r"(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(cm|mm)\b", del_, re.I)
            if m:
                a, b, c = (tal(m.group(i)) for i in (1, 2, 3))
                faktor = 0.1 if m.group(4).lower() == "mm" else 1.0   # cm-kub per mm-tal: (mm/10)^3
                cm3 = (a * faktor) * (b * faktor) * (c * faktor)
                ut[k] = cm3 / 1000.0
    return ut


def main():
    ids = IDN or sorted(os.path.basename(p) for p in glob.glob(os.path.join(ARB, "cand", "*")) if os.path.isdir(p))
    fall = 0
    for k in ids:
        try:
            ut = json.load(open(os.path.join(ARB, "cand", k, "ut.json"), encoding="utf-8"))
            data = json.load(open(os.path.join(ARB, "cand", k, "data.json"), encoding="utf-8"))
        except Exception as e:
            print(k, "kunde inte läsas:", e)
            continue
        spec = [(r[0], r[1]) for r in (ut.get("spec") or []) if isinstance(r, (list, tuple)) and len(r) >= 2]
        kap, kalla = kapacitet(spec, ut.get("namn") or data.get("name"))
        vol = volymer(spec)
        if kap is None:
            print(k, "ingen kapacitet att jämföra")
            continue
        if not vol:
            print(k, f"kapacitet {kap:.0f} L ({kalla}), men ingen måttrad i cm eller mm att räkna på")
            continue
        storst = max(vol.values())
        rader = ", ".join(f"{n[:22]} {v:.0f} L" for n, v in vol.items())
        status = "FÄLLER" if storst < 0.9 * kap else "ok"
        fall += status == "FÄLLER"
        print(f"{k} {status}: kapacitet {kap:.0f} L ({kalla}) mot {rader}")
    if fall:
        print(f"\n{fall} kandidat(er) har ett kapacitetstal som måtten inte rymmer: skriv inget kapacitetstal i namnet, skriv det som källans uppgift och att måtten rymmer mindre.")
    sys.exit(1 if fall else 0)


main()
