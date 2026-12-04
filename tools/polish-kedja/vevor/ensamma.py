#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ensamma.py: skär svaret från `syskon_ensamma.js` mot poolen och mot det som redan hanterats och skriver de ensamma utkast som aldrig prövats.

Användning: ensamma.py <svar från syskon_ensamma.js> <svar från pool.js>... [--scratch <katalog med vl*/cand och m_*.py>]

Poolsvaren är de sparade svaren från `pool.js` (en fil per saldofönster; raderna `id8|saldo|...` eller `id8|saldo`). Ett id räknas som hanterat
när det står i `tools/polish-gates/FLAGGADE-VEVOR.md` eller `FLAGGADE.md` utanför styckena *Syskon som återstår*, i någon rundkatalogs `ids.tsv`,
som en inläst `cand`-katalog eller som en `m_<id8>.py` i scratchpad. Skriver osedda ensamma utkast sorterade på saldo, utan titelsållning.
"""
import glob, os, re, sys

R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))


def sedda(txt):
    txt = "\n\n".join(p for p in txt.split("\n\n") if not p.lstrip().startswith("**Syskon som återstår"))
    return set(re.findall(r"(?<![0-9a-f])[0-9a-f]{8}(?![0-9a-f])", txt))


def main(argv):
    scratch = None
    if "--scratch" in argv:
        i = argv.index("--scratch")
        scratch = argv[i + 1]
        argv = argv[:i] + argv[i + 2:]
    likhet, pooler = argv[0], argv[1:]
    t = open(likhet, encoding="utf-8").read()
    i = t.find('"ut":"')
    j = t.find('","pad"', i)
    seg = t[i + 6:j] if (i >= 0 and j > i) else t[i + 6:]
    ensamma = [x.split("|") for x in seg.split("~") if re.match(r"^[0-9a-f]{8}\|", x)]
    pool = {}
    for f in pooler:
        for k, s in re.findall(r"([0-9a-f]{8})\|(\d+)", open(f, encoding="utf-8").read()):
            pool.setdefault(k, int(s))
    seen = set()
    for f in (R + "/tools/polish-gates/FLAGGADE-VEVOR.md", R + "/tools/polish-gates/FLAGGADE.md"):
        seen |= sedda(open(f, encoding="utf-8", errors="ignore").read())
    for f in glob.glob(R + "/tools/polish-assets/runda-vevor-*/ids.tsv"):
        for l in open(f, encoding="utf-8"):
            seen.add(l[:8])
    if scratch:
        for d in glob.glob(scratch + "/vl*/cand/*"):
            seen.add(os.path.basename(d)[:8])
        for f in glob.glob(scratch + "/vl*/m_*.py"):
            seen.add(os.path.basename(f)[2:10])
    i_pool = [x for x in ensamma if x[0] in pool]
    osedda = [x for x in i_pool if x[0] not in seen]
    print("ensamma utkast:", len(ensamma), "| i poolen:", len(i_pool), "| aldrig prövade:", len(osedda))
    for x in sorted(osedda, key=lambda x: -pool[x[0]]):
        print(x[0], "saldo=%s" % pool[x[0]], "likhet=%s%%" % x[1], "n3=%s" % x[2], "tal=%s" % x[4], "|", x[5])


if __name__ == "__main__":
    main(sys.argv[1:])
