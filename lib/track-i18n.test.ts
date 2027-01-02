// Run: node --test --experimental-strip-types lib/track-i18n.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  matchPhrase, matchPhraseForStage, AVI_FRAS, MEJL_FRAS, NOTISFRASER, statusUtanNotis, svCountry, svLocation, dedupeEvents,
  landForHandelse, harOrt, svenskVaggklocka, tidForHandelse, rimligTid, rattaPlatser, textUtanFras, loggtext,
} from "./track-i18n.ts";
import { orderEventsNewestFirst } from "./track-ordning.ts";

test("svCountry – ISO-2 och engelskt namn → svenska; okänt passerar", () => {
  assert.equal(svCountry("Germany"), "Tyskland");
  assert.equal(svCountry("DE"), "Tyskland");
  assert.equal(svCountry("spain"), "Spanien");
  assert.equal(svCountry("SE"), "Sverige");
  assert.equal(svCountry("Narnia"), "Narnia"); // okänt land → oförändrat
  assert.equal(svCountry(""), "");
  assert.equal(svCountry(undefined), "");
});

test("svLocation – översätter land, föredrar strukturerad stad+land", () => {
  // Fri-text-land (17TRACK la landet i location) → svenska.
  assert.equal(svLocation("Germany"), "Tyskland");
  assert.equal(svLocation("Spain", {}), "Spanien");
  // Stad + land ur fri-text.
  assert.equal(svLocation("Frankfurt, Germany"), "Frankfurt, Tyskland");
  // Strukturerad adress vinner (visar exakt stad) + land översätts.
  assert.equal(svLocation("", { city: "Årsta", country: "SE" }), "Årsta, Sverige");
  assert.equal(svLocation("Germany", { country: "DE" }), "Tyskland");
  // Bara stad → passerar.
  assert.equal(svLocation("", { city: "Årsta" }), "Årsta");
  assert.equal(svLocation(""), "");
});

test("dedupeEvents – tar bort exakta dubbletter, bevarar ordning + distinkta", () => {
  const evs = [
    { time: "2026-07-14T06:37:00+01:00", description: "På väg", location: "Tyskland" },
    { time: "2026-07-10T08:00:00+01:00", description: "På väg", location: "Spanien" },
    { time: "2026-07-10T08:00:00+01:00", description: "På väg", location: "Spanien" }, // dubblett
    { time: "2026-07-10T10:13:00+01:00", description: "På väg", location: "Spanien" }, // annan tid → behålls
  ];
  const out = dedupeEvents(evs);
  assert.equal(out.length, 3);
  assert.equal(out[0].location, "Tyskland");
  assert.equal(out[2].time, "2026-07-10T10:13:00+01:00");
});

test("orderEventsNewestFirst – nyast först (aktiv markör hamnar på nuvarande steg)", () => {
  const evs = [
    { time: "2026-05-28T05:17:00Z", status: "Registrerad" },
    { time: "2026-06-04T16:53:00Z", status: "På väg" },
    { time: "2026-06-05T13:36:00Z", status: "Levererad" },
  ];
  const ordered = orderEventsNewestFirst(evs);
  assert.equal(ordered[0].status, "Levererad"); // nuvarande steg först
  assert.equal(ordered[2].status, "Registrerad"); // äldsta sist
  // Indata muteras inte
  assert.equal(evs[0].status, "Registrerad");
});

test("orderEventsNewestFirst – händelser utan tid hamnar sist, stabil ordning", () => {
  const evs = [
    { status: "A" },
    { time: "2026-06-01T00:00:00Z", status: "B" },
    { status: "C" },
  ];
  const ordered = orderEventsNewestFirst(evs);
  assert.equal(ordered[0].status, "B");
  assert.deepEqual(ordered.slice(1).map((e) => e.status), ["A", "C"]); // stabilt
});

test("orderEventsNewestFirst – olika tidszons-offset sorteras på RIKTIG tid", () => {
  // earlyZulu = 23:00Z; lateOffset visas som 01:00+02:00 = 23:00Z men +30 min senare i Z.
  const evs = [
    { time: "2026-06-05T01:30:00+02:00", status: "senare" }, // = 23:30Z
    { time: "2026-06-04T23:00:00Z", status: "tidigare" }, // = 23:00Z
  ];
  // Lexikalt skulle "2026-06-05..." felaktigt hamna först; på riktig tid är
  // "senare" (23:30Z) nyast → ska ligga först.
  const ordered = orderEventsNewestFirst(evs);
  assert.equal(ordered[0].status, "senare");
  assert.equal(ordered[1].status, "tidigare");
});

