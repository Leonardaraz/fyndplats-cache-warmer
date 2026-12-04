#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""drift.py: driftkontroll. Stämmer livekatalogen med det rundorna skrev?

Användning: drift.py <svar>... [--ref origin/gren]... [--regate] [--ut resultat.json]

<svar> är sparade svar från `katalog_las.js` i läget fingeravtryck (en fil per anrop; verktygets fil med fältet `rader`, klippt före fältet
*pad*) eller en JSON-fil med samma `rader`. Per sida jämförs livesidans texthash, textlängd och namn/adress/SEO-hash med ALLA kända skrivna
tillstånd: varje runda på den här grenen som har `vantat-hash.tsv` (text) samt `namn.tsv`, `slugs.txt` och `seo.tsv` (namn, adress och SEO),
och varje runda på de grenar som anges med --ref (de kataloger som skiljer sig från HEAD, lästa med `git cat-file --batch`). En sida är
*förklarad* när något känt tillstånd har samma text och samma namn, adress och SEO. Bara den sista numeriska rundan räcker inte: sidor har
senare rundor med kataloger som `557b` eller `rattning-pund` (runda 630).

Utskrift: antal sidor med känt tillstånd, hur många som är helt lika, har annan SEO men samma text, har annan text och inte syns, samt samma
räkning för rundor vars katalognamn har `vevor` i sig. --regate kör dagens `GRINDAR` ur `tools/polish-gates/gatelib.py` på de html-filer
som är livesidornas nuvarande text (rundans hash lika med livehashen) och skriver träffarna per grind.

