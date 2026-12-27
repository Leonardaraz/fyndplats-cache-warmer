# Frågan "Vad visas på bilderna?" är borttagen ur produkttexterna

Leonards ja 2026-12-24. Frågan stod sist under "Vanliga frågor", och svaret
beskrev bilderna som redan syns högst upp på sidan ("Bilderna visar skåpet
framifrån och från sidan"). Ingen kund frågar det.

- **Borttagen:** frågan och svaret, och ingenting annat i texten. Var den ensam
  under "Vanliga frågor" togs rubriken också bort.
- **Kvar i ny form:** ett svar som sa att något på bilderna inte ingår blev i
  stället svaret på "Vad ingår inte?": "Mattan på bilderna ingår inte." Alla
  3 400 gamla svar gicks igenom efter sådana besked. På 14 sidor behövdes det,
  och de svaren är skrivna för hand efter varans egen text (`egna-svar.cjs`).
  Dyker ett nytt sådant svar upp rör regeln inte sidan utan säger till.
- **Orörda:** riktiga frågor som nämner bilderna, till exempel "Ingår tygkåpan
  som syns på bilderna?".
- Nya texter med frågan stoppas av spärren KÄLLPRAT i
  `tools/polish-gates/gatelib.py`.

## Filerna

| fil | vad |
|---|---|
| `regel.cjs` | regeln: en text in, en text ut, utan moduler |
| `prov.cjs` | proven, även av själva skrivningen mot en låtsasbutik med 1 760 riktiga texter |
| `bygg-anrop.cjs` | bygger koden som läser eller skriver i Wix, med regeln inklistrad ordagrant |
| `egna-svar.cjs` | de 14 svar som skrivits för hand |
| `spara.cjs` | sparar de gamla svaren ur läsningen |
| `gamla-svar.jsonl` | de 3 400 gamla svaren, lästa 2026-12-24 kl 10:32: adress, plats i texten, det gamla svaret, det nya svaret eller null |
| `aterstall.cjs` | lägger tillbaka frågan där den stod |

## Så skrevs de

Bara `plainDescription`, 100 produkter per anrop
(`stores/v3/bulk/products/update`) med produktens revision, och varje text lästes
tillbaka och jämfördes. En produkt som någon annan hann ändra får
`INVALID_REVISION` och tas i nästa varv. Aldrig i synkarnas fönster: anropet
vägrar själv.

## Utfallet 2026-12-24

3 400 av 3 400 texter skrivna i sex anrop mellan 10:36 och 11:22 svensk tid, alla
lästa tillbaka och lika den planerade texten. Provet på två varor visade att bara
`plainDescription` ändras. Omläsningen kl 11:24 av alla 13 708 synliga varor: ingen
har frågan, 14 har "Vad ingår inte?", och ingen sida har en tom flik.
