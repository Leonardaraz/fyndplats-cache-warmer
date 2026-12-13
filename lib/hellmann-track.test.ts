// lib/hellmann-track.test.ts
//
// Kör med: `pnpm test` (node --test --experimental-strip-types).
//
// Svaret nedan är påhittat. Fälten har samma namn som Hellmanns publika
// spårningssida läser (sidans JavaScript, 2026-12-13), men inga värden kommer
// från en riktig sändning. Avsändarfälten har egna påhittade värden, så att
// provet ser om något av dem läcker ut.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  HELLMANN_API,
  hellmannDatumUtanTid,
  hellmannKollinummer,
  hellmannSokUrl,
  hellmannSvaradeInte,
  tolkaHellmannSvar,
} from "./hellmann-track.ts";

/** Påhittade kollinummer med giltig kontrollsiffra. */
const KOLLI = "300000000000000018";
const KOLLI_2 = "300000000000000025";

const AVSANDARE = {
  internalShipmentId: "PAHITTAT-SANDNINGSID-1",
  handlingLocation: "AVSANDARORT-PAHITTAD",
  consignorReference: "AVSANDARREF-PAHITTAD",
  consigneeReference: "MOTTAGARREF-PAHITTAD",
  consignor: { name1: "AVSANDARNAMN-PAHITTAT", city: "AVSANDARSTAD-PAHITTAD" },
  consignee: { name1: "MOTTAGARNAMN-PAHITTAT", city: "MOTTAGARSTAD-PAHITTAD" },
  cargoDetails: { weight: 63, description: "GODS-PAHITTAT" },
  collis: [{ nve: KOLLI }, { nve: KOLLI_2 }],
  roadProduct: "Groupage",
};

const LEVERERAD = {
  ...AVSANDARE,
  roadStatusFilter: "DELIVERED",
  returnShipmentOriginal: false,
  roadTransportPlanIcons: {
    shipmentInDb: true,
    shipmentInDbDate: "2026-01-05T09:10:00",
    shipmentWasTakenOverIcon: true,
    shipmentWasTakenOverIconDate: "2026-01-05T15:30:00",
    shipmentOnRouteToDepotIcon: true,
    shipmentOnRouteToDepotIconDate: "2026-01-06T02:00:00",
    shipmentDischargedIcon: true,
    shipmentDischargedIconDate: "2026-01-07T06:45:00",
    shipmentOnRouteToConsigneeIcon: true,
    shipmentOnRouteToConsigneeIconDate: "2026-01-07T07:30:00",
    shipmentDeliveredIcon: true,
    shipmentDeliveredIconDate: "2026-01-07T08:37:00",
  },
};

test("kollinummer: 18–20 siffror skickas exakt som de står, med 00 kvar och utan kontrollsiffra", () => {
  assert.equal(hellmannKollinummer(KOLLI), KOLLI);
  assert.equal(hellmannKollinummer(` ${KOLLI_2} `), KOLLI_2);
  // ☠️ Formen från order 10398 (påhittade siffror): 19 siffror som börjar på
  // 00, utan GS1:s kontrollsiffra. Hellmann hittar den bara med 00 kvar.
  assert.equal(hellmannKollinummer("0034000000000000001"), "0034000000000000001");
  assert.equal(hellmannKollinummer(`00${KOLLI}`), `00${KOLLI}`);
  assert.equal(hellmannKollinummer("300000000000000019"), "300000000000000019");
  assert.equal(hellmannSokUrl("0034000000000000001"), `${HELLMANN_API}/search?hps.collino=0034000000000000001`);
});

test("kollinummer: fel längd, bokstäver och bara nollor frågas inte", () => {
  assert.equal(hellmannKollinummer("30000000000000001"), null);
  assert.equal(hellmannKollinummer("300000000000000000001"), null);
  assert.equal(hellmannKollinummer("1Z0000000000000000"), null);
  assert.equal(hellmannKollinummer("000000000000000000"), null);
  // Paketbolagens former är inga kollinummer: DPD 14 siffror, GLS 11.
  assert.equal(hellmannKollinummer("01000000000000"), null);
  assert.equal(hellmannKollinummer("00000000001"), null);
});

test("sökningen går till Hellmanns road-API med kollinumret", () => {
  assert.equal(hellmannSokUrl(KOLLI), `${HELLMANN_API}/search?hps.collino=${KOLLI}`);
  assert.ok(HELLMANN_API.startsWith("https://public-road.tracking.hellmann.net/"));
});

test("Hellmann svarade inte: tidsgräns, för många anrop och serverfel, men inte 404", () => {
  for (const s of [408, 429, 500, 502, 503]) assert.equal(hellmannSvaradeInte(s), true, String(s));
  for (const s of [400, 403, 404]) assert.equal(hellmannSvaradeInte(s), false, String(s));
});