Hashen är FNV-1a över 64 bitar av UTF-8, samma som `fnv` i `gatelib.py`; namn/adress/SEO-hashen är hashen av `namn\\nadress\\nSEO-titel\\nbeskrivning`.
"""
import collections, json, os, re, subprocess, sys

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
BASE = os.path.join(REPO, "tools", "polish-assets")


def fnv(s):
    h = 0xcbf29ce484222325
    for c in s.encode("utf-8"):
        h ^= c
        h = (h * 0x100000001b3) & 0xFFFFFFFFFFFFFFFF
    return format(h, "016x")


def las_svar(sokvag):
    t = open(sokvag, encoding="utf-8").read()
    i = t.index("{")
    j = t.find(',"pad":"')
    return json.loads(t[i:j] + "}" if j > 0 else t[i:])


def las_live(filer):
    live = {}
    for f in filer:
        for rad in las_svar(f)["rader"].split("~"):
            a, h, l, fp = rad.split("|")
            live[a] = (h, int(l), fp)
    return live


def rader(txt):
    ut = {}
    for rad in (txt or "").splitlines():
        if rad.strip():
            p = rad.split("\t")
            ut[p[0]] = p[1:]
    return ut


def slugs(txt):
    ut = {}
    for rad in (txt or "").splitlines():
        p = rad.split(None, 1)
        if len(p) == 2:
            ut[p[0]] = p[1].strip()
    return ut


def lagg_till(tillstand, kalla, katalog, vh, nm, sl, se):
    for a, v in vh.items():
        if not v:
            continue
        fp = None
        if a in nm and a in sl and a in se and len(se[a]) >= 2:
            fp = fnv(nm[a][0] + "\n" + sl[a] + "\n" + se[a][0] + "\n" + se[a][1])
        tillstand.setdefault(a, []).append((kalla, katalog, v[0], fp))


def tillstand_head():
    t = {}
    for dd in sorted(os.listdir(BASE)):
        p = os.path.join(BASE, dd)
        if not os.path.isfile(os.path.join(p, "vantat-hash.tsv")):
            continue

        def rd(f):
            q = os.path.join(p, f)
            return open(q, encoding="utf-8").read() if os.path.exists(q) else ""
        lagg_till(t, "HEAD", dd, rader(rd("vantat-hash.tsv")), rader(rd("namn.tsv")), slugs(rd("slugs.txt")), rader(rd("seo.tsv")))
    return t


def tillstand_gren(t, ref):
    namn = subprocess.run(["git", "-C", REPO, "diff", "--name-only", f"HEAD...{ref}", "--", "tools/polish-assets"], capture_output=True, text=True).stdout.splitlines()
    kataloger = sorted({n.split("/")[2] for n in namn if n.count("/") >= 3})
    onskade = [(dd, f) for dd in kataloger for f in ("vantat-hash.tsv", "namn.tsv", "slugs.txt", "seo.tsv")]
    inp = "".join(f"{ref}:tools/polish-assets/{dd}/{f}\n" for dd, f in onskade)
    buf = subprocess.run(["git", "-C", REPO, "cat-file", "--batch"], input=inp.encode("utf-8"), capture_output=True).stdout
    pos, text = 0, {}
    for dd, f in onskade:
        nl = buf.index(b"\n", pos)
        huvud = buf[pos:nl].decode()
        pos = nl + 1
        if huvud.endswith("missing"):
            text[(dd, f)] = ""
            continue
        storlek = int(huvud.split()[-1])
        text[(dd, f)] = buf[pos:pos + storlek].decode("utf-8")
        pos += storlek + 1
    antal = 0
    for dd in kataloger:
        if text[(dd, "vantat-hash.tsv")]:
            lagg_till(t, ref.replace("origin/", "")[:14], dd, rader(text[(dd, "vantat-hash.tsv")]), rader(text[(dd, "namn.tsv")]), slugs(text[(dd, "slugs.txt")]), rader(text[(dd, "seo.tsv")]))
            antal += 1
    print(f"{ref}: {antal} rundor med vantat-hash som skiljer sig från HEAD")


def klassa(tillstand, live, filter_katalog=None):
    ut = {"lika": 0, "seo": [], "text": [], "osynliga": []}
    for a, sts in sorted(tillstand.items()):
        if filter_katalog:
            sts = [s for s in sts if filter_katalog in s[1]]
            if not sts:
                continue
        if a not in live:
            ut["osynliga"].append(a)
            continue
        h, _l, fp = live[a]
        lika_text = [s for s in sts if s[2] == h]
        if not lika_text:
            ut["text"].append((a, [(s[0], s[1]) for s in sts][-3:]))
        elif any(s[3] == fp for s in lika_text):
            ut["lika"] += 1
        else:
            ut["seo"].append((a, [(s[0], s[1]) for s in lika_text]))
    return ut


def regate(live):
    sys.path.insert(0, os.path.join(REPO, "tools", "polish-gates"))
    from gatelib import GRINDAR, kropp
    aktuella = {}
    for dd in sorted(os.listdir(BASE)):
        p = os.path.join(BASE, dd, "vantat-hash.tsv")
        if "vevor" not in dd or not os.path.isfile(p):
            continue
        for rad in open(p, encoding="utf-8"):
            d = rad.rstrip("\n").split("\t")
            if len(d) >= 2 and d[0][:8] in live and live[d[0][:8]][0] == d[1]:
                f = os.path.join(BASE, dd, d[0][:8] + ".html")
                if os.path.isfile(f):
                    aktuella[d[0][:8]] = f
    traffar = collections.defaultdict(list)
    for a, f in sorted(aktuella.items()):
        k = kropp(open(f, encoding="utf-8").read())
        for namn, m in GRINDAR:
            for x in re.finditer(m, k):
                traffar[namn].append((a, x.group(0)[:40], k[max(0, x.start() - 40):x.end() + 40].strip().replace("\n", " ")))
    print(f"omgrindning: {len(aktuella)} sidor vars nuvarande text är en html-fil i en runda, träffar per grind: {({n: len(v) for n, v in traffar.items()} or 0)}")
    for n, v in traffar.items():
        for x in v[:10]:
            print("  ", n, x)
    return traffar


def main(argv):
    refs, filer, gate, ut = [], [], False, None
    i = 0
    while i < len(argv):
        if argv[i] == "--ref":
            refs.append(argv[i + 1]); i += 2
        elif argv[i] == "--regate":
            gate = True; i += 1
        elif argv[i] == "--ut":
            ut = argv[i + 1]; i += 2
        else:
            filer.append(argv[i]); i += 1
    if not filer:
        print(__doc__)
        return 2
    live = las_live(filer)
    print("live:", len(live), "sidor")
    t = tillstand_head()
    for r in refs:
        tillstand_gren(t, r)
    print("id8 med känt tillstånd:", len(t))
    alla = klassa(t, live)
    vevor = klassa(t, live, "vevor")
    for namn, k in (("alla kända", alla), ("rundor med vevor i katalognamnet", vevor)):
        print(f"{namn}: lika {k['lika']}, annan SEO/namn/adress med lika text {len(k['seo'])}, annan text {len(k['text'])}, syns inte {len(k['osynliga'])}")
    for a, r in vevor["seo"]:
        print("  SEO/namn/adress:", a, r)
    for a, r in vevor["text"]:
        print("  TEXT:", a, r)
    traffar = regate(live) if gate else None
    if ut:
        json.dump({"alla": alla, "vevor": vevor, "regate": traffar}, open(ut, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
