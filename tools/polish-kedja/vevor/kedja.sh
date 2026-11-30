#!/bin/bash
# kedja.sh runda:plan_sha256 ... — kör torr och sedan skriv för varje runda i följd. Väntar ut synkfönstren före varje skrivning.
# ☠️ Vänta aldrig på en bakgrundskedja med `kill -0 <pid>`: en klar process som ingen har läst av blir en zombie och `kill -0` lyckas för alltid, så kön står still.
# Kör hela kedjan i ETT skript som här, och starta den med nohup.
DIR="$(cd "$(dirname "$0")" && pwd)"
K="$DIR/kor.sh"
sakert() { h=$((10#$(date -u +%H))); m=$((10#$(date -u +%M))); if [ $m -ge 41 ] && [ $m -lt 58 ]; then return 1; fi; if [ $((h % 3)) -eq 0 ] && [ $m -ge 8 ] && [ $m -lt 33 ]; then return 1; fi; return 0; }
for par in "$@"; do
  runda="${par%%:*}"; sha="${par##*:}"
  "$K" "$runda" "$sha" torr || { echo "STOPP torr $runda"; exit 1; }
  until sakert; do sleep 20; done
  "$K" "$runda" "$sha" skriv || { echo "STOPP skriv $runda"; exit 1; }
done
echo KLAR
