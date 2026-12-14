// Run: node --test --experimental-strip-types lib/delivery-status.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AVI_UTAN_KOD,
  GLS_VANTAN_MAX_MS,
  GAMMAL_LEVERANS_DAGAR,
  HAMTNING_VANTAN_MAX_DAGAR,
  gammalLeverans,
  OMBUDSLARM,
  PAMINNELSE,
  UTE_FOR_LEVERANS_SEN_TIMME,
  levereratUtanHamtning,
  notisNycklar,
  nyastTid,
  ombudsRad,
  orderDagNyckel,
  paminnelseLage,
  sistaLedetsHandelser,
  sparningsStatus,
  stoppSkal,
  svenskDag,
  svenskTimme,
  texterAv,
  uteForLeveransIdag,
  POLL_MAX_PER_KÖRNING,
  POLL_MAX_ÅLDER_DAGAR,
  POLL_STATUSAR,
  dedupStatus,
  larmText,
  leveransBeslut,
  mappningsStatus,
  medGlsStatus,
  ombudsLage,
  skaSkrivaStatus,
  väntaPåGls,
  ärTerminalStatus,
} from "./delivery-status.ts";
import type { DeliveryStatus } from "../emails/delivery-notification.tsx";
import type { NotisStatus } from "./delivery-status.ts";

// Transportörernas egna texter. GLS och UPS är ordagrant som de skriver;
// "Delivered to OOH Point" är GLS statustext för DSV:s ombud (rstt029,
// 2026-12-03, order 10279 och 10290).
const GLS_HOS_OMBUDET = "The parcel has been delivered at the ParcelShop (see ParcelShop information).";
const GLS_OOH = "Delivered to OOH Point";
const UPS_HOS_OMBUDET = "Delivered to UPS Access Point™ location and awaiting customer pickup.";
const GLS_HAMTAT = "The parcel has been picked up from the ParcelShop.";

const mejl = (status: string) => ({ typ: "mejl", status });

test("leveransBeslut – levererat och ute för leverans som förut", () => {
  assert.deepEqual(leveransBeslut({ status: "Delivered" }), mejl("delivered"));
  assert.deepEqual(leveransBeslut({ status: "OutForDelivery", transportor: "PostNord" }), mejl("out_for_delivery"));
  assert.deepEqual(leveransBeslut({ status: "Delivered", texterNyastForst: ["The parcel has been delivered."] }), mejl("delivered"));
});

test("☠️ leveransBeslut – Delivered hos ett ombud är 'kan hämtas', aldrig levererat (audit 2026-12-03)", () => {
  for (const text of [GLS_HOS_OMBUDET, GLS_OOH, UPS_HOS_OMBUDET, "Package arrived at pick-up point", "Försändelsen finns att hämta på utlämningsstället"]) {
    assert.deepEqual(leveransBeslut({ status: "Delivered", texterNyastForst: [text] }), mejl("available_for_pickup"), text);
  }
  // Ute för leverans och ett misslyckat försök när paketet redan ligger där
  // (10262, 10274 och 10311 fick "ute för leverans" hos ombudet).
  assert.deepEqual(leveransBeslut({ status: "OutForDelivery", transportor: "PostNord", texterNyastForst: [GLS_HOS_OMBUDET] }), mejl("available_for_pickup"));
  assert.deepEqual(leveransBeslut({ status: "DeliveryFailure", texterNyastForst: [UPS_HOS_OMBUDET] }), mejl("available_for_pickup"));
});

test("leveransBeslut – hämtat hos ombudet är levererat", () => {
  assert.deepEqual(leveransBeslut({ status: "Delivered", texterNyastForst: [GLS_HAMTAT, GLS_HOS_OMBUDET] }), mejl("delivered"));
  assert.deepEqual(leveransBeslut({ status: "Delivered", texterNyastForst: ["The shipment has been picked up by the recipient", UPS_HOS_OMBUDET] }), mejl("delivered"));
});

test("☠️ leveransBeslut – 17TRACK:s AvailableForPickup ensam ger inget 'kan hämtas' (10327, 2026-12-04)", () => {
  // Förut: mejl("available_for_pickup") på statusen ensam.
  assert.deepEqual(leveransBeslut({ status: "AvailableForPickup" }), { typ: "inget" });
  // Transportörens egen status (GLS) eller AliExpress härledning ur en ombudsrad räcker.
  assert.deepEqual(leveransBeslut({ status: "AvailableForPickup", egenOmbudsstatus: true }), mejl("available_for_pickup"));
  // En ombudsrad i sista ledet räcker.
  assert.deepEqual(leveransBeslut({ status: "AvailableForPickup", texterNyastForst: [UPS_HOS_OMBUDET] }), mejl("available_for_pickup"));
  // Texten säger att kunden har hämtat det: levererat (förut inget, och levererat kom aldrig om 17TRACK stod kvar).
  assert.deepEqual(leveransBeslut({ status: "AvailableForPickup", texterNyastForst: [GLS_HAMTAT] }), mejl("delivered"));
});

test("☠️ leveransBeslut – inget 'ute för leverans' för GLS: DSV kör ofta till ett ombud och skickar egna sms", () => {
  for (const bud of ["GLS", "DSV", "Schenker"]) {
    assert.deepEqual(leveransBeslut({ status: "OutForDelivery", transportor: bud }), { typ: "inget" }, bud);
  }
  for (const bud of ["PostNord", "DPD", "UPS", "DHL", undefined]) {
    assert.deepEqual(leveransBeslut({ status: "OutForDelivery", transportor: bud }), mejl("out_for_delivery"), String(bud));
  }
});

test("leveransBeslut – misslyckad leverans ger mejl, retur, förlust och skada bara larm", () => {
  assert.deepEqual(leveransBeslut({ status: "DeliveryFailure", subStatus: "DeliveryFailure_NoBody" }), mejl("delivery_failed"));
  assert.deepEqual(leveransBeslut({ status: "Returning" }), { typ: "larm", lage: "Returning" });
  assert.deepEqual(leveransBeslut({ status: "Exception", subStatus: "Exception_Lost" }), { typ: "larm", lage: "Exception_Lost" });
  assert.deepEqual(leveransBeslut({ status: "Exception", subStatus: "Exception_Damage" }), { typ: "larm", lage: "Exception_Damage" });
});