// De FAKTISKA 17TRACK-texterna från kundens paket (IMG_4194) ska var och en bli
// en EGEN svensk mening — inte alla kollapsa till "Paketet är på väg".
test("riktiga 17TRACK-händelser översätts till distinkt svenska", () => {
  assert.equal(
    matchPhrase("The shipment item has been delivered to the recipient's mailbox"),
    "Paketet har levererats till mottagarens brevlåda.",
  );
  assert.equal(
    matchPhrase("The shipment item has been loaded"),
    "Paketet har lastats för transport.",
  );
  assert.equal(
    matchPhrase("Your item is being processed at our sorting center"),
    "Paketet behandlas på sorteringsterminalen.",
  );
  assert.equal(
    matchPhrase("The shipment item is under transportation"),
    "Paketet är på väg genom transportnätet.",
  );
  assert.equal(
    matchPhrase(
      "We have received a notification from your shipper that they are preparing an item for you. The tracking information will be updated when the parcel is handed over to PostNord",
    ),
    "Vi har fått besked från avsändaren om att din vara förbereds. Spårningen uppdateras när paketet lämnats till transportören.",
  );
});

test("specifika fraser vinner över generiska (ordning)", () => {
  // "delivered to ... mailbox" får INTE bli generiskt "Paketet är levererat."
  assert.equal(
    matchPhrase("Delivered to recipient's mailbox"),
    "Paketet har levererats till mottagarens brevlåda.",
  );
  // ren "Delivered" → generiskt levererat
  assert.equal(matchPhrase("Delivered"), "Paketet är levererat.");
  // "arrived at sorting center" → terminal, inte generisk transit
  assert.equal(
    matchPhrase("Arrived at sorting center"),
    "Paketet har anlänt till en terminal.",
  );
});

test("vanliga milstolpar översätts", () => {
  assert.equal(matchPhrase("Out for delivery"), "Paketet är ute för leverans.");
  assert.equal(matchPhrase("Package handed over to carrier"), "Paketet har lämnats till transportören.");
  assert.equal(matchPhrase("Held at customs"), "Paketet hanteras i tullen.");
});

test("lagerstadiet – de fyra fraserna från order 10024 översätts", () => {
  // Ordagrant som de stod på /sparning 2026-08-31, alla fyra oöversatta.
  assert.equal(matchPhrase("Your order is being packed"), "Din order packas.");
  assert.equal(
    matchPhrase("Package picked and ready for packing."),
    "Varan är plockad och klar för packning.",
  );
  assert.equal(
    matchPhrase("Package ready to be shipped by warehouse."),
    "Paketet är färdigpackat och väntar på transportören.",
  );
  assert.equal(matchPhrase("Package left warehouse."), "Paketet har lämnat avsändarens lager.");
});

test("lagerstadiet läses INTE som en upphämtningsskanning", () => {
  // "picked and ready for packing" innehåller "picked". Hamnar regeln efter
  // upphämtningsmönstren blir varan "hämtad av transportören" medan den i
  // själva verket fortfarande ligger kvar på lagret — ett senare skede än
  // sanningen, vilket är värre än engelska.
  assert.notEqual(
    matchPhrase("Package picked and ready for packing."),
    "Paketet har hämtats av transportören.",
  );
  // Och riktiga upphämtningar ska fortfarande matcha som förut.
  assert.equal(
    matchPhrase("The shipment item has been picked up by the carrier"),
    "Paketet har hämtats av transportören.",
  );
});

test("☠️ GLS registrering läses INTE som en överlämning till transportören", () => {
  // Texten innehåller "handed over to GLS" men säger att det INTE har skett.
  // /sparning visade "Paketet har lämnats till transportören" för ett paket
  // som bara var registrerat (order 10079, 2026-10-12).
  assert.equal(
    matchPhrase("The parcel data was entered into the GLS IT system; the parcel was not yet handed over to GLS."),
    "Fraktinformation mottagen – paketet är registrerat.",
  );
  // En riktig överlämning matchar som förut.
  assert.equal(matchPhrase("The parcel was handed over to GLS."), "Paketet har lämnats till transportören.");
});

