# Motorn: orderuppslaget öppnar variantens VEVOR-sida (order 10383, 2026-12-07)

Patch mot `main` (bas `009f21aa6`), **PR #958** (gren
`claude/motor-orderlank-vevor`, 2026-12-07). Förhandsbygget var READY, testerna
13 av 13 och `tsc --noEmit` utan fel. **Mergad 2026-12-07 11:29:42 UTC som
`b029917e1`** efter Leonards ja ("merga 958 om den inte nollar butikens cache").
Bygget på merge-commiten kontrollerades i commit-statusen: motorprojektet
*Deployment has completed*, butiksprojektet *Canceled by Ignored Build Step*, så
butikens cache är orörd. Motorkoden fick inte ligga på poleringsgrenen: den
ligger en månad efter `main` i koden och PR #896 har mergekonflikter
(`mergeable_state: dirty`). Ett motorbygge tömmer inte butikens cache
(`vercel.json` avbryter butikens bygge på `main`-mergar, mätt 2026-09-27,
2026-10-28 och nu på #958), så en sådan merge kan göras utanför Aosoms
synkfönster (:12–:29 UTC var tredje timme). Patchfilen nedan finns kvar som
spår; den ska inte tillämpas en gång till.

## Felet

Leonard bad om länken till leverantören för order 10383 (trädgårdsspaljén
`165fce9c`, kunden köpte "4 st - H71 x B20 tum", 1 029 kr). `/admin/source-lookup`
svarade med sidans huvudartikel, 1 st 60 × 15 tum, och han skrev att allt kändes
fel. Rätt artikel är 4-pack 71 × 20 tum.

`kallaFor` räknade ut artikeln per orderrad bara för Aosom
(`aosomArtikelForTask`), och länken var mappningens `sourceUrl`, alltså
huvudartikelns sida. En sammanslagen VEVOR-sida bär en artikel per variant
(`supplierVariantId`) precis som en sammanslagen Aosom-sida, men uppslaget
brydde sig inte om det.

## Ändringen

- `lib/vevor/variant-lank.ts` (ny): `lankaVevorVarianter`, systerfunktionen till
  Aosoms `lankaVarianter`. En rad vars artikel skiljer sig från huvudartikeln
  får variantens egen adress, byggd av läsarens avläsning
  (`FyndplatsVevorAvlasningar.sokvag` med `sidadress`). Avläsningarna hämtas
  bara när en rad behöver dem. Saknas artikeln, eller går avläsningarna inte att
  hämta, står huvudsidans länk kvar med en varning som säger vilken artikel som
  ska väljas. En artikel som står som borta ger länken och en varning.
- `app/admin/source-lookup/actions.ts`: en VEVOR-rad får artikeln ur
  `artikelForTask(…, VEVOR_ID_PREFIX)` (samma regler som Aosom: orderradens
  variant-id avgör, sedan SKU, sedan val) och `huvudartikel` sätts, så att
  länkningen vet när den behövs. Raderna delas före länkningen: Aosoms
  `lankaVarianter` laddar ner Aosoms flöde så fort en rad bär en annan artikel
  än huvudartikeln, och en VEVOR-rad hade gett en tung nedladdning och en
  varning om "Aosoms flöde".

`lookup-client.tsx` behöver ingen ändring: den visar `{leverantor}-artikelnummer`,
knappen *Öppna hos VEVOR* och varningsrutan ur svaret.

## Prövat

- `lib/vevor/variant-lank.test.ts`: 7 av 7 (variantens adress, ingen läsning när
  raden är huvudartikeln, versaler, en läsning för flera rader, varning när
  artikeln saknas, varning när läsningen felar, borta-varning). Aosoms
  `lib/aosom/variant-lank.test.ts` 6 av 6, oförändrad.
- Den nya modulen typkontrollerad med `tsc --strict` (inga fel i den; kvarvarande
  fel är `@types/node` som saknas i provkatalogen).
- Datavägen kontrollerad mot skarpa data (läsning): orderradens variant
  `eafdf6fc…` hör till mappningens variant med SKU `FP-tradgardsspalje-4-st-h71-x`,
  vars artikel har en avläsning med egen sökväg och namnet *71 x 20 tum,
  4-pack* (i lager, inte borta), medan mappningens `sourceUrl` pekar på
  huvudartikeln, 1 st 60 × 15 tum. Själva uppslaget är inte körts skarpt,
  eftersom det kräver en deploy. (Testerna använder påhittade adresser: VEVOR:s
  riktiga sidadresser och artikelnummer ligger bara i Wix och skrivs inte in i
  repot, se `lib/vevor/lager.ts`.)
- Patchen tillämpas rent mot `009f21aa6` (`git apply --check`).

## Så tillämpas den

```
git checkout -b <gren> origin/main
git apply tools/polish-assets/motor-orderlank-vevor-2026-12-07/motor-orderlank-vevor.patch
npx vitest run lib/vevor/variant-lank.test.ts lib/aosom/variant-lank.test.ts
```

Efter mergen: slå upp order 10383 i `/admin/source-lookup`. Knappen ska öppna
4-packet (sidan som heter *71 x 20 tum, 4-pack*), inte 1-stycket (60 × 15 tum).

## Inte gjort, med flit

`lib/import/leverantorslankar.ts` (listverktyget *Leverantörslänkar*) har samma
begränsning: `arSammanslagen` gäller bara Aosom, så en lista med en sammanslagen
VEVOR-sida får bara huvudlänken. Den lämnades, eftersom ingen bett om en lista
för VEVOR-familjer och en ändring där rör ett annat flöde (`leverantorslankar.yml`).
