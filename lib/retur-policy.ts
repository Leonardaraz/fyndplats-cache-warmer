// lib/retur-policy.ts
//
// EN KÄLLA för vad som gäller vid ångrat köp och retur. Sidorna Ångra köp,
// Returer, Köpvillkor och Vanliga frågor läser härifrån i stället för att var
// och en formulera sig själv.
//
// Bakgrunden: samma sak stod på fyra sidor i fyra olika versioner, från
// juridiskt fel till korrekt. /angra-kop krävde "oanvänd och i original-
// förpackning" under rubriken "Så fungerar ångerrätten" — alltså som villkor
// för den LAGSTADGADE rätten. /returer sa samma sak. /kopvillkor §7 var rätt
// men hämtade in villkoret bakvägen via "samma villkor som för ångerrätten".
// Bara FAQ:n hade rätt.
//
// LAGEN (lag 2005:59 om distansavtal, 2 kap.):
//
//   15 § 1 st 2 — konsumenten ersätter varans värdeminskning bara "i den mån
//   den beror på att konsumenten hanterat varan i större omfattning än som
//   varit nödvändigt för att fastställa dess egenskaper eller funktion", OCH
//   bara om näringsidkaren informerat om den möjligheten i förväg.
//   → Ångerrätten får alltså INTE villkoras med att varan är oanvänd. Kunden
//     har rätt att undersöka varan som i en fysisk butik. Vår motåtgärd är ett
//     värdeminskningsavdrag — och den rätten förlorar vi om vi inte berättar
//     om den, vilket vi inte gjorde: ordet fanns inte på sajten.
//
//   15 § 1 st 1 — konsumenten står bara för "förhöjda leveranskostnader på
//   grund av konsumentens val av leveransmetod". Billigaste standardleverans
//   återbetalas alltså.
//
//   14 § — återbetalning utan onödigt dröjsmål och senast inom 14 dagar från
//   att vi tog emot meddelandet. Vid varuköp får vi vänta tills varan kommit
//   tillbaka eller kunden visat att den skickats.
//
// Det frivilliga öppna köpet dag 15–30 är vårt eget erbjudande. DÄR får vi
// ställa egna villkor, för det finns ingen lagstadgad rätt att villkora.
//
// LEVERANTÖRSLEDET: nästan hela sortimentet kommer från Aosom (MH Handel GmbH).
// Deras B2B-villkor tar emot en felfri retur inom 30 dagar men drar 10 % i
// bearbetningsavgift, betalar inte tillbaka ursprunglig frakt, och kräver
// "vollständig, im Originalkarton und ohne Gebrauchsspuren". Dag 15–30 speglar
// de villkoren så långt lagen tillåter — skriftlig anmälan med ordernummer,
// spårbar retur, ingen återbetalning av utgående frakt, avdrag när varan inte
// är säljbar. Vad som INTE går att spegla: 10 %-avgiften (mot konsument får bara
// värdeminskning dras), och något av det här får aldrig gälla dag 1–14.

// INGEN IMPORT HÄR, MED FLIT. Den här filen är avsiktligt beroendefri så att
// node-testköraren kan ladda den (repots mönster: lib/wix-image.test.ts testar
// den beroendefria lib/wix-media-key.ts, inte lib/wix-image.ts som importerar
// den). Skrymmandetexten bor därför kvar i lib/retur-frakt.ts och renderas av
// sidorna jämte COMMON — ett prov i retur-policy-global.test.ts kräver att den
// ytan som visar COMMON också visar skrymmandeupplysningen.

