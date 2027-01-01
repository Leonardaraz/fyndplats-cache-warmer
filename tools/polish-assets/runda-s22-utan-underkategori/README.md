# Runda S22: fem varor till rätt underkategori (2027-01-01)

**Läget: väntar på Leonards ja.** Inget är skrivet i Wix.

| Vara | Ligger i dag | Ska till |
|---|---|---|
| Fatpump med handvev i aluminium | Bil & Garage, Verkstadsutrustning | också Bygg & Renovering, Pumpar, som de fem andra fatpumparna |
| Fyra linjära ställdon 12 V | bara avdelningen Verktyg & Maskiner | Bygg & Renovering, El & installation, som de åtta andra ställdonen |

Tio länkar till och fyra bort. Inga nya sidor, så flytta före butikens nästa deploy
(`docs/claude/51-kategoristrukturen.md`).

Fatpumpen publicerades den 30 december, innan regeln för fatpumpar fanns i poleringen.
Ett av ställdonen publicerades i runda vevor-16 med bara avdelningen i planen, och de tre andra
står inte i någon plan här. Granskningarna den 30 och den 31 december missade dem, för ingen
regel nämnde ställdon.

## Körningen

Aldrig i synkfönstren: VEVOR minut 45–57 varje timme, Aosom :12–:29 var tredje timme (UTC).

```
cd tools/polish-assets/runda-s22-utan-underkategori
NODE_USE_ENV_PROXY=1 node ../runda-s20-kategoristruktur/las_butiken.mjs /tmp/varor-nu.json
python3 -I ../runda-s21-fel-hylla/bygg_flytt.py /tmp/varor-nu.json flytt.json .   # samma natt, commit och push
sha256sum flytt.json
```

Sedan workflowen "Kategori — flytta varor i en runda": steg `till` och sedan `bort`, varje steg
torr → skriv med antalet → verifiera. `flytt.json` här är räknad ur butikens läge 02:12 UTC den 1
januari. Kör kategorikollen efteråt: `utanUnderkategori` ska vara 0.
