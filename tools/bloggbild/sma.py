#!/usr/bin/env python3
"""Bloggomslagens mindre versioner: public/blog-*.jpg -> public/blogg-sma/.

    python3 tools/bloggbild/sma.py

Omslagen i /public är 1 200 till 1 800 punkter breda och går ut orörda, för de
kan inte skalas om på vägen (lib/image-loader.ts). På /blogg visas tretton
kort, och då hämtar telefonen tretton stora filer. Här blir varje omslag 800
och 1 200 punkter brett i WebP, i kortens form 40:21 (lokalaBredder i
lib/blogg-amnen.ts). Kör om den när ett inlägg får ett nytt omslag i /public:
lib/blogg-amnen.test.ts fäller annars.
"""
import glob, os, re
from PIL import Image

ROT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")
UT = os.path.join(ROT, "public/blogg-sma")
W, H = 40, 21
BREDDER = (800, 1200)
# Hur långt ner utsnittet börjar när bilden är högre än formen (0 = överst).
HOJD = {"blog-sa-hjalper-vi-dig": 0.25}

os.makedirs(UT, exist_ok=True)
behall = set()
for md in sorted(glob.glob(os.path.join(ROT, "content/blog/*.md"))):
    m = re.search(r"^cover:\s*[\"']?(/[^\s\"']+)", open(md, encoding="utf8").read(), re.M)
    if not m:
        continue
    kalla = os.path.join(ROT, "public", m.group(1).lstrip("/"))
    namn = os.path.splitext(os.path.basename(kalla))[0]
    im = Image.open(kalla).convert("RGB")
    b, h = im.size
    if b * H > h * W:
        nb = round(h * W / H); x = (b - nb) // 2; im = im.crop((x, 0, x + nb, h))
    else:
        nh = round(b * H / W); y = round((h - nh) * HOJD.get(namn, 0.5)); im = im.crop((0, y, b, y + nh))
    for bredd in BREDDER:
        fil = f"{namn}-{bredd}.webp"
        im.resize((bredd, round(bredd * H / W)), Image.LANCZOS).save(os.path.join(UT, fil), "WEBP", quality=78, method=6)
        behall.add(fil)
for f in os.listdir(UT):
    if f not in behall:
        os.remove(os.path.join(UT, f))
print(len(behall), "bilder,", sum(os.path.getsize(os.path.join(UT, f)) for f in behall) // 1024, "kB")