test("okänd text → null (anroparen faller tillbaka på stage-text)", () => {
  assert.equal(matchPhrase("Some totally unknown carrier blurb 12345"), null);
  assert.equal(matchPhrase(""), null);
});

test("☠️ 'to be delivered' och 'could not be delivered' går till 17TRACK:s stage, inte till levererat", () => {
  // GLS text för order 10075 (2026-10-13). /sparning sa "Paketet är
  // levererat." om ett paket som låg kvar på terminalen. Utan frasträff
  // visar /api/track stage-texten, och den vet vad händelsen är.
  assert.equal(matchPhrase("The parcel is stored in the parcel center to be delivered at a new delivery date."), null);
  assert.equal(matchPhrase("The shipment could not be delivered"), null);
  // Ett riktigt leveransförsök som misslyckats har fortfarande sin text.
  assert.equal(
    matchPhrase("Delivery attempt failed, package not delivered"),
    "Leveransförsök misslyckades – ny leverans planeras.",
  );
});

// ── Tid, plats och dubbletter (uppmätt på riktiga paket 2026-10-08) ─────────

test("landForHandelse – strukturerat land först, annars sista ledet i fri text", () => {
  assert.equal(landForHandelse("", { country: "DE" }), "Tyskland");
  assert.equal(landForHandelse("Göteborg, Sweden"), "Sverige");
  assert.equal(landForHandelse("Germany"), "Tyskland");
  assert.equal(landForHandelse(""), "");
  // En ort utan land är inget land: tiden läses då som svensk, inte som ortens.
  assert.equal(landForHandelse("Göteborg"), "");
  assert.equal(landForHandelse("Koege"), "");
});

test("harOrt – en ort, eller bara ett land", () => {
  assert.equal(harOrt("Göteborg, Sverige"), true);
  assert.equal(harOrt("Göteborg"), true);
  assert.equal(harOrt("", { city: "Koege", country: "DK" }), true);
  assert.equal(harOrt("", { state: "Hovedstaden" }), true);
  assert.equal(harOrt("Tyskland"), false);
  assert.equal(harOrt("Germany"), false);
  assert.equal(harOrt("DE"), false);
  assert.equal(harOrt("", { country: "DE" }), false);
  assert.equal(harOrt(""), false);
  assert.equal(harOrt(undefined), false);
});

test("harOrt – avgörs på platsen som sidan visar, inte på fri-texten", () => {
  // Adressen har bara ett land: sidan visar bara landet, och fri-texten räknas
  // inte som ort (produktion 2026-10-09, se tidForHandelse nedan).
  assert.equal(harOrt("Sweden, SE", { country: "DE" }), false);
  assert.equal(harOrt("Postnord", { country: "DE" }), false);
  // Utan land i adressen visar sidan fri-texten, och då räknas dess ort.
  assert.equal(harOrt("Koege, Denmark"), true);
  assert.equal(harOrt("Koege", { city: "", country: "" }), true);
});

test("svenskVaggklocka – DPD:s svenska tid märkt +00:00 blir rätt", () => {
  // PostNord: levererat 19:46. 17TRACK: 19:46+00:00. Sidan visade 21:46.
  assert.equal(svenskVaggklocka("2026-10-07T19:46:00+00:00", "Tyskland"), "2026-10-07T17:46:00.000Z");
  assert.equal(svenskVaggklocka("2026-10-07T19:46:00+00:00", "Sverige"), "2026-10-07T17:46:00.000Z");
});

test("svenskVaggklocka – PostNords fasta +01:00 på sommartid blir rätt", () => {
  // Samma leverans: DHL 18:44+02:00 (rätt), PostNord 18:44:08+01:00 (en timme fel).
  assert.equal(svenskVaggklocka("2026-09-18T18:44:08+01:00", "Sverige"), "2026-09-18T16:44:08.000Z");
  assert.equal(svenskVaggklocka("2026-09-18T18:44:00+02:00", "Sverige"), "2026-09-18T16:44:00.000Z");
});

test("svenskVaggklocka – rätt offset ändras inte, varken sommar eller vinter", () => {
  assert.equal(
    Date.parse(svenskVaggklocka("2026-10-08T06:03:00+02:00", "Sverige")),
    Date.parse("2026-10-08T06:03:00+02:00"),
  );
  assert.equal(svenskVaggklocka("2026-01-15T10:00:00+01:00", "Danmark"), "2026-01-15T09:00:00.000Z");
  assert.equal(svenskVaggklocka("2026-01-15T10:00:00+00:00", "Danmark"), "2026-01-15T09:00:00.000Z");
});