/**
 * Bearbetningsavgiften dag 15–30. Leonards beslut 2026-09-11.
 *
 * VARFÖR DEN ÄR GILTIG DÄR MEN INTE FÖRE. 1 kap. 4 § distansavtalslagen: ett
 * avtalsvillkor som "i jämförelse med bestämmelserna i denna lag" är till
 * nackdel för konsumenten är UTAN VERKAN mot denne. Dag 1–14 finns en
 * lagstadgad ångerrätt att jämföras med, och en avgift ovanpå den är alltså
 * ogiltig — vi skulle inte kunna driva in den ens mot en kund som godkänt
 * villkoret. Dag 15–30 finns ingen lagregel att vara sämre än, eftersom det
 * öppna köpet är vårt eget erbjudande. Där står villkoret.
 *
 * UNDERLAGET ÄR INTE LEVERANTÖRENS. Aosoms B2B-villkor drar 10 % av
 * Warenwert/Einkaufspreis — vårt inköpspris. Vårt uttag räknas på vad KUNDEN
 * betalat för produkten, vilket är ett större belopp. Det är ett eget beslut,
 * inte en spegling, och ska inte beskrivas som en spegling.
 *
 * VILLKORET FÖR ATT DEN SKA HÅLLA: avgiften måste framgå före köpet överallt
 * där vi påstår "30 dagar". Annars är erbjudandet vilseledande enligt
 * marknadsföringslagen även om avtalsvillkoret i sig är giltigt. Ett prov i
 * retur-policy-global.test.ts håller ihop de ytor som skriver ut villkoren.
 */
export const AVGIFT_PROCENT = 10;

/** Hel mening, för de ytor som inte renderar hela VOLUNTARY-listan. */
export const AVGIFT_SENTENCE =
  `Returer under det frivilliga öppna köpet dag 15–30 belastas med en bearbetningsavgift på ${AVGIFT_PROCENT} % av vad du betalat för produkten. Under den lagstadgade ångerfristen dag 1–14 tas ingen avgift ut.`;

/**
 * Hur snabbt paketet ska postas under det frivilliga öppna köpet.
 *
 * Lagen ger 14 dagar från anmälan att skicka tillbaka varan (2 kap. 13 §), och
 * den fristen är tvingande dag 1–14. Dag 15–30 är vårt erbjudande, och där får
 * vi korta den. Skälet är inte formalia: leverantörsledet har ett eget
 * returfönster som börjar gå långt innan kunden anmäler något, och varje dag
 * paketet ligger stilla äter av det.
 *
 * Fristen räknas från att kunden FÅTT RETURADRESSEN, inte från anmälan
 * (Leonard 2026-10-16). Adressen står i kvittot eller kommer inom 1 arbetsdag,
 * och kunden ska inte förlora en dag av sju på att vänta på oss.
 */
export const POSTA_INOM_DAGAR = 7;

/**
 * Vart returen går. Leonards beslut 2026-10-16: returer går till leverantörens
 * returlager, inte till oss (lib/returadress.ts). Nästan hela sortimentet har
 * sitt returlager i Tyskland, och fler leverantörer kommer, därför "inom EU,
 * för de flesta varor i Tyskland". Inga fraktpriser här: de beror på
 * transportören, och ett pris i villkoren är ett löfte.
 */
export const RETURLAGER =
  "Returer går till vår leverantörs returlager inom EU, för de flesta varor i Tyskland, så returfrakten blir en utrikesfrakt.";

/**
 * När kunden får returadressen. Kvittot från ångerfunktionen har den bara när
 * vi säkert vet vilket returlager varorna ska till (lib/returadress.ts). Mejlar
 * kunden in sin ånger svarar vi manuellt, så ingen automatisk bekräftelse
 * utlovas för den vägen.
 */
export const RETURADRESS_NAR =
  "Returadressen får du i mottagningskvittot från vår ångerfunktion, eller i ett mejl från oss inom 1 arbetsdag. Skicka inget innan du har den.";

