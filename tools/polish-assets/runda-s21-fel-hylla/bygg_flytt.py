#!/usr/bin/env python3
"""Räknar planen för Wix (flytt.json) ur butikens läge samma natt.

    NODE_USE_ENV_PROXY=1 node ../runda-s20-kategoristruktur/las_butiken.mjs varor-nu.json
    python3 -I bygg_flytt.py varor-nu.json flytt.json

varor.json säger vilka kategorier varje vara ska in i och ut ur. Här räknas bara det
som fortfarande gäller: en länk som redan finns skrivs inte, och en vara som inte
längre är synlig hoppas över och namnges. Avdelningen följer med, som i runda S20:
varan läggs i den nya kategorins avdelning och tas ur en avdelning där den inte har
någon kategori kvar.

En annan runda ger sin katalog som tredje argument: där läses varor.json, och planen får
katalogens namn.
"""
import json
import pathlib
import sys

HAR = pathlib.Path(__file__).resolve().parent
# Avdelningarna är de som har egna underkategorier. De här är inga avdelningar.
PROMO = {"All Products", "Populära", "REA"}


def rakna(lista: list[dict], butik: dict) -> tuple[dict, dict, list[str]]:
    K = {k["id"]: k for k in butik["kat"]}
    namn = {k["namn"].strip(): k["id"] for k in butik["kat"]}
    if len(namn) != len(K):
        sys.exit("två kategorier har samma namn")
    far = {k["id"]: k["far"] for k in butik["kat"]}
    sokvag = {i: (K[far[i]]["namn"] + " > " if far[i] else "") + K[i]["namn"] for i in K}
    avdelningar = {i for i in K if not far[i] and K[i]["namn"] not in PROMO}
    varor = {v["id"]: v for v in butik["varor"] if v["synlig"]}
    till: dict[str, list[str]] = {}
    bort: dict[str, list[str]] = {}
    noterat: list[str] = []
    for rad in lista:
        v = varor.get(rad["id"])
        if not v:
            noterat.append(f"finns inte längre: {rad['slug']}")
            continue
        for k in rad["till"] + rad["bort"]:
            if k.strip() not in namn:
                sys.exit(f"okänd kategori: {k}")
        fore = set(v["k"])
        in_ = {namn[k.strip()] for k in rad["till"]} - fore
        ut_ = {namn[k.strip()] for k in rad["bort"]} & fore
        nu = (fore - ut_) | in_ | {far[i] for i in in_ if far[i]}
        for d in avdelningar & nu:
            hade = any(far.get(i) == d for i in fore)
            if hade and not any(far.get(i) == d for i in nu):
                nu.discard(d)
        if not any(far.get(i) for i in nu):
            sys.exit(f"{rad['slug']} skulle stå utan underkategori")
        if nu == fore:
            noterat.append(f"redan rätt: {rad['slug']}")
        for i in nu - fore:
            till.setdefault(sokvag[i], []).append(v["id"])
        for i in fore - nu:
            bort.setdefault(sokvag[i], []).append(v["id"])
    return till, bort, noterat


def main() -> None:
    butik = json.load(open(sys.argv[1], encoding="utf8"))
    runda = pathlib.Path(sys.argv[3]).resolve() if len(sys.argv) > 3 else HAR
    namn = "kategori-" + runda.name.split("-")[1]
    lista = json.load(open(runda / "varor.json", encoding="utf8"))
    till, bort, noterat = rakna(lista, butik)

    def rader(o: dict[str, list[str]]) -> str:
        return ",\n".join(f"  {json.dumps(k, ensure_ascii=False)}: {json.dumps(sorted(o[k]), separators=(',', ':'))}" for k in sorted(o))

    pathlib.Path(sys.argv[2]).write_text(
        '{\n "namn": ' + json.dumps(namn) + ',\n "last": ' + json.dumps(butik["tid"]) + ',\n "skapa": [],\n "till": {\n' + rader(till)
        + '\n },\n "bort": {\n' + rader(bort) + '\n },\n "dolj": [],\n "visa": []\n}\n', encoding="utf8")
    for r in noterat:
        print(r)
    berorda = {i for o in (till, bort) for l in o.values() for i in l}
    print(f"{len(lista)} varor i listan, {len(berorda)} berörs: {sum(map(len, till.values()))} länkar till, {sum(map(len, bort.values()))} bort")


if __name__ == "__main__":
    main()
