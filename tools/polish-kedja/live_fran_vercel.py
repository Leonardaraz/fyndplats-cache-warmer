#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""live_fran_vercel.py <rundkatalog-namn> <fil> [<fil> ...]: lägger live-sidor hämtade med Vercel-kopplingens inloggade hämtning i `live/<id8>.html`.

☠️ Runda 584 (2026-12-03): butikens adress svarade med Vercels utmaning (`403`, `x-vercel-mitigated: challenge`, `retry-after: 30`) på varje hämtning från
`hamta-live.sh`, också efter tio minuter, och en enkel `curl` gav samma svar. `web_fetch_vercel_url` (Vercel-kopplingen) hämtar däremot sidan med HTTP 200
och sparar svaret i en fil när det är stort: `{"success": true, "status": 200, "text": "<!DOCTYPE html>..."}` under
`/root/.claude/projects/<projekt>/<session>/tool-results/mcp-Vercel-web_fetch_vercel_url-<tid>-<id>.txt`. Det här skriptet läser sådana filer, hittar
sidans adress i `<link rel="canonical">`, slår upp id8 i `<rundkatalog>/slugs.txt` och skriver `<rundkatalog>/live/<id8>.html`, som `livegrind.py`,
`livekoll.py` och egna kontroller läser som vanligt. Galleriet mäts fortfarande med `live-galleri.mjs` (en webbläsare kom förbi utmaningen).

Gör så här: ett `web_fetch_vercel_url` per sida (adressen `https://www.fyndplats.se/produkt/<slug>`), kopiera inte svaret för hand, och kör sedan
`python3 tools/polish-kedja/live_fran_vercel.py runda-vevor-NNN <filerna>`. Skriptet skriver en rad per sida och avslutar med utgångskod 1 om en sida saknas
i slugs.txt, inte svarade 200 eller om någon sida i slugs.txt inte fick någon fil. Inga artikelnummer eller bildadresser skrivs ut."""
import json
import os
import re
import sys

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    rd = os.path.join(REPO, 'tools', 'polish-assets', sys.argv[1])
    slugs = {}
    for rad in open(os.path.join(rd, 'slugs.txt'), encoding='utf-8'):
        d = rad.split()
        if len(d) == 2:
            slugs[d[1]] = d[0]
    os.makedirs(os.path.join(rd, 'live'), exist_ok=True)
    fel = 0
    klara = set()
    for fil in sys.argv[2:]:
        try:
            d = json.load(open(fil, encoding='utf-8'))
        except (OSError, ValueError) as e:
            print(f'{os.path.basename(fil)}: kan inte läsas ({e})')
            fel += 1
            continue
        html = d.get('text') or ''
        m = re.search(r'<link rel="canonical" href="[^"]*/produkt/([^"/?#]+)"', html)
        slug = m.group(1) if m else None
        t = re.search(r'<title[^>]*>(.*?)</title>', html, re.S)
        if d.get('status') != 200 or not slug or slug not in slugs:
            print(f'{os.path.basename(fil)}: status {d.get("status")}, slug {slug}: hoppas över')
            fel += 1
            continue
        id8 = slugs[slug]
        with open(os.path.join(rd, 'live', id8 + '.html'), 'w', encoding='utf-8') as f:
            f.write(html)
        klara.add(id8)
        print(f'{id8} {slug} HTTP {d["status"]} {len(html)} tecken, titel: {(t.group(1) if t else "?").strip()[:70]}')
    saknas = sorted(set(slugs.values()) - klara)
    if saknas:
        print('saknar fil för:', ' '.join(saknas))
        fel += 1
    sys.exit(1 if fel else 0)


if __name__ == '__main__':
    main()
