# Mellandagsreans bilder

Skylten REA, snödrivan och flingorna i `public/tema/` ritas härifrån. Bilderna checkas in, så
det här behöver bara köras när något ska se annorlunda ut.

```
python3.13 -m venv /opt/render-venv
/opt/render-venv/bin/pip install bpy==5.2.5 numpy==2.5.5 pillow==13.0.0 shapely
cd tools/tema/mellandagsrea && mkdir -p ut
/opt/render-venv/bin/python skylt3d.py ut/skylt.png 1500 150      # tre minuter på fyra kärnor
/opt/render-venv/bin/python skyltfil.py ut/skylt.png ut           # lampornas sken, webp och avif
/opt/render-venv/bin/python driva3d.py ut/driva.png 2560 36       # en minut
/opt/render-venv/bin/python drivfil.py ut/driva.png ut            # tonar mot vitt nedåt
python3 flingor.py ut
```

Lägg filerna i `public/tema/` (skylten som `mellandag-rea…`). `lib/mellandagsrea.test.ts` fäller
en bild över 90 kB.

- Bokstäverna är streck med fast bredd, inte ett typsnitt: då vet skriptet var lamporna ska sitta.
- ☠️ Drivans brus går runt efter kamerans bredd. Bilden upprepas i sidled på breda skärmar, och
  utan det syns en skarv.
