#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ingest_familj.py <arbetskatalog> <svar1.txt> [<svar2.txt> ...]: läser hamta_familj.js-svar (filer som verktyget sparat) och bygger
<arbetskatalog>/cand/<id8>/ för varje familjesida:

  data.json           sidan (utkastet): namn, adress, text, galleri (items), varianter (med art = index i arts), val (options med länkade bilder)
  ut_<i>.json         VEVOR-avläsningen för artikel i (utan modellrader i specifikationen); art-index 0 är den första varianten
  valbilder.json      per option och val: de galleripositioner (1-baserade) som valet länkar till, och positionerna ingen länkar (delade foton)
  d<pos>.jpg          galleriets bilder i galleriets ordning (position 1 är huvudbilden)
  v<i>_<n>.jpg        VEVOR:s bilder för artikel i, i avläsningens ordning (infografik, måttbild)
  sheet_d_<id8>.jpg   kontaktark över hela galleriet (fyra kolumner, nummer = galleriposition)
  sheet_v_<id8>_<i>.jpg  kontaktark över artikel i:s VEVOR-bilder

☠️ Avläsningens bildadresser bär artikelnumret. De ligger bara i ut_<i>.json i arbetskatalogen (scratchpaden), aldrig i repot, och bilderna
sparas under egna namn. Modellrader (Modell, Artikel…, Produktmodell) tas bort ur spec. Kör med /usr/bin/python3 (PIL)."""
import concurrent.futures as cf, json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parse_ut import las
from PIL import Image, ImageDraw, ImageFont

ROT = sys.argv[1]
MODELL = re.compile(r'model|artikel|item\s*no|produktnummer', re.I)


def hamta(url, fil):
    if os.path.exists(fil) and os.path.getsize(fil) > 2000:
        return True
    for _ in range(3):
        r = subprocess.run(['curl', '-sS', '-L', '--max-time', '45', '-o', fil, url], capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(fil) and os.path.getsize(fil) > 2000:
            try:
                Image.open(fil).verify()
                return True
            except Exception:
                pass
    return False


def ark(filer, ut, kol, cell=400):
    rader = (len(filer) + kol - 1) // kol
    S = Image.new('RGB', (kol * cell, rader * cell), 'white')
    dr = ImageDraw.Draw(S)
    try:
        f = ImageFont.load_default(size=34)
    except TypeError:
        f = ImageFont.load_default()
    for i, (nr, fil) in enumerate(filer):
        x, y = (i % kol) * cell, (i // kol) * cell
        try:
            im = Image.open(fil).convert('RGB')
            im.thumbnail((cell - 6, cell - 6))
            S.paste(im, (x + 3 + (cell - 6 - im.width) // 2, y + 3 + (cell - 6 - im.height) // 2))
        except Exception:
            dr.text((x + 20, y + 20), 'saknas', fill='red', font=f)
        dr.rectangle([x, y, x + 62, y + 42], fill='black')
        dr.text((x + 6, y + 2), str(nr), fill='yellow', font=f)
        dr.rectangle([x, y, x + cell - 1, y + cell - 1], outline='#999999')
    S.save(ut, quality=88)


jobb = []
poster = []
for fil in sys.argv[2:]:
    d = las(fil)
    for x in d['data']:
        k = x['fullid'][:8]
        u = d['ut'].get(k, {})
        mapp = f'{ROT}/cand/{k}'
        os.makedirs(mapp, exist_ok=True)
        json.dump(x, open(f'{mapp}/data.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        midpos = {it['mid']: i for i, it in enumerate(x['items'], 1)}
        vb = {'options': [], 'olankade': []}
        lankade = set()
        for o in x['options']:
            vals = []
            for namn, lm in zip(o['v'], o['lm']):
                pos = sorted(midpos[m] for m in lm if m in midpos)
                lankade.update(pos)
                vals.append({'val': namn, 'positioner': pos})
            vb['options'].append({'axel': o['n'], 'val': vals})
        vb['olankade'] = [p for p in range(1, len(x['items']) + 1) if p not in lankade]
        json.dump(vb, open(f'{mapp}/valbilder.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        for i, it in enumerate(x['items'], 1):
            jobb.append((f'https://static.wixstatic.com/media/{it["id"]}', f'{mapp}/d{i}.jpg'))
        arts = u.get('arts', [])
        for a in arts:
            a['spec'] = [r for r in a.get('spec', []) if not MODELL.search(str(r[0]))]
            json.dump(a, open(f'{mapp}/ut_{a["i"]}.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            for n, b in enumerate(a.get('bilder', []), 1):
                jobb.append((b['url'], f'{mapp}/v{a["i"]}_{n:02d}.jpg'))
        json.dump(u.get('map', {}), open(f'{mapp}/map.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        poster.append((k, mapp, len(x['items']), arts))
with cf.ThreadPoolExecutor(6) as ex:
    res = list(ex.map(lambda a: hamta(*a), jobb))
print(f'{sum(res)} av {len(res)} bilder hämtade')
for k, mapp, nd, arts in poster:
    if nd:
        ark([(i, f'{mapp}/d{i}.jpg') for i in range(1, nd + 1)], f'{mapp}/sheet_d_{k}.jpg', 4, 330)
    for a in arts:
        nv = len(a.get('bilder', []))
        if nv:
            ark([(n, f'{mapp}/v{a["i"]}_{n:02d}.jpg') for n in range(1, nv + 1)], f'{mapp}/sheet_v_{k}_{a["i"]}.jpg', 4, 330)
        else:
            print(k, f'artikel {a["i"]} har ingen VEVOR-avläsning (inga bilder): sidan kan inte verifieras och väljs inte')
    saknas = [f'd{n}' for n in range(1, nd + 1) if not os.path.exists(f'{mapp}/d{n}.jpg')]
    print(k, 'galleri', nd, 'artiklar', len(arts), 'saknas', saknas)