test("svenskVaggklocka – dygnet när sommartiden börjar", () => {
  // 29 mars 2026 kl 02:00 svensk tid ställs klockan fram till 03:00.
  assert.equal(svenskVaggklocka("2026-03-29T01:30:00+00:00", "Sverige"), "2026-03-29T00:30:00.000Z");
  assert.equal(svenskVaggklocka("2026-03-29T03:30:00+00:00", "Sverige"), "2026-03-29T01:30:00.000Z");
});

test("svenskVaggklocka – utan land läses tiden som svensk", () => {
  assert.equal(svenskVaggklocka("2026-10-07T19:46:00+00:00", ""), "2026-10-07T17:46:00.000Z");
});

test("svenskVaggklocka – DPD:s egna skanningar med ort är riktig UTC", () => {
  // DPD 0120610… i Køge 16:25+00:00, DPD 0149… i samma terminal 18:39+02:00:
  // samma kväll först när 16:25 läses som UTC (18:25 svensk tid).
  assert.equal(svenskVaggklocka("2026-10-07T16:25:00+00:00", "Danmark", true), "2026-10-07T16:25:00.000Z");
  assert.equal(svenskVaggklocka("2026-10-07T03:14:00+00:00", "Sverige", true), "2026-10-07T03:14:00.000Z");
  assert.equal(svenskVaggklocka("2026-10-07T03:14:00Z", "", true), "2026-10-07T03:14:00.000Z");
  // Samma tid utan ort är PostNords svenska tid märkt +00:00.
  assert.equal(svenskVaggklocka("2026-10-07T16:25:00+00:00", "Danmark"), "2026-10-07T14:25:00.000Z");
  // +01:00 som inte stämmer är PostNord även med ort.
  assert.equal(svenskVaggklocka("2026-09-28T13:50:00+01:00", "Sverige", true), "2026-09-28T11:50:00.000Z");
});

test("svenskVaggklocka – offsets utanför Europa står kvar, även utan land", () => {
  assert.equal(svenskVaggklocka("2026-10-07T19:46:00+08:00", ""), "2026-10-07T19:46:00+08:00");
  assert.equal(svenskVaggklocka("2026-10-07T19:46:00-04:00", "Tyskland"), "2026-10-07T19:46:00-04:00");
  assert.equal(svenskVaggklocka("2026-10-07T19:46:00-05:00", "Sverige", true), "2026-10-07T19:46:00-05:00");
  assert.equal(svenskVaggklocka("2026-10-07T19:46:00+0530", ""), "2026-10-07T19:46:00+0530");
});

test("svenskVaggklocka – timmen som går två gånger när sommartiden slutar", () => {
  // 25 okt 2026 går klockan 02:00–03:00 två gånger. En rätt offset avgör vilken.
  assert.equal(svenskVaggklocka("2026-10-25T02:30:00+02:00", "Sverige"), "2026-10-25T00:30:00.000Z");
  assert.equal(svenskVaggklocka("2026-10-25T02:30:00+01:00", "Sverige"), "2026-10-25T01:30:00.000Z");
  // Utan offset finns inget att gå på: vintertid.
  assert.equal(svenskVaggklocka("2026-10-25T02:30:00", "Sverige"), "2026-10-25T01:30:00.000Z");
});

test("svenskVaggklocka – tid utan offset och med decimaler", () => {
  assert.equal(svenskVaggklocka("2026-10-07T19:46:00", "Sverige"), "2026-10-07T17:46:00.000Z");
  assert.equal(svenskVaggklocka("2026-10-07T19:46", "Tyskland"), "2026-10-07T17:46:00.000Z");
  assert.equal(svenskVaggklocka("2026-10-07T19:46:12.5+00:00", "Tyskland"), "2026-10-07T17:46:12.500Z");
  assert.equal(svenskVaggklocka("2026-10-07T19:46:12.123456Z", "", true), "2026-10-07T19:46:12.123Z");
});

