#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""kallor_extra.py <rundkatalog> <arbetskatalog> <värd-id8> <givare-id8:etikett> [<givare-id8:etikett> ...]

En sammanslagen VEVOR-sida (VEVOR-sammanslagningen) får bara värdens källor av `bygg_runda.py`: utkastets egen text, namnet, punkterna ur `ut.json` och
`matt`. Givarnas namn, punkter och specifikationsrader (storleken, färgen eller längden, och vikten) måste ändå finnas i `kallor.json`, annars fäller
siffergrinden varje siffra som bara givaren har (32 mm och 1,26 tum när värden är 25 mm). Det här skriptet lägger ett källblock per givare efter värdens
(namn, punkter och specifikation), med samma rensningar som `bygg_runda.py` gör: intervall som 100-600 blir 100 till 600, 6x1 blir 6 x 1, 3V2 blir 3 V 2 och
en modellkod blir `[modellkod]`. Rader med modellens eller artikelnumrets etikett tas bort ur punkter och specifikation.

Givarna ska vara inlästa med `ingest.py` FÖRE sammanslagningen: efteråt är givarens mappning tömd på sin artikel (`supplierProductId` är tom), så en ny läsning
ger ingen avläsning. Arbetskatalogens `cand/<id8>/data.json` (namnet) och `ut.json` (punkter och spec) används. Etiketten är värdet på givarens axel, till exempel
`32 mm`, och står bara i blockrubriken.

Kör efter `bygg_runda.py`, från repots rot: `python3 tools/polish-kedja/vevor/kallor_extra.py tools/polish-assets/runda-vevor-622 <arbetskatalog> ad9310b1 037cad6c:"32 mm" 89568c42:"58 mm"`
(arbetskatalogen är den som har `cand/`). Körs den en andra gång skriver den ingenting, eftersom blocken redan finns. Kör med python3."""
import json
import os
import re
import sys

MODELL = re.compile(r'model|artikel|item\s*no|produktnummer', re.I)


def main():
    if len(sys.argv) < 5:
        sys.exit(__doc__)
    rot, arb, vard = sys.argv[1], sys.argv[2], sys.argv[3]
    givare = [a.split(':', 1) if ':' in a else (a, '') for a in sys.argv[4:]]
    fil = os.path.join(rot, 'kallor.json')
    K = json.load(open(fil, encoding='utf-8'))
    if vard not in K:
        sys.exit(f'{vard} finns inte i {fil}')
    if '=== källa: syskonutkast' in K[vard]:
        print('syskonutkasten är redan inlagda')
        return
    txt = ''
    for g, etikett in givare:
        d = json.load(open(f'{arb}/cand/{g}/data.json', encoding='utf-8'))
        u = json.load(open(f'{arb}/cand/{g}/ut.json', encoding='utf-8'))
        suff = f' (storleken eller värdet {etikett})' if etikett else ''
        txt += f'=== källa: syskonutkast {g}{suff}, namn ===\n{d["name"]}\n'
        pk = [x for x in (u.get('punkter') or []) if not MODELL.search(x)]
        if pk:
            txt += f'=== källa: syskonutkast {g}, punkter på VEVOR:s sida ===\n' + '\n'.join(pk) + '\n'
        spec = [r for r in u.get('spec', []) if not MODELL.search(str(r[0]))]
        txt += f'=== källa: syskonutkast {g}, specifikationen ===\n' + '\n'.join(f'{a}: {b}' for a, b in spec) + '\n'
    txt = re.sub(r'\b(\d{3})-(\d{3})\b', r'\1 till \2', txt)
    txt = re.sub(r'(?<=\d)x(?=\d)', ' x ', txt)
    txt = re.sub(r'\b(\d)([A-Za-z])(\d)\b', r'\1 \2 \3', txt)
    txt = re.sub(r'\b[A-Z]{1,4}-\d{1,4}[A-Z]?\b', '[modellkod]', txt)
    K[vard] = K[vard].rstrip('\n') + '\n' + txt
    json.dump(K, open(fil, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'la in {len(givare)} syskonutkast i {fil}: {len(txt)} tecken')


if __name__ == '__main__':
    main()