/**
 * Vem som bär risken för returpaketet. Köpvillkoren § 7 är den bindande
 * texten ("Om returpaketet försvinner"); /returer och returmejlen säger samma
 * sak med den här meningen.
 *
 * UNDER ÅNGERRÄTTEN BÄR VI RISKEN, och det går inte att avtala bort.
 * Konsumentverket (uppdaterat 2026-09-03): företaget "ansvarar för varan från
 * att du lämnar den till transportören", kunden behöver kunna visa att varan
 * returnerats, och företaget måste visa att kunden varit vårdslös. 2 kap. 14 §
 * distansavtalslagen säger detsamma från andra hållet: vi ska betala tillbaka
 * när kunden visat att varan skickats. Ett villkor som säger annat är utan
 * verkan (1 kap. 4 §), och att skriva det är att vilseleda om kundens
 * rättigheter. Returmejlen sa förut "Fyndplats ansvarar inte för förlorade
 * returpaket".
 *
 * UNDER DET ÖPPNA KÖPET BÄR KUNDEN DEN. Leonard ville 2026-10-17 att vi inte
 * ska ansvara för försvunna returpaket, och det går bara här: dag 15–30 är vårt
 * eget erbjudande, och där får vi sätta villkoren, som för avgiften. Meningen
 * nämner båda perioderna, för mejlen vet inte vilken period som gäller.
 */
export const RETURRISK =
  "Anmälde du returen inom 14 dagar står Fyndplats för risken om paketet försvinner på vägen, om du kan visa att du lämnat in det. Under det frivilliga öppna köpet dag 15–30 står du själv för risken tills paketet är framme.";

/** Totalen, formulerad så att den inte kan läsas som 14 + 30 = 44 dagar. */
export const TOTAL_SUMMARY =
  "Du har totalt 30 dagar på dig att ångra eller returnera ditt köp. De första 14 dagarna omfattas av den lagstadgade ångerrätten. Dag 15–30 erbjuder Fyndplats ett frivilligt öppet köp.";

/** Kort variant för ingresser och meta-beskrivningar. */
export const TOTAL_SHORT =
  "Totalt 30 dagar att ångra eller returnera: 14 dagars lagstadgad ångerrätt, därefter frivilligt öppet köp till och med dag 30.";

export type Period = {
  label: string;
  range: string;
  lead: string;
  points: string[];
};

/** Dag 1–14. Lagstadgad — villkoren nedan är lagens, inte våra. */
export const STATUTORY: Period = {
  label: "Lagstadgad ångerrätt",
  range: "Dag 1–14",
  lead: "Du har enligt lag 14 dagars ångerrätt när du handlar online. Fristen räknas från den dag du, eller någon du utsett, tog emot varan. Det är ditt meddelande till oss som ska ske inom de 14 dagarna — varan får du sedan skicka tillbaka inom ytterligare 14 dagar.",
  points: [
    "Under ångerfristen har du rätt att undersöka produktens egenskaper och funktion på motsvarande sätt som du skulle kunna göra i en fysisk butik.",
    "Har produkten hanterats mer än vad som är nödvändigt för att fastställa dess egenskaper och funktion kan ett skäligt värdeminskningsavdrag göras på återbetalningen.",
    "Vi rekommenderar att originalförpackningen sparas och används vid retur när det är möjligt.",
    "Ångerrätten gäller även innan paketet hunnit fram — du kan ångra dig så snart ordern är lagd.",
    "Ångrar du hela köpet återbetalar vi även vad du betalat för vår billigaste standardleverans. Har du valt ett dyrare leveranssätt återbetalas inte merkostnaden.",
    "Vissa varor är undantagna ångerrätt enligt lag, till exempel förseglade hygienartiklar där förseglingen brutits, och specialtillverkade produkter.",
  ],
};