test("svenskVaggklocka – land med annan tid och oläsbar tid lämnas orörda", () => {
  assert.equal(svenskVaggklocka("2026-10-07T19:46:00+00:00", "Storbritannien"), "2026-10-07T19:46:00+00:00");
  assert.equal(svenskVaggklocka("2026-10-07T19:46:00+03:00", "Grekland"), "2026-10-07T19:46:00+03:00");
  assert.equal(svenskVaggklocka("01.01.2000, 00:00", "Tyskland"), "01.01.2000, 00:00");
  assert.equal(svenskVaggklocka("", "Sverige"), "");
});

test("tidForHandelse – det anmälda DPD-paketet som 17TRACK gav det", () => {
  // Levererat enligt PostNord 19:46 svensk tid; /sparning visade 21:46.
  assert.equal(
    tidForHandelse({ time_iso: "2026-10-07T19:46:00+00:00", location: "Germany", address: { country: "DE" } }),
    "2026-10-07T17:46:00.000Z",
  );
  // I produktion stod den kvar på 21:46 fast sidan bara visade landet: fri-texten
  // bar något som räknades som ort. Sidan visar då inte fri-texten, och tiden ska
  // rättas ändå.
  assert.equal(
    tidForHandelse({ time_iso: "2026-10-07T19:46:00+00:00", location: "Sweden, SE", address: { country: "DE" } }),
    "2026-10-07T17:46:00.000Z",
  );
  // DPD:s egen skanning i Göteborg är riktig UTC och står kvar.
  assert.equal(
    tidForHandelse({ time_iso: "2026-10-07T03:14:00+00:00", location: "Göteborg, Sweden", address: { city: "Göteborg", country: "SE" } }),
    "2026-10-07T03:14:00.000Z",
  );
  assert.equal(
    tidForHandelse({ time_iso: "2026-10-07T16:25:00+00:00", location: "Koege, Denmark" }),
    "2026-10-07T16:25:00.000Z",
  );
  // Ett land med annan tid står kvar, även utan ort.
  assert.equal(
    tidForHandelse({ time_iso: "2026-10-07T19:46:00+00:00", location: "United Kingdom", address: { country: "GB" } }),
    "2026-10-07T19:46:00+00:00",
  );
});

test("tidForHandelse – time_utc när time_iso saknas, tomt utan händelse", () => {
  assert.equal(tidForHandelse({ time_utc: "2026-10-07T17:46:00Z", location: "Germany" }), "2026-10-07T17:46:00Z");
  assert.equal(tidForHandelse({}), "");
  assert.equal(tidForHandelse(undefined), "");
  assert.equal(tidForHandelse(null), "");
});

test("rimligTid – transportörens tomma standardvärde räknas inte som en tid", () => {
  assert.equal(rimligTid("01.01.2000, 00:00"), false);
  assert.equal(rimligTid("2000-01-01T00:00:00Z"), false);
  assert.equal(rimligTid("1999-12-31"), false);
  assert.equal(rimligTid("2026-10-07T17:46:00.000Z"), true);
  // En tid som inte går att tolka står kvar, om inget år före 2020 syns i den.
  assert.equal(rimligTid("25.09.2026, 09:34"), true);
  assert.equal(rimligTid("inte en tid"), true);
  // Tom tid behålls som förut (visas utan klockslag).
  assert.equal(rimligTid(""), true);
  assert.equal(rimligTid(undefined), true);
});

test("rattaPlatser – DPD:s Tyskland på sista ledet efter Göteborg blankas", () => {
  const ut = rattaPlatser([
    { time: "2026-10-07T17:46:00.000Z", status: "Levererad", location: "Tyskland" },
    { time: "2026-10-07T15:39:00.000Z", status: "Ute för leverans", location: "Tyskland" },
    { time: "2026-10-07T01:14:00.000Z", status: "På väg", location: "Göteborg, Sverige" },
    { time: "2026-10-01T21:35:00.000Z", status: "Registrerad", location: "Aschaffenburg, Tyskland" },
  ]);
  assert.deepEqual(ut.map((e) => e.location), ["", "", "Göteborg, Sverige", "Aschaffenburg, Tyskland"]);
});

test("rattaPlatser – ett land utan ort efter en ort i Sverige blankas, före den inte", () => {
  const ut = rattaPlatser([
    { time: "2026-09-24T05:38:00.000Z", status: "På väg", location: "Tyskland" },
    { time: "2026-09-23T21:06:00.000Z", status: "På väg", location: "Örebro, Sverige" },
    { time: "2026-09-15T12:29:00.000Z", status: "På väg", location: "Tyskland" },
  ]);
  assert.deepEqual(ut.map((e) => e.location), ["", "Örebro, Sverige", "Tyskland"]);
});

