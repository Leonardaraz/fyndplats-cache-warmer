#!/usr/bin/env python3
"""kor_logg.py <workflow.yml> <ref> <utfil> [nyckel=värde ...]: kör en workflow, väntar ut den och sparar jobbloggen (utan tidsstämplar) i <utfil>."""
import json, os, re, subprocess, sys
# kor_wf.py och kor_lankar.py ligger bredvid den här filen (en tidigare version pekade på scratchpad-kataloger som inte finns i en ny session).
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kor_lankar
wf, ref, ut = sys.argv[1:4]
p = subprocess.run([sys.executable, os.path.join(HERE, 'kor_wf.py'), wf, ref] + sys.argv[4:], capture_output=True, text=True)
try:
    r = json.loads(p.stdout.strip().splitlines()[-1])
except Exception:
    print('fel:', p.stdout[-400:], p.stderr[-400:]); sys.exit(1)
print({k: r.get(k) for k in ('ok', 'conclusion', 'id', 'url', 'sek', 'why')}, flush=True)
if not r.get('id'):
    sys.exit(1)
t = kor_lankar.logg(r['id'])
ANSI = re.compile(r'\x1b\[[0-9;]*m'); TS = re.compile(r'^\S+Z ')
t = '\n'.join(TS.sub('', ANSI.sub('', l.rstrip('\r'))) for l in t.split('\n'))
open(ut, 'w', encoding='utf-8').write(t)
print('logg sparad', len(t), 'tecken ->', ut)
