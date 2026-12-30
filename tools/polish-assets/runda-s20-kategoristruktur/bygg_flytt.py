#!/usr/bin/env python3
"""Räknar planen för Wix (flytt.json) ur butikens läge samma dag.

    NODE_USE_ENV_PROXY=1 node las_butiken.mjs varor.json
    python3 -I bygg_flytt.py varor.json flytt.json

Planen har bara länkar som inte finns (`till`) och länkar som finns (`bort`), så
vägen tillbaka i lib/polish/kategori-flytt.ts ger exakt det gamla läget. Räkna om
den samma natt som den körs: andra chattar publicerar och slår ihop varor varje dag.

Fyra steg per vara:
1. rattningar.py flyttar varor som låg fel.
2. lib/polish/typregler.ts säger vilken sortssida varan hör till (typer.mjs).
3. TILL och FRAN är de enstaka varor där regeln inte räcker.
4. Avdelningen följer med: varan läggs i den nya underkategorins avdelning och tas
   ur en avdelning där den inte längre har någon underkategori.
"""
import json
import pathlib
import re
import subprocess
import sys
import unicodedata

HAR = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HAR))
from rattningar import R  # noqa: E402

PREP = r"\b(?:med|för|i|på|till|och|av|utan|från|under|över|mot|vid|som|samt|inklusive|inkl|per|eller|ur|åt|plus|om)\b"
# Avdelningarna är de som har egna underkategorier. De här är inga avdelningar.
PROMO = {"All Products", "Populära", "REA"}
BORT = "Verktyg & Hemmafix"
BYTT = {"Bil & Cykel": "Cyklar & cykeltillbehör"}
MATBORD = "Matbord & stolar"
TILL = {
    **{s: [MATBORD] for s in (
        "barstolar-tvapack-ryggstod-svart", "barpallar-2-pack-ekoptik-snurrbara", "barstol-ryggstod-fotring-hjul-svart",
        "barstol-pa-hjul-fotring-gra", "barstolar-armstod-beige-set", "barstolar-svarta-hojbara-set",
        "barpallar-svart-metall-4-pack-stapelbara")},
    "bokhylla-for-barn-fyra-hyllor-vit": ["Barnmöbler"], "kubhylla-for-barn": ["Barnmöbler"],
    "hopfallbar-baddfatolj-beige-sherpa": ["Bäddfåtöljer", "Fåtöljer"],
    "baddfatolj-morkgra-chenille-gastbadd-golvfatolj": ["Bäddfåtöljer"],
    "hornskrivbord-skap-tva-skivor-l-form-rakt": ["Hörnskrivbord"], "hornskrivbord-tangentbordsfack-hyllfack-vitt": ["Hörnskrivbord"],
    "smart-cylinderlas-fingeravtryck-kod-nfc-app": ["Dörrar & dörrbeslag"],
    "uppblasbar-hoppborg-rutschkanor-pool": ["Utelek & Spel"], "8-i-1-hoppborg-rutschkana-pool-klattervagg": ["Hoppborgar"],
    "sidobord-set-tva-runda-marmorlook-guld": ["Sidobord"], "sidobord-tradstubbslook-lackerad-yta-rund-skiva": ["Sidobord"],
    "runt-sidobord-laddstation-tygkorg-svart": ["Sidobord"], "odlingslada-oval-galvaniserat-stal-160-56": ["Odlingslådor"],
    "stapelbara-skolador-18-pack": ["Skoskåp & skobänkar"], "inomhusvaxthus-vaxtlampor-fyra-hyllor": ["Växthus & Odling"],
    "vaxthylla-odlingslampor-192-w-hjul": ["Växthus & Odling"],
    "ograsduk-vavd-polypropen-rulle-grona-rander": ["Trädgårdsanläggning & konstgräs"],
    "springcykel-barn-18-48-manader": ["Baby & Småbarn"],
}
# Bordsskivan är av MDF, så gruppen är för inomhusbruk.
FRAN = {"bistroset-ovalt-bord-hylla-tva-stolar-svart-metall-tralook": ["Balkongmöbler"]}


def adress(s: str) -> str:
    s = s.lower().replace("å", "a").replace("ä", "a").replace("ö", "o")
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def fras(n: str) -> str:
    s = " " + n.strip() + " "
    s = re.sub(r"[–—]| - ", " | ", s)
    s = re.split(r"[|,(:;+]", s)[0]
    m = re.search(PREP, s, re.I)
    return (s[: m.start()] if m and m.start() > 2 else s).strip().lower()