test("☠️ leveransBeslut – fel registrering och vanliga avvikelser larmar inte", () => {
  // NotFound och Expired kommer från en registrering hos fel transportör
  // (10340 registrerades som PPL), och Exception_Delayed är bara en försening.
  for (const [status, subStatus] of [["NotFound", undefined], ["Expired", undefined], ["Exception", "Exception_Delayed"], ["Exception", "Exception_Other"], ["InTransit", undefined], ["InfoReceived", undefined], ["", undefined]] as const) {
    assert.deepEqual(leveransBeslut({ status, subStatus }), { typ: "inget" }, `${status}/${String(subStatus)}`);
  }
});

test("ombudsLage – senaste raden som säger något avgör", () => {
  assert.equal(ombudsLage([GLS_HOS_OMBUDET]), "vantar");
  assert.equal(ombudsLage([GLS_HAMTAT, GLS_HOS_OMBUDET]), "hamtat");
  // Ett meddelande ovanpå säger inte att paketet flyttat.
  assert.equal(ombudsLage(["E-mail notification has been sent to the recipient", GLS_HOS_OMBUDET]), "vantar");
  assert.equal(ombudsLage(["Shipping update", UPS_HOS_OMBUDET]), "vantar");
  // En vanlig rad ovanpå avgör: paketet är inte där längre.
  assert.equal(ombudsLage(["The parcel has been delivered.", GLS_HOS_OMBUDET]), null);
  assert.equal(ombudsLage([]), null);
});

test("☠️ ombudsLage – avsändarens inlämning och transportörens upphämtning är början av resan", () => {
  assert.equal(ombudsLage(["The parcel was handed over to the ParcelShop by the sender."]), null);
  assert.equal(ombudsLage(["The parcel was picked up at the ParcelShop by GLS."]), null);
  assert.equal(ombudsLage(["Package collected by carrier."]), null);
});

test("☠️ medGlsStatus – GLS egen status avgör för GLS-paket (10279 och 10290, 2026-12-03)", () => {
  // AliExpress: "Package delivered." 17TRACK: Delivered. GLS: DELIVEREDPS.
  assert.deepEqual(medGlsStatus(mejl("delivered") as never, "AvailableForPickup"), mejl("available_for_pickup"));
  assert.deepEqual(medGlsStatus(mejl("available_for_pickup") as never, "Delivered"), mejl("delivered"));
  assert.deepEqual(medGlsStatus(mejl("delivered") as never, "Delivered"), mejl("delivered"));
  // GLS ser paketet på väg: inget förrän de är överens.
  assert.deepEqual(medGlsStatus(mejl("delivered") as never, "InTransit"), { typ: "inget" });
  // GLS kände inte numret (eller webhooken fick inget svar): beslutet står kvar.
  assert.deepEqual(medGlsStatus(mejl("delivered") as never, null), mejl("delivered"));
  // Bara levererat och kan hämtas rörs.
  assert.deepEqual(medGlsStatus(mejl("delivery_failed") as never, "Delivered"), mejl("delivery_failed"));
  assert.deepEqual(medGlsStatus({ typ: "inget" }, "Delivered"), { typ: "inget" });
});

test("☠️ väntaPåGls – GLS svarade inte: AliExpress-pollen väntar med levererat och kan hämtas i högst 48 timmar", () => {
  const nu = Date.parse("2026-12-04T02:20:00.000Z");
  const timmarSedan = (h: number) => new Date(nu - h * 60 * 60 * 1000).toISOString();
  // AliExpress "Package delivered." för två timmar sedan: vänta, fråga GLS igen.
  assert.equal(väntaPåGls(mejl("delivered") as never, [timmarSedan(2), timmarSedan(30)], nu), true);
  assert.equal(väntaPåGls(mejl("available_for_pickup") as never, [timmarSedan(2)], nu), true);
  // Den nyaste händelsen avgör, var den än står i listan.
  assert.equal(väntaPåGls(mejl("delivered") as never, [timmarSedan(60), timmarSedan(1)], nu), true);
  // 48 timmar: källan gäller, så att ett GLS som aldrig svarar inte stoppar mejlet för gott.
  assert.equal(GLS_VANTAN_MAX_MS, 48 * 60 * 60 * 1000);
  assert.equal(väntaPåGls(mejl("delivered") as never, [timmarSedan(47.9)], nu), true);
  assert.equal(väntaPåGls(mejl("delivered") as never, [timmarSedan(48)], nu), false);
  assert.equal(väntaPåGls(mejl("delivered") as never, [timmarSedan(72)], nu), false);
  // Ingen tid som går att läsa, eller en tid långt fram: källan gäller som förut.
  assert.equal(väntaPåGls(mejl("delivered") as never, [], nu), false);
  assert.equal(väntaPåGls(mejl("delivered") as never, ["", undefined, "inte ett datum"], nu), false);
  assert.equal(väntaPåGls(mejl("delivered") as never, [new Date(nu + 3 * 24 * 60 * 60 * 1000).toISOString()], nu), false);
  // AliExpress gamla form utan tidszon går också att läsa.
  assert.equal(väntaPåGls(mejl("delivered") as never, ["2026-12-03 22:15:00"], nu), true);
  // Bara de två mejl som GLS rättar väntar. Ute för leverans, misslyckat, larm och inget går som förut.
  assert.equal(väntaPåGls(mejl("out_for_delivery") as never, [timmarSedan(1)], nu), false);
  assert.equal(väntaPåGls(mejl("delivery_failed") as never, [timmarSedan(1)], nu), false);
  assert.equal(väntaPåGls({ typ: "larm", lage: "Returning" }, [timmarSedan(1)], nu), false);
  assert.equal(väntaPåGls({ typ: "inget" }, [timmarSedan(1)], nu), false);
});