test("en levererad sändning: Levererad, en händelse per steg, nyast först", () => {
  const s = tolkaHellmannSvar(LEVERERAD);
  assert.ok(s);
  assert.equal(s.status, "Delivered");
  assert.deepEqual(
    s.handelser.map((h) => h.etikett),
    ["Levererad", "Ute för leverans", "Ankommen till terminal", "På väg", "Hämtad", "Registrerad"],
  );
  assert.equal(s.handelser[0].tid, "2026-01-07T08:37:00");
  // Ingen ort, och inget "vårt lager": Fyndplats har inget eget (lib/lagerpastaende.test.ts).
  assert.equal(s.handelser.at(-2)!.text, "Hellmann har hämtat sändningen från EU-lagret.");
});

test("☠️ inget om avsändaren, mottagaren, godset eller Hellmanns sändningsnummer lämnar modulen", () => {
  const ut = JSON.stringify(tolkaHellmannSvar(LEVERERAD));
  for (const varde of [
    "PAHITTAT-SANDNINGSID-1",
    "AVSANDARORT-PAHITTAD",
    "AVSANDARREF-PAHITTAD",
    "MOTTAGARREF-PAHITTAD",
    "AVSANDARNAMN-PAHITTAT",
    "AVSANDARSTAD-PAHITTAD",
    "MOTTAGARNAMN-PAHITTAT",
    "MOTTAGARSTAD-PAHITTAD",
    "GODS-PAHITTAT",
    KOLLI,
    KOLLI_2,
    "Groupage",
  ]) {
    assert.ok(!ut.includes(varde), `${varde} läckte: ${ut}`);
  }
  assert.deepEqual(Object.keys(tolkaHellmannSvar(LEVERERAD)!).sort(), ["handelser", "status"]);
});

test("☠️ en retur som kommit fram till avsändaren är inte levererad", () => {
  const s = tolkaHellmannSvar({ ...LEVERERAD, returnShipmentOriginal: true });
  assert.ok(s);
  assert.equal(s.status, "Returning");
  assert.equal(s.handelser[0].etikett, "Returneras");
  assert.match(s.handelser[0].text, /tillbaka till avsändaren/);
  assert.ok(!s.handelser.some((h) => h.etikett === "Levererad"));
});

test("på väg: statusen följer det senaste steget när Hellmann säger ON_SCHEDULE", () => {
  const plan = {
    shipmentInDb: true,
    shipmentInDbDate: "2026-01-05T09:10:00",
    shipmentWasTakenOverIcon: true,
    shipmentWasTakenOverIconDate: "2026-01-05T15:30:00",
  };
  assert.equal(tolkaHellmannSvar({ roadStatusFilter: "ON_SCHEDULE", roadTransportPlanIcons: plan })?.status, "PickedUp");
  const depa = { ...plan, shipmentOnRouteToDepotIcon: true, shipmentOnRouteToDepotIconDate: "2026-01-06T02:00:00" };
  assert.equal(tolkaHellmannSvar({ roadStatusFilter: "ON_SCHEDULE", roadTransportPlanIcons: depa })?.status, "InTransit");
  assert.equal(tolkaHellmannSvar({ roadStatusFilter: "OPEN", roadTransportPlanIcons: { shipmentInDb: true } })?.status, "InfoReceived");
});

test("ute för leverans och utredning följer Hellmanns status", () => {
  const plan = { shipmentWasTakenOverIcon: true, shipmentWasTakenOverIconDate: "2026-01-05T15:30:00" };
  assert.equal(tolkaHellmannSvar({ roadStatusFilter: "IN_DELIVERY", roadTransportPlanIcons: plan })?.status, "OutForDelivery");
  assert.equal(tolkaHellmannSvar({ roadStatusFilter: "IN_CLARIFICATION", roadTransportPlanIcons: plan })?.status, "Exception");
});

test("ett steg som nåtts utan datum räknas i statusen men blir ingen händelse", () => {
  const s = tolkaHellmannSvar({
    roadTransportPlanIcons: {
      shipmentInDb: true,
      shipmentInDbDate: "2026-01-05T09:10:00",
      shipmentWasTakenOverIcon: true,
    },
  });
  assert.ok(s);
  assert.equal(s.status, "PickedUp");
  assert.deepEqual(s.handelser.map((h) => h.etikett), ["Registrerad"]);
});

test("tider: ISO med och utan tidszon står kvar, millisekunder blir ISO, annat släpps", () => {
  const ms = Date.UTC(2026, 0, 7, 7, 37);
  const s = tolkaHellmannSvar({
    roadStatusFilter: "DELIVERED",
    roadTransportPlanIcons: {
      shipmentWasTakenOverIcon: true,
      shipmentWasTakenOverIconDate: "2026-01-05T15:30:00+01:00",
      shipmentOnRouteToDepotIcon: true,
      shipmentOnRouteToDepotIconDate: "inte ett datum",
      shipmentDeliveredIcon: true,
      shipmentDeliveredIconDate: ms,
    },
  });
  assert.ok(s);
  assert.deepEqual(s.handelser.map((h) => h.tid), [new Date(ms).toISOString(), "2026-01-05T15:30:00+01:00"]);
});

