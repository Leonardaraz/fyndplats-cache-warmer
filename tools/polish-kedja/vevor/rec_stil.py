#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""rec_stil.py <rundkatalog>...: prövar översättningarna i recensioner.json mot husets stilregler (lib/reviews/polering.ts, STIL) FÖRE push, så att
torrkörningen inte faller. Fäller tankstreck, semikolon, citattecken, tre punkter, AI-fraser (Sammantaget …), marknadsplats eller leverantör (VEVOR också),
budfirma, pris och säljare/kundtjänst. Runda 545 föll på en tre-punkter och ett Sammantaget. Exit 1 vid fynd. Kör med python3."""
import io, json, re, sys

STIL = [("tankstreck", r"[–—]| - "), ("semikolon", r";(?!-?[)(DPp])"), ("citattecken", r'["“”„«»]'), ("tre punkter", r"…|\.\.\."),
        ("AI-fras", r"\b(sammantaget|sammanfattningsvis|helt och hållet|förhållandet mellan pris och kvalitet|kan varmt rekommenderas|ett riktigt blickfång)\b"),
        ("marknadsplats eller leverantör", r"\b(aliexpress|ali express|alibaba|amazon|temu|ebay|aosom|vevor|homcom|outsunny|pawhut|aiyaplay|vinsetto|kleankin|zonekiz|sportnow|durhand)\b"),
        ("budfirma", r"\b(dhl|ups|postnord|gls|dpd|hermes|bring|schenker|inpost|fedex|budbee|instabox|early bird)\b"),
        ("pris", r"\d\s*(?:kr|kronor|sek|eur|euro|usd|dollar|pln)(?![a-zåäö])|\d\s*(?:€|\$|zł)|[€$]\s*\d"),
        ("säljare eller kundtjänst", r"(?<![a-zåäö])(?:säljaren|säljare|kundtjänst|kundtjänsten|kundservice)(?![a-zåäö])")]
fel = 0
for rot in sys.argv[1:]:
    r = json.load(io.open(rot.rstrip('/') + '/recensioner.json', encoding='utf-8'))
    for kort, v in r.items():
        for rid, t in v.get('oversatt', {}).items():
            for namn, rx in STIL:
                if re.search(rx, t, re.I):
                    print(f'{rot} {kort} {rid}: {namn}')
                    fel += 1
print('FEL', fel)
sys.exit(1 if fel else 0)