/** Dag 15–30. Vårt eget erbjudande — här får vi ställa villkor. */
export const VOLUNTARY: Period = {
  label: "Fyndplats frivilliga öppna köp",
  range: "Dag 15–30",
  lead: "Utöver den lagstadgade ångerrätten erbjuder Fyndplats frivilligt öppet köp till och med dag 30 från att du tog emot produkten. Även här är det din anmälan som ska komma in i tid.",
  points: [
    "För öppet köp under dag 15–30 ska produkten vara oanvänd, komplett och i säljbart skick.",
    "Originalförpackningen ska finnas kvar när den utgör en del av produkten eller behövs för säker retur.",
    "Anmäl returen skriftligt med ditt ordernummer innan du skickar tillbaka, via vår ångerfunktion eller på info@fyndplats.com.",
    "Skicka spårbart och meddela oss spårningsnumret — vi behöver det för att anmäla returen till returlagret och för att kunna behandla återbetalningen.",
    "Under dag 15–30 står du för risken för returpaketet tills det är framme hos returlagret. Skicka spårbart, och försäkra paketet om varan är dyr.",
    "Under dag 15–30 återbetalas produktens pris. Vad du betalat för frakten till dig återbetalas inte, till skillnad från under den lagstadgade ångerfristen.",
    "Posta returen inom 7 dagar från att du fått returadressen. Under den lagstadgade ångerfristen har du 14 dagar på dig — den fristen rör vi inte — men det frivilliga öppna köpet förutsätter att varan kommer tillbaka medan den fortfarande är säljbar.",
    "På returer under dag 15–30 drar vi en bearbetningsavgift på 10 % av vad du betalat för produkten. Avgiften gäller aldrig under den lagstadgade ångerfristen dag 1–14.",
    "Är produkten ofullständig eller inte längre i säljbart skick kan vi behöva göra ett avdrag på återbetalningen.",
  ],
};

/**
 * Vilken av de två perioderna som gäller avgörs av ANMÄLNINGSDAGEN.
 *
 * Utan den här meningen kunde "Dag 15–30" läsas som att perioden bestäms av när
 * paketet är tillbaka hos oss. Den läsningen vore fel: 2 kap. 10 § distansavtals-
 * lagen knyter ångerrätten till att konsumenten lämnar meddelande inom fristen,
 * och 15 § ger därefter ytterligare 14 dagar att skicka varan. En kund som
 * anmäler dag 12 och postar dag 20 står alltså under lagens regler — inklusive
 * återbetald standardfrakt — även om varan kommer fram långt efter dag 14.
 */
export const TRIGGER =
  "Det är dagen du anmäler returen till oss som avgör vilken period som gäller, inte dagen paketet är tillbaka hos oss. Anmäler du inom 14 dagar gäller den lagstadgade ångerrätten även om varan skickas tillbaka senare.";

/**
 * Vad som händer med frakten TILL kunden när köpet ångras.
 *
 * Ångerkvittot lovade "Har du betalat frakt återbetalas även standardfrakten" —
 * utan villkor. Det stämmer bara dag 1–14. Samma mejls fot sa samtidigt att
 * frakten inte återbetalas dag 15–30, så mejlet motsade sig självt, och det var
 * löftet kunden hade hållit oss till. Mejlet vet dessutom inte vilken period
 * som gäller: det har varken leveransdatum eller period bland sina props. Alltså
 * måste båda fallen stå utskrivna.
 *
 * 2 kap. 15 § 1 st 1 distansavtalslagen ger rätten till billigaste
 * standardleverans dag 1–14; dag 15–30 är vårt eget erbjudande och där får vi
 * välja, vilket vi gör i linje med Aosoms B2B-villkor.
 */
export const SHIPPING_REFUND =
  "Anmälde du inom den lagstadgade ångerfristen på 14 dagar återbetalas även vad du betalat för vår billigaste standardleverans. Anmälde du under det frivilliga öppna köpet dag 15–30 återbetalas produktens pris, men inte frakten till dig.";

/**
 * Hur lång tid VÅR hantering tar — inte hur lång tid bankens clearing tar.
 *
 * Sajten sa "5–10 bankdagar" på sju ställen. Leonard 2026-09-10: det stämmer
 * inte, ni är klara på 2–3 arbetsdagar. Aosom lovar 2–3 Werktage mot er, så
 * siffran är rimlig hela kedjan igenom.
 *
 * VIKTIG GRÄNS: det här är tiden från att returen är mottagen och kontrollerad
 * till att vi skickar pengarna. Sedan tillkommer kundens banks clearing, som vi
 * inte råder över (emails/refund-confirmation.tsx och order-cancellation.tsx
 * talar om DEN tiden, se REFUND_BANK_TIME). Slår man ihop dem till ett enda
 * löfte om 2–3 dagar ljuger man för var och en vars kortutgivare tar en vecka.
 *
 * Lagens tak ligger kvar oavsett: 2 kap. 14 § distansavtalslagen ger senast 14
 * dagar från vårt mottagande av meddelandet. Vi lovar alltså snabbare än lagen
 * kräver, vilket är tillåtet — men löftet är bindande när det väl står där.
 */