test("tider: ett datum utan klockslag räknas, och samma tid följer transportplanens ordning", () => {
  const s = tolkaHellmannSvar({
    roadStatusFilter: "DELIVERED",
    roadTransportPlanIcons: {
      shipmentInDb: true,
      shipmentInDbDate: "2026-01-05",
      shipmentWasTakenOverIcon: true,
      shipmentWasTakenOverIconDate: "2026-01-05",
      shipmentDeliveredIcon: true,
      shipmentDeliveredIconDate: "2026-01-07",
    },
  });
  assert.ok(s);
  assert.equal(s.status, "Delivered");
  assert.deepEqual(s.handelser.map((h) => [h.tid, h.etikett]), [
    ["2026-01-07", "Levererad"],
    ["2026-01-05", "Hämtad"],
    ["2026-01-05", "Registrerad"],
  ]);
  assert.equal(hellmannDatumUtanTid("2026-01-07"), true);
  assert.equal(hellmannDatumUtanTid("2026-01-07T08:37:00"), false);
});

test("tider: mellanslag, tysk form och sekunder blir samma ISO som Hellmanns vanliga", () => {
  const s = tolkaHellmannSvar({
    roadStatusFilter: "DELIVERED",
    roadTransportPlanIcons: {
      shipmentInDbDate: Date.UTC(2026, 0, 5, 9, 0) / 1000,
      shipmentWasTakenOverIconDate: "2026-01-05 15:30:00",
      shipmentOnRouteToDepotIconDate: "05.01.2026 21:15",
      shipmentDischargedIconDate: "06.01.2026",
      shipmentDeliveredIconDate: "2026-13-45T08:37:00",
    },
  });
  assert.ok(s);
  assert.deepEqual(s.handelser.map((h) => [h.etikett, h.tid]), [
    ["Ankommen till terminal", "2026-01-06"],
    ["På väg", "2026-01-05T21:15:00"],
    ["Hämtad", "2026-01-05T15:30:00"],
    ["Registrerad", "2026-01-05T09:00:00.000Z"],
  ]);
});

test("svar som inte är en sändning ger null", () => {
  for (const svar of [null, undefined, "", 404, {}, [], { error: true, code: 404, message: "Not Found" }]) {
    assert.equal(tolkaHellmannSvar(svar), null, JSON.stringify(svar));
  }
  assert.equal(tolkaHellmannSvar({ roadTransportPlanIcons: {} }), null);
});

test("en lista med sändningar: den första som är en sändning gäller", () => {
  const s = tolkaHellmannSvar([{ annat: 1 }, LEVERERAD]);
  assert.equal(s?.status, "Delivered");
});

test("källan loggar aldrig Hellmanns svar och skickar bara kollinumret", () => {
  const kalla = readFileSync(join(process.cwd(), "lib/hellmann-source.ts"), "utf8");
  assert.ok(!/console\.\w+\([^)]*(json|svar|body)\b/i.test(kalla), "källan loggar svaret");
  assert.ok(kalla.includes("tolkaHellmannSvar("), "källan släpper svaret förbi tolkningen");
  assert.ok(!/postcode|postnummer/i.test(kalla.replace(/\/\/.*$/gm, "")), "källan skickar ett postnummer");
});

test("/api/track frågar Hellmann efter 17TRACK och före registreringen, bara utan händelser", () => {
  const route = readFileSync(join(process.cwd(), "app/api/track/route.ts"), "utf8");
  const get = route.slice(route.indexOf("export async function GET"));
  const las = get.indexOf("json = await gettrackinfo(tn, apiKey)");
  const hellmann = get.indexOf("const hellmann = await hellmannSvar(tn)", las);
  const registrera = get.indexOf("await registerWith17Track(tn)");
  assert.ok(las > 0 && hellmann > las, "Hellmann frågas före 17TRACK: DHL:s och PostNords kolli går till Hellmann");
  assert.ok(registrera > hellmann, "Hellmanns kolli registreras hos 17TRACK innan Hellmann frågas");
  assert.match(get.slice(las, hellmann), /if \(!hasRealEvents\(json\)\) \{\s*$/, "Hellmann frågas fast 17TRACK har händelser");
});

test("pollen frågar Hellmann bara utan andra källor, och gamla levererat ger inget mejl", () => {
  const poll = readFileSync(join(process.cwd(), "app/api/cron/ae-delivery-poll/route.ts"), "utf8");
  assert.match(poll, /!ae && !gls && !harHandelser17\(t17\) && hellmannKollinummer\(rad\.tracking_number\)/);
  assert.match(poll, /\(kalla === "17TRACK" \|\| kalla === "Hellmann"\) && gammalLeverans\(/);
});