def main() -> None:
    fil, ut = sys.argv[1], sys.argv[2]
    W = json.load(open(fil, encoding="utf8"))
    regler = (HAR / "../../../lib/polish/typregler.ts").resolve().read_text(encoding="utf8")
    nya = {k: a for k, a in re.findall(r'\{ kategori: "([^"]+)", avdelning: "([^"]+)"', regler)}
    nya.update({v: "Sport & Fritid" for v in BYTT.values()})
    typer = json.loads(subprocess.run(["node", "--experimental-strip-types", "--no-warnings", str(HAR / "typer.mjs"), fil], capture_output=True, text=True, check=True).stdout)

    K = {k["id"]: k for k in W["kat"]}
    namn = {k["namn"]: k["id"] for k in W["kat"]}
    if len(namn) != len(K):
        sys.exit("två kategorier har samma namn")
    upptagna = sorted(set(nya) & set(namn))
    if upptagna:
        print("finns redan (skapas inte om):", ", ".join(upptagna))
    nyid = {n: namn.get(n, "ny:" + adress(n)) for n in nya}
    namn.update(nyid)
    far = {k["id"]: k["far"] for k in W["kat"]}
    far.update({nyid[n]: namn[a] for n, a in nya.items()})
    sokvag = {i: (K[far[i]]["namn"] + " > " if far[i] else "") + n for n, i in namn.items()}
    avdelningar = {k["id"] for k in W["kat"] if not k["far"] and k["namn"] not in PROMO}

    regel = [(re.compile(rx), re.compile(exc), add, rem, full, om) for rx, exc, add, rem, full, om in R]
    till: dict[str, list[str]] = {}
    bort: dict[str, list[str]] = {}
    berorda = 0
    for v in W["varor"]:
        fore = set(v["k"])
        kand = [i for i in v["k"] if i in K and K[i]["namn"] not in PROMO]
        # En avdelning räknas bara när varan saknar underkategori i den.
        a = {K[i]["namn"] for i in kand if far[i] or not any(far[j] == i for j in kand)}
        n, f = v["namn"].lower(), fras(v["namn"])
        b = set(a)
        for r, e, add, rem, full, om in regel:
            if om and om not in a:
                continue
            if r.search(n if full else f) and not e.search(n):
                b = (b | set(add)) - set(rem)
        b = {BYTT.get(k, k) for k in b | set(typer.get(v["slug"], []))}
        b = (b | set(TILL.get(v["slug"], []))) - set(FRAN.get(v["slug"], []))
        if a == b:
            continue
        in_, ut_ = {namn[k] for k in b - a}, {namn[k] for k in a - b}
        nu = (fore - {i for i in ut_ if i not in avdelningar}) | in_ | {far[i] for i in in_ if far[i]}
        for d in avdelningar & nu:
            if not any(far.get(i) == d for i in nu) and any(far.get(i) for i in nu) and (d in ut_ or any(far.get(i) == d for i in fore)):
                nu.discard(d)
        if nu == fore:
            continue
        if not any(far.get(i) for i in nu):
            sys.exit(f"{v['slug']} skulle stå utan underkategori")
        berorda += 1
        for i in nu - fore:
            till.setdefault(sokvag[i], []).append(v["id"])
        for i in fore - nu:
            bort.setdefault(sokvag[i], []).append(v["id"])

    skapa = []
    for n in nya:
        if nyid[n].startswith("ny:"):
            text = json.load(open(HAR / f"{adress(n)}-text.json", encoding="utf8"))
            skapa.append({"sokvag": sokvag[nyid[n]], "beskrivning": text["seo"]["description"]})
    dolj = [sokvag[namn[n]] for n in (BORT, *BYTT) if n in namn]
    for d in dolj:
        kvar = [v["slug"] for v in W["varor"] if namn[d.split(" > ")[1]] in v["k"] and v["id"] not in set(bort.get(d, []))]
        if kvar:
            sys.exit(f"{d} döljs men har kvar {len(kvar)} varor: {', '.join(kvar[:5])}")
    for lista in (TILL, FRAN):
        for s in lista:
            if s not in {v["slug"] for v in W["varor"]}:
                print("finns inte längre:", s)

    def rader(o: dict[str, list[str]]) -> str:
        return ",\n".join(f"  {json.dumps(k, ensure_ascii=False)}: {json.dumps(sorted(o[k]), separators=(',', ':'))}" for k in sorted(o))

    pathlib.Path(ut).write_text(
        '{\n "namn": "kategori-s20",\n "last": ' + json.dumps(W["tid"]) + ',\n "skapa": [\n'
        + ",\n".join("  " + json.dumps(x, ensure_ascii=False) for x in skapa) + '\n ],\n "till": {\n' + rader(till)
        + '\n },\n "bort": {\n' + rader(bort) + '\n },\n "dolj": ' + json.dumps(dolj, ensure_ascii=False) + ',\n "visa": []\n}\n', encoding="utf8")
    print(f"{len(W['varor'])} varor, {berorda} berörs: {len(skapa)} nya kategorier, {sum(map(len, till.values()))} länkar till, {sum(map(len, bort.values()))} bort")


if __name__ == "__main__":
    main()