export const REFUND_TIME = "2–3 arbetsdagar";

/**
 * Hur länge det brukar dröja innan en återbetalning SYNS på kundens konto,
 * efter att vi skickat pengarna. Mejlen sa "10 bankdagar" (återbetalning) och
 * "3–10 bankdagar" (avbokning). Leonard 2026-10-03: i praktiken 2–3 dagar.
 * Mejlen säger därför 2–3 bankdagar men behåller förbehållet om bank och
 * betalmetod, och ber kunden höra av sig först efter en vecka.
 */
export const REFUND_BANK_TIME = "2–3 bankdagar";

/** Hel mening, för de ytor som skriver ut den. */
export const REFUND_SENTENCE =
  "Vi betalar tillbaka inom 2–3 arbetsdagar efter att vi tagit emot och kontrollerat returen. Pengarna går till ditt ursprungliga betalmedel; hur snabbt de syns på kontot beror sedan på din bank.";

// ── Ej uthämtade paket (Leonard 2026-12-08: "hanteringsavgift 199 kr plus faktisk
// returfrakt") ─────────────────────────────────────────────────────────────────
// Ett paket som inte hämtas ut, eller inte tas emot, går i retur och köpet räknas
// som hävt. Står avgiften i köpvillkoren före köpet är kunden troligen
// betalningsskyldig (Konsumentverket, "Vad händer om man inte hämtat ut sitt
// paket?"). Har kunden meddelat att hen ångrar köpet gäller ångerrätten: då får
// bara returfrakten dras av, aldrig en hanterings- eller administrativ avgift
// (Konsumentverket, "Får företaget ta ut en hanteringsavgift …"). Avgiften dras
// från återbetalningen, så kunden betalar aldrig mer än köpet. Samma regel på
// köpvillkoren, Vanliga frågor, Spåra paket, Returer och Ångra köp (punkten om
// att ta emot paketet i COMMON). ☠️ Wix-kassans villkor och returpolicy är en
// egen kopia som ingenting synkar: ändras texten här ska den rättas där också
// (CLAUDE.md, "Ej uthämtade paket").
// Står här, före COMMON, för att COMMON använder talet när filen läses in.
export const EJ_UTHAMTAT_AVGIFT_KR = 199;

/** Gäller båda perioderna. */
export const COMMON: string[] = [
  `Returfrakten betalas av dig som kund. ${RETURLAGER} Du bokar själv hos valfri transportör som tar emot varans storlek och vikt — vi rekommenderar spårbar leverans så du har bevis på avsändning.`,
  RETURADRESS_NAR,
  "Är varan trasig eller felaktig är det en reklamation, inte en ångran. Då står Fyndplats för returkostnaden.",
  "Vid fel eller transportskada: mejla oss först med ordernummer och foton, och vänta med att skicka tillbaka tills vi hört av oss. Då slipper du lägga ut för en frakt i onödan, och vi kan ofta lösa det snabbare på annat sätt.",
  `Ta emot paketet även om du redan bestämt dig för att ångra köpet, och anmäl returen till oss. Ett paket som vägras i dörren eller lämnas outhämtat går i retur, och det tar längre tid innan pengarna är tillbaka hos dig. Har du inte meddelat att du ångrar köpet drar vi då av den faktiska returfrakten och en hanteringsavgift på ${EJ_UTHAMTAT_AVGIFT_KR} kr (se köpvillkoren, punkt 6).`,
];

