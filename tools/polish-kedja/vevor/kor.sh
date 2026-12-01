#!/bin/bash
# kor.sh <runda> <plan_sha256> torr|skriv — kör ett läge av polish-write.yml mot grenen du står på, väntar ut körningen och skriver de viktiga loggraderna.
# Kräver `gh` med läsning och dispatch mot repot. Väntar tills ingen annan polish-write-körning pågår (en körning plus en väntande delar kön, och en ny dispatch
# avbryter den väntande). Skriver inte inne i synkfönstren: VEVOR-synken :45–:57 UTC (här :41–:57, så att körningen hinner klart) och Aosoms :12–:29 var tredje
# timme (00, 03, 06 …). Exit 2 = fönster, 3 = dispatchen föll, 1 = körningen föll.
R=${REPO:-Leonardaraz/fyndplats-cache-warmer}
BRANCH=${BRANCH:-$(git rev-parse --abbrev-ref HEAD)}
runda="$1"; sha="$2"; lage="$3"
until [ -z "$(gh api "repos/$R/actions/workflows/polish-write.yml/runs?per_page=5" --jq '.workflow_runs[]|select(.status!="completed")|.id')" ]; do sleep 6; done
h=$((10#$(date -u +%H))); m=$((10#$(date -u +%M)))
if [ "$lage" = skriv ]; then
  if [ $m -ge 41 ] && [ $m -lt 58 ]; then echo "VEVOR-synkfönster ($h:$m UTC): skriver inte"; exit 2; fi
  if [ $((h % 3)) -eq 0 ] && [ $m -ge 8 ] && [ $m -lt 33 ]; then echo "Aosoms synkfönster ($h:$m UTC): skriver inte"; exit 2; fi
fi
# ☠️ Följ bara körningar på DIN gren: två poleringssessioner delar repot, och den senaste körningen i hela listan kan vara den andras (runda 578, 2026-12-01 22:41:
# den andra sessionens dispatch kom tre sekunder efter min, och torrkörningens logg som skrevs ut var deras). Vänta också tills en NY körning syns på grenen.
RUNS="repos/$R/actions/workflows/polish-write.yml/runs?per_page=1&event=workflow_dispatch&branch=$BRANCH"
prev=$(gh api "$RUNS" --jq '.workflow_runs[0].id')
gh api -X POST repos/$R/actions/workflows/polish-write.yml/dispatches -f ref="$BRANCH" -f "inputs[runda]=$runda" -f "inputs[plan_sha256]=$sha" -f "inputs[lage]=$lage" || exit 3
r="$prev"
for i in $(seq 1 30); do sleep 4; r=$(gh api "$RUNS" --jq '.workflow_runs[0].id'); [ "$r" != "$prev" ] && break; done
[ "$r" != "$prev" ] || { echo "ingen ny körning syns på $BRANCH efter dispatchen"; exit 3; }
until [ "$(gh api repos/$R/actions/runs/$r --jq .status)" = completed ]; do sleep 8; done
c=$(gh api repos/$R/actions/runs/$r --jq .conclusion)
j=$(gh api repos/$R/actions/runs/$r/jobs --jq '.jobs[0].id')
echo "=== $runda $lage $r $c $(date -u +%H:%M:%S)"
gh api repos/$R/actions/jobs/$j/logs 2>/dev/null | grep -v "36;1m" | sed 's/^[0-9TZ:.-]* //' | grep -E "^== |Verifierade|AVBRUTET|FEL|hinder|fel |   recensioner" | cut -c1-240
[ "$c" = success ] || { echo "STOPP"; exit 1; }