test("rattaPlatser – sista ledet i annat land blankas även utan skanning i Sverige", () => {
  const ut = rattaPlatser([{ time: "2026-09-29T15:45:00.000Z", status: "Levererad", location: "Tyskland" }]);
  assert.equal(ut[0].location, "");
});

test("rattaPlatser – rör inte ort, Sverige, retur eller PostNords förhandsavisering", () => {
  const in_ = [
    { time: "2026-09-29T12:00:00.000Z", status: "Returneras", location: "Tyskland" },
    { time: "2026-09-28T12:00:00.000Z", status: "På väg", location: "Køge, Danmark" },
    { time: "2026-09-27T12:00:00.000Z", status: "Levererad", location: "Sverige" },
    { time: "2026-09-26T12:00:00.000Z", status: "På väg", location: "Växjö, Sverige" },
    { time: "2026-09-23T12:00:00.000Z", status: "På väg", location: "Tyskland" },
    { time: "2026-09-21T12:00:00.000Z", status: "På väg", location: "Sverige" },
  ];
  assert.deepEqual(rattaPlatser(in_), in_);
});

test("dedupeEvents – samma leverans från två transportörer blir en rad", () => {
  const ut = dedupeEvents([
    { time: "2026-09-18T16:44:08.000Z", description: "Paketet är levererat.", location: "Sverige" },
    { time: "2026-09-18T16:44:00.000Z", description: "Paketet är levererat.", location: "Sverige" },
    { time: "2026-09-18T16:29:15.000Z", description: "Paketet är ute för leverans.", location: "Sverige" },
    { time: "2026-09-18T16:29:14.000Z", description: "Paketet har anlänt till en terminal.", location: "Sverige" },
  ]);
  assert.equal(ut.length, 3);
  assert.equal(ut[0].time, "2026-09-18T16:44:08.000Z");
});

test("upphämtningsställe med bindestreck översätts", () => {
  assert.equal(matchPhrase("Package arrived at pick-up point"), "Paketet finns för upphämtning hos ditt ombud.");
  assert.equal(matchPhrase("Available for pick-up"), "Paketet finns för upphämtning hos ditt ombud.");
});

test("☠️ matchPhraseForStage: en leveransfras kräver stage Delivered", () => {
  const brevlada = "Paketet har levererats till mottagarens brevlåda.";
  // En riktig leverans, eller en händelse utan stage, översätts som förut.
  assert.equal(matchPhraseForStage("The shipment item has been delivered to the recipient's mailbox", "Delivered"), brevlada);
  assert.equal(matchPhraseForStage("The shipment item has been delivered to the recipient's mailbox"), brevlada);
  assert.equal(matchPhraseForStage("The shipment item has been delivered to the recipient's mailbox", ""), brevlada);
  assert.equal(matchPhraseForStage("Delivered", "Delivered"), "Paketet är levererat.");
  // En avi låter som en leverans men är det inte.
  for (const text of [
    "A notification has been delivered to the recipient",
    "A notice has been left in the recipient's mailbox",
    "Reminder: the item has been delivered to the recipient's mailbox",
    "The recipient has been notified and the item delivered to the service point",
  ]) {
    assert.equal(matchPhraseForStage(text, "OutForDelivery"), AVI_FRAS, text);
  }
  // Hos ombudet har egen fras sedan 2026-12-03, samma ord som stagens text för
  // AvailableForPickup. Frasen gäller också när 17TRACK säger Delivered.
  assert.equal(matchPhraseForStage("The item has been delivered to the service point", "AvailableForPickup"), "Paketet finns för upphämtning hos ditt ombud.");
  assert.equal(matchPhraseForStage("The item has been delivered to the service point", "Delivered"), "Paketet finns för upphämtning hos ditt ombud.");
  assert.equal(matchPhraseForStage("Delivered", "InTransit"), null);
});

test("matchPhraseForStage: övriga fraser rörs inte av stage", () => {
  for (const text of ["Arrived at sorting center", "Out for delivery", "Package arrived at pick-up point", "Delivery attempt failed"]) {
    assert.equal(matchPhraseForStage(text, "OutForDelivery"), matchPhrase(text), text);
    assert.equal(matchPhraseForStage(text, "Delivered"), matchPhrase(text), text);
  }
  assert.equal(matchPhraseForStage("Mystery text", "OutForDelivery"), null);
});

