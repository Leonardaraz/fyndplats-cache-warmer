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
    assert abs(b / h - W / H) < 0.02, f"{namn} är {b} × {h}. Beskär originalet till 40:21 först, så att alla tre storlekarna visar samma sak."
    for bredd in BREDDER:
        fil = f"{namn}-{bredd}.webp"
        im.resize((bredd, round(bredd * H / W)), Image.LANCZOS).save(os.path.join(UT, fil), "WEBP", quality=78, method=6)
        behall.add(fil)
for f in os.listdir(UT):
    if f not in behall:
        os.remove(os.path.join(UT, f))
print(len(behall), "bilder,", sum(os.path.getsize(os.path.join(UT, f)) for f in behall) // 1024, "kB")