test("☠️ väntaPåGls – bara pollen väntar, och bara när GLS inte svarade alls", () => {
  const poll = readFileSync(new URL("../app/api/cron/ae-delivery-poll/route.ts", import.meta.url), "utf8");
  assert.match(poll, /const gls = glsSvar === GLS_INGET_SVAR \? null : glsSvar;/);
  assert.match(poll, /if \(glsSvar === GLS_INGET_SVAR && väntaPåGls\(beslut, ae\?\.events\.map\(\(e\) => e\.time\) \?\? \[\], nu\)\) \{/);
  assert.match(poll, /\$\{summering\.väntarPåGls\} väntar på GLS/);
  // Webhooken väntar inte: den har ingen egen omkörning, och ett GLS som inte svarar får inte stoppa mejlet.
  const webhook = readFileSync(new URL("../app/api/track17-webhook/route.ts", import.meta.url), "utf8");
  assert.match(webhook, /const gls = glsSvar === GLS_INGET_SVAR \? null : glsSvar;/);
  assert.match(webhook, /beslut = medGlsStatus\(beslut, gls, rawStatus\);/);
  assert.doesNotMatch(webhook, /väntaPåGls\(/);
});

test("☠️ mappningsStatus – ett paket hos ett ombud blir aldrig 'delivered'", () => {
  // Annars hade leveranssvepet skickat orderns levererat-mejl ändå.
  assert.equal(mappningsStatus(mejl("available_for_pickup") as never, "Delivered"), "available_for_pickup");
  assert.equal(mappningsStatus(mejl("delivered") as never, "Delivered"), "delivered");
  // Misslyckad leverans stannar i pollen: budet försöker igen eller lämnar paketet hos ett ombud (granskningen 2026-12-03).
  assert.equal(mappningsStatus(mejl("delivery_failed") as never, "DeliveryFailure"), "delivery_failed");
  assert.equal(mappningsStatus({ typ: "inget" }, "OutForDelivery"), "out_for_delivery");
  assert.equal(mappningsStatus({ typ: "larm", lage: "Returning" }, "Returning"), "exception");
  assert.equal(mappningsStatus({ typ: "inget" }, "NotFound"), "exception");
  assert.equal(mappningsStatus({ typ: "inget" }, "InTransit"), null);
});

test("☠️ dedupStatus – avin utan kod har en egen nyckel, så avikönens avi med kod kan komma efter", () => {
  assert.equal(dedupStatus("available_for_pickup"), AVI_UTAN_KOD);
  assert.notEqual(AVI_UTAN_KOD, "available_for_pickup");
  for (const s of ["delivered", "out_for_delivery", "delivery_failed"] as const) assert.equal(dedupStatus(s), s);
});

test("larmText – varje larmläge har en svensk text", () => {
  for (const lage of ["DeliveryFailure", "Returning", "Returned", "Exception_Returning", "Exception_Returned", "Exception_Lost", "Exception_Damage", "Exception_Destroyed", "Exception_Rejected"]) {
    assert.doesNotMatch(larmText(lage), /läget/, lage);
  }
  assert.equal(larmText("Okänt"), "Paketet har läget Okänt");
});

test("ärTerminalStatus – de sju terminala, inget annat", () => {
  for (const s of ["Exception", "DeliveryFailure", "Returning", "Returned", "Expired", "NotFound", "Undelivered"]) {
    assert.equal(ärTerminalStatus(s), true, s);
  }
  for (const s of ["Delivered", "InTransit", "OutForDelivery", undefined]) {
    assert.equal(ärTerminalStatus(s), false, String(s));
  }
});

test("☠️ NotisStatus är en delmängd av mallens DeliveryStatus", () => {
  // Kompileringstidskontroll: bryts unionen i mallen faller den här raden i
  // strip-types-körningen inte — men i `next build` gör den det.
  const a: DeliveryStatus = "delivered" satisfies NotisStatus;
  const b: DeliveryStatus = "out_for_delivery" satisfies NotisStatus;
  const c: DeliveryStatus = "available_for_pickup" satisfies NotisStatus;
  const d: DeliveryStatus = "delivery_failed" satisfies NotisStatus;
  assert.ok(a && b && c && d);
});

test("☠️ pollen tittar på out_for_delivery och available_for_pickup också — annars omöjliggör första mejlet det andra", () => {
  // Ett paket hos ombudet ska få levererat-mejlet när kunden hämtat det.
  assert.deepEqual([...POLL_STATUSAR], ["in_transit", "out_for_delivery", "available_for_pickup", "delivery_failed"]);
});

test("pollens tal är rimliga och positiva", () => {
  assert.ok(POLL_MAX_ÅLDER_DAGAR >= 30 && POLL_MAX_ÅLDER_DAGAR <= 90);
  assert.ok(POLL_MAX_PER_KÖRNING >= 10);
});

test("☠️ skaSkrivaStatus – skickat eller redan skickat, ALDRIG vid Resend-fel", () => {
  assert.equal(skaSkrivaStatus({ sent: true }), true);
  assert.equal(skaSkrivaStatus({ sent: false, reason: "duplicate_suppressed" }), true);
  // Vid fel ska raden ligga kvar så nästa körning försöker igen.
  assert.equal(skaSkrivaStatus({ sent: false, reason: "resend_failed" }), false);
  assert.equal(skaSkrivaStatus({ sent: false, reason: "resend_not_configured" }), false);
  assert.equal(skaSkrivaStatus({ sent: false, reason: "internal_error" }), false);
});

// ── Levererat per order (2026-10-07) ────────────────────────────────────────

import { VÄNTA_PÅ_ÖVRIGA_DAGAR, levereratBeslut, orderNyckel, svepKandidater } from "./delivery-status.ts";

const DAG = 86_400_000;
const NU = Date.UTC(2026, 9, 7, 12);

test("levereratBeslut – ett av två paket framme: vänta", () => {
  assert.equal(levereratBeslut({ statusar: ["delivered", "in_transit"], orderStatus: "FULFILLED", förstaLevererad: NU - 3_600_000, nu: NU }), "vänta");
});

test("levereratBeslut – båda paketen framme och ordern helt skickad: skicka", () => {
  assert.equal(levereratBeslut({ statusar: ["delivered", "delivered"], orderStatus: "FULFILLED", förstaLevererad: NU - DAG, nu: NU }), "skicka");
});

test("levereratBeslut – ett paket: skicka direkt, som förut", () => {
  assert.equal(levereratBeslut({ statusar: ["delivered"], orderStatus: "FULFILLED", förstaLevererad: NU, nu: NU }), "skicka");
});

test("☠️ levereratBeslut – alla kända paket framme men ordern inte helt skickad: vänta", () => {
  // Resten av ordern har inget spårningsnummer än. Mejlet hade sagt
  // "levererat" om varor som inte ens lämnat lagret.
  assert.equal(levereratBeslut({ statusar: ["delivered"], orderStatus: "PARTIALLY_FULFILLED", förstaLevererad: NU, nu: NU }), "vänta");
});

test("levereratBeslut – ordern gick inte att läsa: paketen avgör", () => {
  assert.equal(levereratBeslut({ statusar: ["delivered", "delivered"], orderStatus: null, förstaLevererad: NU, nu: NU }), "skicka");
});

test("☠️ levereratBeslut – ett paket som aldrig rapporteras stoppar inte mejlet för alltid", () => {
  const nyss = NU - (VÄNTA_PÅ_ÖVRIGA_DAGAR * DAG - 60_000);
  const förr = NU - VÄNTA_PÅ_ÖVRIGA_DAGAR * DAG;
  assert.equal(levereratBeslut({ statusar: ["delivered", "exception"], orderStatus: "FULFILLED", förstaLevererad: nyss, nu: NU }), "vänta");
  assert.equal(levereratBeslut({ statusar: ["delivered", "exception"], orderStatus: "FULFILLED", förstaLevererad: förr, nu: NU }), "skicka");
  assert.equal(levereratBeslut({ statusar: ["delivered", "in_transit"], orderStatus: "PARTIALLY_FULFILLED", förstaLevererad: förr, nu: NU }), "skicka");
});

test("levereratBeslut – inget paket levererat: vänta", () => {
  assert.equal(levereratBeslut({ statusar: ["in_transit"], orderStatus: "FULFILLED", förstaLevererad: null, nu: NU }), "vänta");
  assert.equal(levereratBeslut({ statusar: [], orderStatus: null, förstaLevererad: null, nu: NU }), "vänta");
});

test("orderNyckel – kan inte krocka med ett spårningsnummer", () => {
  assert.equal(orderNyckel("10056"), "order:10056");
});

test("skaSkrivaStatus – ett paket som väntar på resten av ordern är framme", () => {
  assert.equal(skaSkrivaStatus({ sent: false, reason: "vantar_pa_ovriga_paket" }), true);
  assert.equal(skaSkrivaStatus({ sent: false, reason: "resend_failed" }), false);
});

test("svepKandidater: order med nyligen levererat paket, kunden från senaste paketet, nycklar för mejlspärren", () => {
  const nu = Date.parse("2026-10-29T12:00:00.000Z");
  const rader = [
    { tracking_number: "A1", order_id: "o1", customer_email: "gammal@x.se", customer_name: "G", status: "in_transit", created_at: "2026-10-20T10:00:00.000Z", levererad_at: null },
    { tracking_number: "A2", order_id: "o1", customer_email: "ny@x.se", customer_name: "N", status: "delivered", created_at: "2026-10-21T10:00:00.000Z", levererad_at: "2026-10-28T10:00:00.000Z" },
    // Levererad för länge sedan: inte med.
    { tracking_number: "B1", order_id: "o2", customer_email: "b@x.se", customer_name: null, status: "delivered", created_at: "2026-10-01T10:00:00.000Z", levererad_at: "2026-10-05T10:00:00.000Z" },
    // Karantän och paket utan order räknas aldrig.
    { tracking_number: "C1", order_id: "o3", customer_email: "c@x.se", customer_name: null, status: "ambiguous", created_at: "2026-10-28T10:00:00.000Z", levererad_at: "2026-10-28T11:00:00.000Z" },
    { tracking_number: "D1", order_id: null, customer_email: "d@x.se", customer_name: null, status: "delivered", created_at: "2026-10-28T10:00:00.000Z", levererad_at: "2026-10-28T11:00:00.000Z" },
  ];
  const k = svepKandidater(rader, nu, 10);
  assert.equal(k.length, 1);
  assert.deepEqual(k[0], {
    order_id: "o1",
    tracking_number: "A2",
    customer_email: "ny@x.se",
    customer_name: "N",
    nycklar: [orderNyckel("o1"), "A1", "A2"],
  });
});

test("☠️ ombudsLage – ett försök som inte lyckades eller ska ske är inte ombudet (granskningen 2026-12-03)", () => {
  // Nekande och framtida: raden säger ingenting om ombudet, och statusen avgör.
  assert.equal(ombudsLage(["The parcel could not be delivered to the ParcelShop."]), null);
  assert.equal(ombudsLage(["The parcel is expected to be delivered to the ParcelShop during the day"]), null);
  assert.equal(ombudsLage(["The receiver requested the package be delivered to a UPS Access Point"]), null);
  // Ett misslyckat försök till ombudet blir alltså "Leveransen misslyckades", inte "kan hämtas".
  assert.deepEqual(
    leveransBeslut({ status: "DeliveryFailure", texterNyastForst: ["The parcel could not be delivered to the ParcelShop."], transportor: "GLS" }),
    mejl("delivery_failed"),
  );
  // De riktiga ombudstexterna som förut.
  assert.equal(ombudsLage([GLS_HOS_OMBUDET]), "vantar");
  assert.equal(ombudsLage([UPS_HOS_OMBUDET]), "vantar");
  assert.equal(ombudsLage([GLS_OOH]), "vantar");
});

test("☠️ ombudsLage – budet som hämtar hos ett ombud i början av resan är inte kundens hämtning (granskningen 2026-12-03)", () => {
  assert.equal(ombudsLage(["The parcel has been picked up from the ParcelShop by GLS"]), null);
  assert.equal(ombudsLage(["Shipment picked up from service point by courier"]), null);
  assert.equal(ombudsLage(["Picked up from the sender's service point"]), null);
  // Kundens hämtning som förut.
  assert.equal(ombudsLage([GLS_HAMTAT]), "hamtat");
  assert.equal(ombudsLage(["The parcel was collected by the recipient at the pick-up point"]), "hamtat");
});

test("☠️ sista ledets händelser på tid, den senaste först, och samma i webhooken, pollen och /api/track", () => {
  const texter = texterAv(sistaLedetsHandelser({ description: "Customer notified by SMS" }, [
    {
      events: [
        { description: "Customer notified by SMS", time_utc: "2026-12-02T11:00:00Z" },
        { description: "Departed from origin facility", time_iso: "2026-11-28T08:00:00+08:00" },
        { description: "The parcel has been delivered at the ParcelShop.", time_utc: "2026-12-02T09:00:00Z" },
        { description: "", time_utc: "2026-12-02T10:00:00Z" },
        { description: "Arrived in Sweden", time_utc: "2026-12-01T09:00:00Z" },
      ],
    },
  ]));
  assert.deepEqual(texter, ["Customer notified by SMS", "The parcel has been delivered at the ParcelShop.", "Arrived in Sweden", "Departed from origin facility"]);
  // Meddelandet överst hoppas över, och den nyaste riktiga raden avgör (som i mejlet).
  assert.equal(ombudsLage(texter), "vantar");
  // /api/track, webhooken och pollen läser samma händelser (10327).
  const track = readFileSync(new URL("../app/api/track/route.ts", import.meta.url), "utf8");
  assert.match(track, /ombudsLage\(texterAv\(sistaLedetsHandelser\(ti\.latest_event, ti\.tracking\?\.providers\)\)\)/);
  assert.match(track, /const status = sparningsStatus\(bas, ombud\);/);
  const webhook = readFileSync(new URL("../app/api/track17-webhook/route.ts", import.meta.url), "utf8");
  assert.match(webhook, /const handelser = sistaLedetsHandelser\(ti\?\.latest_event, ti\?\.tracking\?\.providers\);/);
  const poll = readFileSync(new URL("../app/api/cron/ae-delivery-poll/route.ts", import.meta.url), "utf8");
  assert.match(poll, /const handelser = sistaLedetsHandelser\(t17\?\.latest_event, t17\?\.tracking\?\.providers\);/);
  assert.match(poll, /egenOmbudsstatus: kalla !== "17TRACK"/);
});

test("☠️ larmet vid misslyckad leverans går från kanalen som vann anspråket", () => {
  for (const fil of ["../app/api/track17-webhook/route.ts", "../app/api/cron/ae-delivery-poll/route.ts"]) {
    const kod = readFileSync(new URL(fil, import.meta.url), "utf8");
    assert.match(kod, /=== "delivery_failed" && \(utfall\.sent \|\| utfall\.reason !== "duplicate_suppressed"\)\) \{/, fil);
  }
});

// ---------------------------------------------------------------------------
// Leveransmejlen rätt (2026-12-05): sista ledet, bevis för "kan hämtas",
// DPD:s ombud, hämtat blir levererat, en gång per order och dag, påminnelsen.
// Fallen är byggda efter 10327, 10309, 10258, 10161 och 10299; numren är påhittade.
// ---------------------------------------------------------------------------

const DHL_REDO = "The shipment is ready for collection from a pick-up location.";
const PN_VAL = "Delivery option made by receiver";
const PN_TERMINAL = "The shipment is held at a distribution terminal awaiting the booked delivery date";
const PN_SERVICESTALLE = "The shipment has been delivered to a service point";
const DPD_CENTER = "Parcel at delivery centre";
const DPD_TILL_OMBUD = "Delivery to parcelshop";
const DPD_HAMTAT = "Pickup from parcelshop by consignee";

/** 17TRACK:s push som 10327: PostNord (sista ledet) först, DHL sist, DHL:s rad som latest_event. */
function push10327(dhlTid: string) {
  const pnTid = "2026-12-04T19:30:00Z";
  return {
    latest_event: { description: DHL_REDO, time_utc: dhlTid },
    providers: [
      { provider: { name: "PostNord" }, events: [{ description: PN_TERMINAL, time_utc: pnTid }, { description: PN_VAL, time_utc: "2026-12-04T08:00:00Z" }] },
      { provider: { name: "DHL" }, events: [{ description: DHL_REDO, time_utc: dhlTid }] },
    ],
  };
}

test("☠️ 10327: DHL:s 'ready for collection' ger inget 'kan hämtas' när PostNord håller paketet för hemleverans", () => {
  // Samma minut, och DHL:s rad både före och efter PostNords: sista ledet avgör ändå.
  for (const dhlTid of ["2026-12-04T19:30:00Z", "2026-12-04T19:29:30Z", "2026-12-04T19:30:30Z"]) {
    const p = push10327(dhlTid);
    // Förut: latest_event först och sedan alla leds rader på tid → DHL:s rad → "vantar".
    const forut = [p.latest_event.description, ...p.providers.flatMap((l) => l.events).sort((a, b) => Date.parse(b.time_utc) - Date.parse(a.time_utc)).map((e) => e.description)];
    assert.equal(ombudsLage(forut), "vantar", dhlTid);
    const handelser = sistaLedetsHandelser(p.latest_event, p.providers);
    assert.deepEqual(texterAv(handelser), [PN_TERMINAL, PN_VAL], dhlTid);
    const beslut = leveransBeslut({ status: "AvailableForPickup", texterNyastForst: texterAv(handelser), transportor: "PostNord" });
    assert.deepEqual(beslut, { typ: "inget" }, dhlTid);
    assert.equal(mappningsStatus(beslut, "AvailableForPickup"), null, "raden blir inte 'kan hämtas'");
    assert.equal(stoppSkal({ status: "AvailableForPickup", beslut }), "AvailableForPickup utan ombudsrad i sista ledet");
    assert.equal(sparningsStatus("AvailableForPickup", ombudsLage(texterAv(handelser))), "InTransit", "/sparning säger på väg");
  }
  // PostNords egna rader för hemleverans säger inget om ett ombud.
  for (const t of [PN_VAL, PN_TERMINAL, "The shipment has been delivered according to arrangement with the recipient"]) {
    assert.equal(ombudsLage([t]), null, t);
  }
});

test("☠️ 10309: PostNords 'delivered to a service point' ger fortfarande 'kan hämtas', vad DHL än skriver", () => {
  const providers = [
    { events: [{ description: PN_SERVICESTALLE, time_utc: "2026-12-04T15:10:00Z" }, { description: "The shipment is out for delivery", time_utc: "2026-12-04T08:05:00Z" }] },
    { events: [{ description: DHL_REDO, time_utc: "2026-12-04T15:10:00Z" }] },
  ];
  const texter = texterAv(sistaLedetsHandelser({ description: DHL_REDO, time_utc: "2026-12-04T15:10:00Z" }, providers));
  for (const status of ["AvailableForPickup", "Delivered", "OutForDelivery"]) {
    assert.deepEqual(leveransBeslut({ status, texterNyastForst: texter, transportor: "PostNord" }), mejl("available_for_pickup"), status);
  }
  assert.equal(sparningsStatus("Delivered", ombudsLage(texter)), "AvailableForPickup");
});

test("sistaLedetsHandelser – latest_event bara när det inte finns något annat led", () => {
  const senaste = { description: "X", time_utc: "2026-12-04T10:00:00Z" };
  assert.deepEqual(texterAv(sistaLedetsHandelser(senaste, [])), ["X"]);
  assert.deepEqual(texterAv(sistaLedetsHandelser(senaste, [{ events: [] }])), ["X"]);
  assert.deepEqual(texterAv(sistaLedetsHandelser(senaste, [{ events: [] }, { events: [senaste] }])), [], "andra ledet får inte avgöra");
  assert.deepEqual(texterAv(sistaLedetsHandelser(null, null)), []);
  // Nyast först, oavsett 17TRACK:s ordning.
  const ut = sistaLedetsHandelser(null, [{ events: [{ description: "äldre", time_utc: "2026-12-01T10:00:00Z" }, { description: "nyare", time_iso: "2026-12-02T12:00:00+01:00" }] }]);
  assert.deepEqual(texterAv(ut), ["nyare", "äldre"]);
  assert.equal(nyastTid(ut.map((e) => e.time_utc ?? e.time_iso)), Date.parse("2026-12-02T11:00:00Z"));
  assert.equal(nyastTid([undefined, "inte en tid", null]), null);
});

test("☠️ DPD (10258): 'Delivery to parcelshop' ger 'kan hämtas', hämtningen ger levererat, inte ett nytt 'på väg'", () => {
  const idag = Date.parse("2026-12-05T08:00:00Z");
  const steg = (texter: string[]) => leveransBeslut({ status: "OutForDelivery", texterNyastForst: texter, transportor: "DPD", handelseTid: idag, nu: idag + 3_600_000 });
  assert.deepEqual(steg([DPD_CENTER]), mejl("out_for_delivery"));
  assert.deepEqual(steg([DPD_TILL_OMBUD, DPD_CENTER]), mejl("available_for_pickup"));
  assert.deepEqual(steg([DPD_HAMTAT, DPD_TILL_OMBUD, DPD_CENTER]), mejl("delivered"));
  assert.deepEqual(leveransBeslut({ status: "Delivered", texterNyastForst: [DPD_HAMTAT, DPD_TILL_OMBUD] }), mejl("delivered"));
  assert.equal(sparningsStatus("OutForDelivery", ombudsLage([DPD_TILL_OMBUD])), "AvailableForPickup");
  assert.equal(sparningsStatus("OutForDelivery", ombudsLage([DPD_HAMTAT])), "Delivered");
  assert.equal(sparningsStatus("InTransit", ombudsLage([DPD_HAMTAT])), "InTransit", "bara på sista biten");
  // Snävt: inte en leverans dit som inte skett eller bara ska ske, och inte budets upphämtning.
  for (const t of [
    "Delivery to parcelshop not possible",
    "Delivery to parcelshop failed",
    "Delivery to parcelshop planned",
    "Delivery to parcelshop requested by consignee",
    "Delivery to the parcelshop is expected tomorrow",
  ]) {
    assert.equal(ombudsLage([t]), null, t);
  }
  for (const t of ["Pickup by DPD driver", "Pickup from sender", "Parcel pickup from parcelshop by DPD"]) {
    assert.notEqual(ombudsLage([t]), "hamtat", t);
  }
});

test("Svenska ombudsrader: 'har levererats till ett serviceställe' och 'ankommit till utlämningsställe'", () => {
  for (const t of [
    "Försändelsen har levererats till ett serviceställe",
    "Försändelsen har levererats till ditt ombud",
    "Ankommit till utlämningsställe",
    "Paketet har kommit till ett serviceställe",
  ]) {
    assert.equal(ombudsLage([t]), "vantar", t);
  }
  for (const t of ["Försändelsen har inte levererats till ett serviceställe", "Försändelsen kunde inte levereras till ombudet", "Försändelsen kommer att levereras till ett serviceställe"]) {
    assert.equal(ombudsLage([t]), null, t);
  }
});

test("☠️ 'Ute för leverans' bara samma svenska dag som händelsen", () => {
  const nu = Date.parse("2026-12-05T09:00:00Z");
  assert.deepEqual(leveransBeslut({ status: "OutForDelivery", transportor: "PostNord", handelseTid: Date.parse("2026-12-05T06:30:00Z"), nu }), mejl("out_for_delivery"));
  const igar = leveransBeslut({ status: "OutForDelivery", transportor: "PostNord", handelseTid: Date.parse("2026-12-04T08:00:00Z"), nu });
  assert.deepEqual(igar, { typ: "inget" });
  assert.equal(stoppSkal({ status: "OutForDelivery", beslut: igar, transportor: "PostNord", handelseTid: Date.parse("2026-12-04T08:00:00Z"), nu }), "händelsen är inte från i dag");
  assert.equal(mappningsStatus(igar, "OutForDelivery"), "out_for_delivery", "raden följer ändå läget");
  // Svensk midnatt, inte UTC: 23:30 svensk tid den 5:e och 00:10 den 6:e är olika dagar.
  assert.equal(uteForLeveransIdag(Date.parse("2026-12-05T22:30:00Z"), Date.parse("2026-12-05T23:10:00Z")), false);
  assert.equal(uteForLeveransIdag(Date.parse("2026-12-05T23:05:00Z"), Date.parse("2026-12-05T23:10:00Z")), true);
  // Utan tid eller klocka som förut.
  assert.equal(uteForLeveransIdag(null, nu), true);
  assert.equal(uteForLeveransIdag(Date.parse("2026-12-01T10:00:00Z"), undefined), true);
  assert.equal(stoppSkal({ status: "OutForDelivery", beslut: { typ: "inget" }, transportor: "GLS" }), "budet skickar egna sms");
});

test("Svensk dag och timme: samma som avikön, och 'i dag' slutar kl 16", async () => {
  const avi = await import("./avi-ko.ts");
  for (let t = Date.parse("2026-03-28T20:00:00Z"); t < Date.parse("2026-03-30T04:00:00Z"); t += 30 * 60_000) {
    assert.equal(svenskDag(t), avi.svenskDag(t), new Date(t).toISOString());
  }
  for (let t = Date.parse("2026-10-24T20:00:00Z"); t < Date.parse("2026-10-26T04:00:00Z"); t += 30 * 60_000) {
    assert.equal(svenskDag(t), avi.svenskDag(t), new Date(t).toISOString());
  }
  assert.equal(svenskTimme(Date.parse("2026-12-05T14:59:00Z")), 15);
  assert.equal(svenskTimme(Date.parse("2026-12-05T15:00:00Z")), UTE_FOR_LEVERANS_SEN_TIMME);
  assert.equal(svenskTimme(Date.parse("2026-07-01T13:59:00Z")), 15, "sommartid");
  assert.equal(avi.dagOchManad(Date.parse("2026-12-04T19:31:44Z")), "4 december");
  assert.equal(avi.dagOchManad(Date.parse("2026-12-31T23:30:00Z")), "1 januari", "svensk dag");
});

/** Låtsas FyndplatsLeveransnotiser: anspråken i ordning, som lib/delivery-notify tar dem. */
function skickar(tagna: Set<string>, nycklar: Array<{ nyckel: string; sparr: string }>): boolean {
  for (const n of nycklar) {
    const k = `${n.nyckel}__${n.sparr}`;
    if (tagna.has(k)) return false;
    tagna.add(k);
  }
  return true;
}

test("☠️ 10161: tio DPD-paket samma dag ger ett 'på väg', och ett paket som står kvar får inget nytt i morgon", () => {
  const tagna = new Set<string>();
  const dag = svenskDag(Date.parse("2026-11-09T09:34:23Z"));
  const paket = Array.from({ length: 10 }, (_, i) => `PROV-10161-${i}`);
  const skickade = paket.filter((tn) => skickar(tagna, notisNycklar({ status: "out_for_delivery", trackingNumber: tn, orderId: "10161", dag })));
  assert.deepEqual(skickade, [paket[0]], "ett mejl, inte tio");
  // Dagen efter: ett paket som står kvar på "på väg" får inget nytt.
  assert.equal(skickar(tagna, notisNycklar({ status: "out_for_delivery", trackingNumber: paket[3], orderId: "10161", dag: "2026-11-10" })), false);
  // Ett nytt paket i samma order en annan dag får sitt.
  assert.equal(skickar(tagna, notisNycklar({ status: "out_for_delivery", trackingNumber: "PROV-10161-ny", orderId: "10161", dag: "2026-11-10" })), true);
  // Utan order gäller paketet ensamt, som förut.
  assert.deepEqual(notisNycklar({ status: "out_for_delivery", trackingNumber: "PROV-X", orderId: null, dag }), [{ nyckel: "PROV-X", sparr: "out_for_delivery" }]);
});

test("Spärrarna per mejl: kan hämtas har budet i dagens nyckel, levererat och påminnelsen går per order", () => {
  const dag = "2026-12-04";
  assert.deepEqual(notisNycklar({ status: "available_for_pickup", trackingNumber: "PROV-A", orderId: "10309", dag, bud: "PostNord" }), [
    { nyckel: "PROV-A", sparr: AVI_UTAN_KOD },
    { nyckel: orderDagNyckel("10309", dag, "PostNord"), sparr: AVI_UTAN_KOD },
  ]);
  assert.equal(orderDagNyckel("10309", dag, "PostNord"), "order:10309:2026-12-04:PostNord");
  assert.equal(orderDagNyckel("10161", dag), "order:10161:2026-12-04");
  // Två ombud samma dag är två besked.
  const tagna = new Set<string>();
  assert.equal(skickar(tagna, notisNycklar({ status: "available_for_pickup", trackingNumber: "PROV-1", orderId: "1", dag, bud: "PostNord" })), true);
  assert.equal(skickar(tagna, notisNycklar({ status: "available_for_pickup", trackingNumber: "PROV-2", orderId: "1", dag, bud: "UPS" })), true);
  assert.equal(skickar(tagna, notisNycklar({ status: "available_for_pickup", trackingNumber: "PROV-3", orderId: "1", dag, bud: "PostNord" })), false);
  assert.deepEqual(notisNycklar({ status: "delivered", trackingNumber: "PROV-1", orderId: "1", dag }), [{ nyckel: "order:1", sparr: "delivered" }]);
  assert.deepEqual(notisNycklar({ status: "pickup_reminder", trackingNumber: "PROV-1", orderId: "1", dag }), [{ nyckel: "order:1", sparr: PAMINNELSE }]);
  assert.deepEqual(notisNycklar({ status: "pickup_reminder", trackingNumber: "PROV-1", orderId: null, dag }), [{ nyckel: "PROV-1", sparr: PAMINNELSE }]);
  assert.equal(dedupStatus("pickup_reminder"), PAMINNELSE);
  assert.deepEqual(notisNycklar({ status: "delivery_failed", trackingNumber: "PROV-1", orderId: "1", dag }), [{ nyckel: "PROV-1", sparr: "delivery_failed" }]);
});

test("☠️ 10299: levererat efter 'kan hämtas' kräver en hämtning", () => {
  const sedan = Date.parse("2026-12-04T09:36:39Z");
  const nu = Date.parse("2026-12-04T10:20:44Z");
  const lev = mejl("delivered") as { typ: "mejl"; status: "delivered" };
  const fall = (over: Partial<Parameters<typeof levereratUtanHamtning>[0]>) =>
    levereratUtanHamtning({ beslut: lev, mappningsStatus: "available_for_pickup", ombud: null, hosOmbudetSedanMs: sedan, handelseTidMs: Date.parse("2026-12-04T09:30:00Z"), nuMs: nu, ...over });
  assert.equal(fall({}), true, "samma händelse som ombudet: väntar");
  assert.equal(fall({ handelseTidMs: null }), true, "ingen tid: väntar");
  assert.equal(fall({ handelseTidMs: Date.parse("2026-12-05T11:00:00Z") }), false, "nyare händelse: levererat");
  assert.equal(fall({ ombud: "hamtat" }), false, "hämtat-rad: levererat");
  assert.equal(fall({ mappningsStatus: "out_for_delivery" }), false, "raden står inte på kan hämtas");
  assert.equal(fall({ hosOmbudetSedanMs: null }), false, "okänt när: källan gäller som förut");
  assert.equal(fall({ nuMs: sedan + (HAMTNING_VANTAN_MAX_DAGAR + 1) * 86_400_000 }), false, "väntar inte för evigt");
  assert.equal(fall({ beslut: mejl("available_for_pickup") as never }), false);
});

test("☠️ Påminnelsen dag 4 och larmet dag 6, räknat från första 'kan hämtas' (falsk klocka)", () => {
  const sedan = Date.parse("2026-12-04T19:31:44Z");
  const dygn = 86_400_000;
  assert.deepEqual(paminnelseLage(sedan, sedan + 4 * dygn - 60_000), { paminnelse: false, larm: false });
  assert.deepEqual(paminnelseLage(sedan, sedan + 4 * dygn), { paminnelse: true, larm: false });
  assert.deepEqual(paminnelseLage(sedan, sedan + 6 * dygn - 60_000), { paminnelse: true, larm: false });
  assert.deepEqual(paminnelseLage(sedan, sedan + 6 * dygn), { paminnelse: true, larm: true });
  assert.deepEqual(paminnelseLage(null, sedan + 10 * dygn), { paminnelse: false, larm: false }, "inget känt datum, ingen påminnelse");
  assert.equal(larmText(OMBUDSLARM), "Paketet har väntat hos ombudet i 6 dygn");
});

test("medGlsStatus – GLS egen status avgör när 17TRACK:s AvailableForPickup stoppades", () => {
  assert.deepEqual(medGlsStatus({ typ: "inget" }, "AvailableForPickup", "AvailableForPickup"), mejl("available_for_pickup"));
  assert.deepEqual(medGlsStatus({ typ: "inget" }, "Delivered", "AvailableForPickup"), mejl("delivered"));
  assert.deepEqual(medGlsStatus({ typ: "inget" }, "InTransit", "AvailableForPickup"), { typ: "inget" });
  assert.deepEqual(medGlsStatus({ typ: "inget" }, "AvailableForPickup", "InTransit"), { typ: "inget" }, "bara när AvailableForPickup stoppades");
  assert.deepEqual(medGlsStatus({ typ: "inget" }, null, "AvailableForPickup"), { typ: "inget" });
});

test("ombudsRad – raden som avgjorde följer med till loggen", () => {
  assert.deepEqual(ombudsRad(["Notification sent by e-mail", DPD_TILL_OMBUD]), { lage: "vantar", rad: DPD_TILL_OMBUD });
  assert.deepEqual(ombudsRad([PN_TERMINAL, DHL_REDO]), { lage: null, rad: PN_TERMINAL });
  assert.deepEqual(ombudsRad([]), { lage: null, rad: null });
});

test("Mallen: 'körs ut i dag' före kl 16, 'ute för leverans' efter, utan kvittensmeningen, och påminnelsens text", () => {
  const mall = readFileSync(new URL("../emails/delivery-notification.tsx", import.meta.url), "utf8");
  assert.match(mall, /"Ditt paket körs ut i dag"/);
  assert.match(mall, /"Ditt paket är ute för leverans"/);
  assert.match(mall, /Transportören kör ut paketet i dag, hem till dig eller till ett ombud nära dig\./);
  assert.match(mall, /Hamnar det hos ett ombud skickar transportören besked om var du hämtar det\./);
  assert.doesNotMatch(mall, /kvittens/);
  assert.doesNotMatch(mall, /på väg till dig idag/);
  assert.match(mall, /Ditt paket har väntat hos ombudet sedan \$\{hosOmbudetSedan\}\./);
  assert.match(mall, /Hämta det snart, annars skickas det tillbaka till avsändaren\./);
  assert.match(mall, /"pickup_reminder"/);
});

test("☠️ Gammalt levererat ur pollens 17TRACK- och Hellmann-läsning ger inget mejl (första pollen efter deployen)", () => {
  const nu = Date.parse("2026-12-06T02:20:00Z");
  const lev = mejl("delivered") as { typ: "mejl"; status: "delivered" };
  assert.equal(gammalLeverans(lev, nu - (GAMMAL_LEVERANS_DAGAR * 86_400_000 + 60_000), nu), true);
  assert.equal(gammalLeverans(lev, nu - 2 * 86_400_000, nu), false);
  assert.equal(gammalLeverans(lev, null, nu), false, "utan tid som förut");
  assert.equal(gammalLeverans(mejl("available_for_pickup") as never, nu - 10 * 86_400_000, nu), false, "kan hämtas gäller fortfarande");
  const poll = readFileSync(new URL("../app/api/cron/ae-delivery-poll/route.ts", import.meta.url), "utf8");
  // Hellmann har ingen push alls, och pollen frågar varannan timme (2026-12-13).
  assert.match(poll, /if \(\(kalla === "17TRACK" \|\| kalla === "Hellmann"\) && gammalLeverans\(beslut, handelseTid, nu\)\) \{/);
  assert.match(poll, /await sparning\.sattStatus\(rad\.tracking_number, "delivered"\);/);
});