test("textUtanFras – loggar originaltexten på en avvikande stage utan fras", () => {
  assert.equal(
    textUtanFras("Försändelsen har aviserats", null, "Exception", "Exception_Other"),
    '[track] text utan fras (Exception, Exception_Other): "Försändelsen har aviserats"',
  );
  assert.equal(
    textUtanFras("Something new", null, "DeliveryFailure"),
    '[track] text utan fras (DeliveryFailure): "Something new"',
  );
  // Utan stage visar sidan transportörens egen text, och den loggas också.
  assert.equal(textUtanFras("Unknown status", null, ""), '[track] text utan fras (ingen stage): "Unknown status"');
});

test("textUtanFras – ingen rad när en fras träffade eller stagen är en vanlig transportstage", () => {
  assert.equal(textUtanFras("Out for delivery", "Paketet är ute för leverans.", "OutForDelivery"), null);
  for (const stage of ["InfoReceived", "PickedUp", "Departure", "Arrival", "InTransit", "Delivered"]) {
    assert.equal(textUtanFras("Mystery text", null, stage), null, stage);
  }
  assert.equal(textUtanFras("   ", null, "Exception"), null);
});

test("loggtext – en rad, högst 200 tecken, utan nummer och e-postadresser", () => {
  assert.equal(loggtext("  Notification\n sent  to\trecipient "), "Notification sent to recipient");
  assert.equal(loggtext("SMS sent to +46 70-123 45 67"), "SMS sent to #");
  assert.equal(loggtext("Item CC000000001DE redirected"), "Item CC#DE redirected");
  assert.equal(loggtext("Mail sent to kund@example.invalid"), "Mail sent to [e-post]");
  // Kortare sifferföljder står kvar: en tid, en lucka, ett paket av två.
  assert.equal(loggtext("Pickup before 18:00 at locker 12, parcel 1 of 2"), "Pickup before 18:00 at locker 12, parcel 1 of 2");
  assert.equal(loggtext("x".repeat(250)).length, 200);
});

test("dedupeEvents – samma händelse från två transportörer, den ena med bara landet", () => {
  // DHL och PostNord rapporterade varje leverans så (genomgången 2026-10-28).
  const ut = dedupeEvents([
    { time: "2026-10-28T13:34:36.000Z", description: "Paketet är levererat.", location: "Uddevalla, Sverige" },
    { time: "2026-10-28T13:34:00.000Z", description: "Paketet är levererat.", location: "Sverige" },
    { time: "2026-10-28T13:34:10.000Z", description: "Paketet är levererat.", location: "" },
  ]);
  assert.deepEqual(ut.map((e) => e.location), ["Uddevalla, Sverige"]);
});

test("dedupeEvents – två orter samma minut är två händelser", () => {
  const ut = dedupeEvents([
    { time: "2026-10-22T09:20:00.000Z", description: "Paketet är på väg genom transportnätet.", location: "Gorzow Wielkopolski, Polen" },
    { time: "2026-10-22T09:20:00.000Z", description: "Paketet är på väg genom transportnätet.", location: "Dobra, Polen" },
    { time: "2026-10-22T09:20:00.000Z", description: "Paketet är på väg genom transportnätet.", location: "Tyskland" },
  ]);
  assert.equal(ut.length, 3);
});

test("svLocation – en ort stavas likadant, och en transportör är ingen plats", () => {
  assert.equal(svLocation("Koege, Denmark"), "Køge, Danmark");
  assert.equal(svLocation("", { city: "Koege", country: "DK" }), "Køge, Danmark");
  assert.equal(svLocation("", { city: "Køge", country: "DK" }), "Køge, Danmark");
  assert.equal(svLocation("", { city: "El Prat De Llobregat (barcelona)", country: "ES" }), "El Prat de Llobregat, Spanien");
  assert.equal(svLocation("PostNord"), "");
  assert.equal(svLocation("", { city: "PostNord", country: "SE" }), "Sverige");
  assert.equal(svLocation("Malmö, Sweden"), "Malmö, Sverige");
});