/**
 * REKLAMATION — en helt annan rättighet än ångerrätten, och den enda som
 * fortfarande gäller efter dag 30.
 *
 * Åtgärdslistan pekade på en mening som sa att fel måste anmälas inom 14 dagar.
 * Den var redan borta när jag kom hit. Men en genomsökning visade något värre:
 * treårsrätten stod på EXAKT EN sida i hela repot — köpvillkoren § 8. Inte på
 * /returer, inte i FAQ:n, inte i app-villkoren, inte i något mejl.
 *
 * Det är de sidorna en kund med en trasig produkt faktiskt läser, och där stod
 * bara "30 dagar". Den som får ett fel efter ett halvår läser alltså sajten och
 * drar slutsatsen att hen är för sen. Villkoret behövde inte vara felskrivet
 * för att vilseleda — det räckte att det saknades där frågan ställs.
 *
 * KONSUMENTKÖPLAGEN (2022:260) — paragrafnumren stod först fel här och är
 * kontrollerade mot lagtexten 2026-09-10 (riksdagen.se och lagen.nu):
 *   4 kap. 14 § — näringsidkaren svarar för fel som fanns vid avlämnandet och
 *   visar sig inom TRE ÅR från den tidpunkten.
 *   4 kap. 17 § — ett fel som visar sig inom TVÅ ÅR anses vara ett fel som
 *   näringsidkaren svarar för, om denne inte visar något annat.
 *   5 kap. 2 § — meddelande inom skälig tid efter att konsumenten borde ha
 *   märkt felet. En reklamation inom TVÅ MÅNADER "ska alltid anses ha gjorts i
 *   rätt tid". Lagen säger "ska alltid", inte "normalt"; § 8 skrev det svagare
 *   än lagen är.
 *
 * Reklamationsrätten är dessutom oberoende av våra 30 dagar: den gäller vare sig
 * ångerfristen löpt ut eller inte, och den kan vi inte förkorta genom avtal.
 */
export const COMPLAINT = {
  label: "Reklamation vid fel på varan",
  lead: "Är varan trasig, felaktig eller inte som utlovat är det en reklamation — inte en ångran. Reklamationsrätten är en egen rättighet och har ingenting med 30-dagarsfristen att göra: den gäller långt efter att ångerrätten och det öppna köpet har löpt ut.",
  points: [
    "Du har enligt konsumentköplagen (2022:260) tre års reklamationsrätt på fel som fanns vid leveransen.",
    "Fel som visar sig inom de första två åren antas ha funnits redan vid leveransen, om inte annat kan visas.",
    "Reklamera inom skälig tid efter att du upptäckt felet. Ett meddelande inom två månader räknas alltid som i rätt tid.",
    "Vid godkänd reklamation står Fyndplats för returkostnaden — den betalar du aldrig själv.",
    "Mejla info@fyndplats.com med ordernummer, en beskrivning av felet och foton. Skicka inte tillbaka varan innan vi bett dig om det, så slipper du lägga ut för en frakt i onödan.",
  ],
};

/** Kort variant där en hel lista inte får plats — mejl, FAQ-svar, korta villkor. */
export const COMPLAINT_SHORT =
  "Är varan trasig eller felaktig är det en reklamation, inte en ångran. Då har du tre års reklamationsrätt enligt konsumentköplagen — oberoende av 30-dagarsfristen — och Fyndplats står för returkostnaden.";

/** En rad per period, för den visuella uppdelningen sidorna visar. */
export const TIMELINE: { range: string; label: string }[] = [
  { range: STATUTORY.range, label: STATUTORY.label },
  { range: VOLUNTARY.range, label: VOLUNTARY.label },
];

// ── Ej uthämtade paket: texterna (avgiften står ovanför COMMON) ───────────────
export const EJ_UTHAMTAT_SVAR =
  `Paket som inte hämtas ut inom utlämningstiden, eller inte tas emot vid leverans, går i retur och köpet räknas som hävt. Vi betalar då tillbaka det du betalat, minus den faktiska returfrakten och en hanteringsavgift på ${EJ_UTHAMTAT_AVGIFT_KR} kr. Har du meddelat att du ångrar köpet innan dess drar vi bara av returfrakten, utan hanteringsavgift. Hör av dig direkt om du har fått förhinder.`;

export const EJ_UTHAMTAT_KORT =
  `Hämtas paketet inte ut drar vi av den faktiska returfrakten och en hanteringsavgift på ${EJ_UTHAMTAT_AVGIFT_KR} kr. Har du ångrat köpet dras bara returfrakten av.`;
