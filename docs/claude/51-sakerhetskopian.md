## Säkerhetskopian av produktsidorna (2026-12-26)

Wix egna kopior gäller samlingarna, inte produkterna. Namnen, texterna,
titlarna, metabeskrivningarna och bildtexterna på de 13 000 färdiga sidorna
fanns därför bara på produkterna själva, och en skrivning som blev fel på många
sidor gick inte att ångra (granskningen 2026-12-25, punkt 11).

Sedan tar motorn en kopia varje natt 01:00 UTC (`/api/cron/sakerhetskopia`,
`lib/sakerhetskopia/kopia.ts`): varje synlig produkt som Wix lämnar den, en rad
per produkt i en packad fil. Filen ligger i Vercels lagring (Blob), privat och
utanför Wix, och tar bort sig själv efter 30 dygn.

- ☠️ **Hellre ingen kopia än en halv.** Går en sida av katalogen inte att läsa,
  saknas markören fast det finns mer, eller läses färre än 5 000 produkter,
  sparas ingenting. Filen läses tillbaka och räknas, och är den trasig raderas
  den: annars hade den sett ut som en färsk kopia.
- Kopian bär inga inköpspriser och inga artikelnummer: `MERCHANT_DATA` hämtas
  aldrig.
- Utkast kopieras inte. De har leverantörens text och går att importera igen.
- Bildfilerna kopieras inte, bara vilka bilder sidan har och deras texter.
- Mätt 2026-12-26: 7,6 kB per produkt, alltså 130 läsningar om hundra och
  ungefär 100 MB opackat. 20 000 påhittade produkter packades på fem sekunders
  räknetid och 180 MB minne.

### Larmen

Ett mejl till `OPS_ALERT_EMAIL` när var tionde synlig vara försvunnit sedan
förra kopian (kopian tas ändå, och förra nattens finns kvar), och när ingen kopia
gått på 36 timmar. En enda natt som faller syns bara i loggen.

### Lägga tillbaka

Workflowen "Säkerhetskopia — ta, lista och lägg tillbaka":

1. `lista` visar vilka nätter som finns.
2. `torr` med produkternas id (högst 40) och fälten visar vad som skiljer sig.
3. `skriv` med torrkörningens antal i `bekrafta` lägger tillbaka det.

Fälten är `name`, `plainDescription`, `seoData` och `media`. Bara det som skiljer
sig skrivs, med fältmask och färsk revision, och varje sida läses om efteråt.

- ☠️ Priser, lager, synlighet, val och varianter rörs aldrig. Synkarna äger de två
  första, och ett gammalt pris hade varit fel.
- ☠️ Ett fält som är tomt i kopian läggs aldrig tillbaka.
- ☠️ En bildlista som saknar en bild ett färgval pekar på läggs inte tillbaka:
  valet hade tappat sin bild.
- En produkt som är helt raderad kommer inte tillbaka av sig själv. Kopian har
  allt som behövs för att skapa den på nytt, men kopplingen till leverantören i
  varuregistret får då göras om.

Kör `ta` före en ändring som skriver på många sidor.

### Lagret

Motorn behöver ett privat Blob-lager kopplat till projektet. Utan det svarar
rutterna 503 och ingenting larmar. Anropen görs med fetch i stället för
`@vercel/blob`, som drog med sig 24 andra paket för fyra anrop. Rubrikerna är
jämförda med paketets egna (3.0.1).
