#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""butik_stickprov.py: stämmer butikens HTML med det rundorna skrev?

Användning: butik_stickprov.py [--fran N] [--till N] [--antal N] [--fro N] [--trad N]

Hämtar `https://www.fyndplats.se/produkt/<slug>` för varje VEVOR-sida vars senaste numeriska runda (`runda-vevor-N`) ligger mellan --fran och
--till (standard alla), eller ett slumpurval om --antal sidor (frö --fro, standard 630), och jämför med rundans filer: HTTP 200, `<title>` lika med
SEO-titeln i `seo.tsv` och `canonical` på sidans egen adress (slugen i `slugs.txt`). Det som avviker skrivs ut och sparas i JSON-form på
standard ut (rad som börjar med JSON:).

Mätt 2026-12-04 (runda vevor-630): alla 2 881 sidor på 4 minuter, 2 873 lika, 3 gamla adresser som omdirigerar (308) till rätt sida och 5 med en nyare
titel än rundans fil (fyra titelplaner och en senare runda på en annan gren: butiken visar då Wix-datat, inte rundans fil). En sida som skrivits för mindre än en timme sedan kan visa en gammal
render (ISR), och en gammal adress efter en slugändring kan svara 200 med en gammal render i över en timme (se `docs/polish/vevor.md`).

Hämtningen är en vanlig `curl` mot den publika butiken, sex åt gången. Svarar butiken med en utmaning (403 eller 429) fler än fem gånger avbryts körningen.
"""
import concurrent.futures as cf
import html
import json
import os
import random
import re
import subprocess
import sys

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
BASE = os.path.join(REPO, "tools", "polish-assets")


def argument(namn, standard=None):
    if namn in sys.argv:
        return int(sys.argv[sys.argv.index(namn) + 1])
    return standard


def sista_runda_per_sida(fran, till):
    sista = {}
    for dd in sorted(os.listdir(BASE)):
        m = re.fullmatch(r"runda-vevor-(\d+)", dd)
        if not m or not (fran <= int(m.group(1)) <= till):
            continue
        p = os.path.join(BASE, dd)
        try:
            sl = {r.split()[0]: r.split()[1] for r in open(p + "/slugs.txt", encoding="utf-8") if len(r.split()) == 2}
            se = {r.split("\t")[0]: r.rstrip("\n").split("\t") for r in open(p + "/seo.tsv", encoding="utf-8") if r.strip()}
        except FileNotFoundError:
            continue
        for a, slug in sl.items():
            if a in se and len(se[a]) >= 2:
                sista[a] = (int(m.group(1)), slug, se[a][1])
    return sista


def hamta(post):
    a, (n, slug, titel) = post
    r = subprocess.run(["curl", "-sS", "--max-time", "40", "-w", "\n%{http_code} %{redirect_url}", f"https://www.fyndplats.se/produkt/{slug}"], capture_output=True, text=True)
    kod, _, mal = r.stdout.rsplit("\n", 1)[-1].partition(" ")
    body = r.stdout[:r.stdout.rfind("\n")]
    tm = re.search(r"<title>([^<]*)</title>", body)
    cm = re.search(r'<link rel="canonical" href="([^"]+)"', body)
    return a, n, slug, kod, html.unescape(tm.group(1)) if tm else None, cm.group(1) if cm else None, titel, mal.replace("https://www.fyndplats.se", "")


def main():
    fran, till = argument("--fran", 1), argument("--till", 10 ** 9)
    sidor = sista_runda_per_sida(fran, till)
    antal = argument("--antal")
    if antal:
        random.seed(argument("--fro", 630))
        sidor = {k: sidor[k] for k in random.sample(sorted(sidor), min(antal, len(sidor)))}
    print("sidor:", len(sidor))
    ok, fel, omdirigerade, utmaningar = 0, [], [], 0
    with cf.ThreadPoolExecutor(argument("--trad", 6)) as ex:
        for a, n, slug, kod, titel_live, canonical, titel, mal in ex.map(hamta, sorted(sidor.items())):
            if kod in ("403", "429"):
                utmaningar += 1
                if utmaningar > 5:
                    print("butiken svarar med en utmaning, avbryter")
                    break
            if kod in ("301", "308"):
                omdirigerade.append([a, n, kod, slug, mal])
            elif kod == "200" and titel_live is not None and titel_live.strip() == titel.strip() and canonical is not None and canonical.endswith("/produkt/" + slug):
                ok += 1
            else:
                fel.append([a, n, kod, (titel_live or "")[:80], titel[:80], (canonical or "")[-70:]])
    print("lika:", ok, "omdirigerade:", len(omdirigerade), "avvikande:", len(fel))
    for o in omdirigerade[:20]:
        print("  omdirigerad (gammal adress, kontrollera att målet är rätt):", o)
    for f in fel[:40]:
        print("  avviker:", f)
    print("JSON:", json.dumps({"avvikande": fel, "omdirigerade": omdirigerade}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