test("☠️ PostNords mejl till mottagaren är ingen avvikelse (order 10111, 2026-10-28)", () => {
  const text = "E-mail notification has been sent to the recipient";
  assert.equal(matchPhrase(text), MEJL_FRAS);
  // 17TRACK kallade händelsen Exception_Delayed. Frasen står, och ingen loggrad.
  assert.equal(matchPhraseForStage(text, "Exception"), MEJL_FRAS);
  assert.equal(textUtanFras(text, matchPhraseForStage(text, "Exception"), "Exception", "Exception_Delayed"), null);
  for (const t of ["Notified by e-mail", "An email notification was sent", "e-mail sent to the consignee"]) {
    assert.equal(matchPhrase(t), MEJL_FRAS, t);
  }
  // En verklig försening är fortfarande en avvikelse.
  assert.equal(matchPhrase("Shipment delayed"), "Det har uppstått en avvikelse i leveransen.");
});

test("statusUtanNotis – ett meddelande till kunden gör inte paketet till en avvikelse", () => {
  assert.ok(NOTISFRASER.has(MEJL_FRAS) && NOTISFRASER.has(AVI_FRAS));
  assert.equal(statusUtanNotis("Exception", MEJL_FRAS), "InTransit");
  assert.equal(statusUtanNotis("Exception", AVI_FRAS), "InTransit");
  // En verklig avvikelse, och andra statusar, står kvar.
  assert.equal(statusUtanNotis("Exception", "Det har uppstått en avvikelse i leveransen."), "Exception");
  assert.equal(statusUtanNotis("Exception", undefined), "Exception");
  assert.equal(statusUtanNotis("Delivered", MEJL_FRAS), "Delivered");
  assert.equal(statusUtanNotis("OutForDelivery", AVI_FRAS), "OutForDelivery");
});

test("☠️ ombudsmönstren i track-i18n och delivery-status är samma (tvillingar)", async () => {
  const i18n = await import("./track-i18n.ts");
  const ds = await import("./delivery-status.ts");
  for (const namn of ["OMBUD_HAMTAT", "OMBUD_VANTAR", "OMBUD_AVSANDARE", "OMBUD_AV_BUDET", "INTE_LEVERERAT"] as const) {
    assert.equal(i18n[namn].source, ds[namn].source, namn);
    assert.equal(i18n[namn].flags, ds[namn].flags, namn);
  }
});

test("☠️ matchPhrase – ett paket hos ett ombud är inte 'levererat' på /sparning (2026-12-03)", async () => {
  const { matchPhrase } = await import("./track-i18n.ts");
  const hos = "Paketet finns för upphämtning hos ditt ombud.";
  assert.equal(matchPhrase("The parcel has been delivered at the ParcelShop (see ParcelShop information)."), hos);
  assert.equal(matchPhrase("Delivered to UPS Access Point™ location and awaiting customer pickup."), hos);
  assert.equal(matchPhrase("Delivered to OOH Point"), hos);
  // Före upphämtningsregeln, som annars läste "picked up by" som transportören.
  assert.equal(matchPhrase("The parcel has been picked up by the consignee from the ParcelShop."), "Paketet är hämtat hos ombudet.");
  // Avsändarens inlämning är inte ombudet hos kunden.
  assert.notEqual(matchPhrase("The parcel was handed over to the ParcelShop by the sender."), hos);
  // Vanligt levererat som förut.
  assert.equal(matchPhrase("The parcel has been delivered."), "Paketet är levererat.");
});

test("☠️ matchPhrase – ett misslyckat försök till ombudet och budets upphämtning är inte ombudet (granskningen 2026-12-03)", async () => {
  const { matchPhrase } = await import("./track-i18n.ts");
  const hos = "Paketet finns för upphämtning hos ditt ombud.";
  const hamtat = "Paketet är hämtat hos ombudet.";
  assert.notEqual(matchPhrase("The parcel could not be delivered to the ParcelShop."), hos);
  assert.notEqual(matchPhrase("The parcel is expected to be delivered to the ParcelShop during the day"), hos);
  assert.notEqual(matchPhrase("The parcel has been picked up from the ParcelShop by GLS"), hamtat);
  assert.notEqual(matchPhrase("Shipment picked up from service point by courier"), hamtat);
  // Som förut.
  assert.equal(matchPhrase("The parcel has been picked up from the ParcelShop."), hamtat);
  assert.equal(matchPhrase("The parcel was collected by the recipient at the pick-up point"), hamtat);
  assert.equal(matchPhrase("The parcel has been handed over to the GLS ParcelShop"), hos);
});
