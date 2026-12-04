// Run: node --test --experimental-strip-types lib/delivery-status.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  AVI_UTAN_KOD,
  GLS_VANTAN_MAX_MS,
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
  texterNyastForst,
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

test("☠️ leveransBeslut – AvailableForPickup ger 'kan hämtas' (förr ägde SMS-vägen den, och den används inte)", () => {
  assert.deepEqual(leveransBeslut({ status: "AvailableForPickup" }), mejl("available_for_pickup"));
  // Texten säger redan att kunden hämtat det: levererat kommer strax.
  assert.deepEqual(leveransBeslut({ status: "AvailableForPickup", texterNyastForst: [GLS_HAMTAT] }), { typ: "inget" });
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
  assert.match(poll, /if \(glsSvar === GLS_INGET_SVAR && väntaPåGls\(beslut, ae\?\.events\.map\(\(e\) => e\.time\) \?\? \[\], Date\.now\(\)\)\) \{/);
  assert.match(poll, /\$\{summering\.väntarPåGls\} väntar på GLS/);
  // Webhooken väntar inte: den har ingen egen omkörning, och ett GLS som inte svarar får inte stoppa mejlet.
  const webhook = readFileSync(new URL("../app/api/track17-webhook/route.ts", import.meta.url), "utf8");
  assert.match(webhook, /medGlsStatus\(beslut, glsSvar === GLS_INGET_SVAR \? null : glsSvar\)/);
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

test("☠️ texterNyastForst – alla transportörers händelser på tid, den senaste först", () => {
  const texter = texterNyastForst({ description: "Customer notified by SMS" }, [
    { description: "Departed from origin facility", time_iso: "2026-11-28T08:00:00+08:00" },
    { description: "The parcel has been delivered at the ParcelShop.", time_utc: "2026-12-02T09:00:00Z" },
    { description: "", time_utc: "2026-12-02T10:00:00Z" },
    { description: "Arrived in Sweden", time_utc: "2026-12-01T09:00:00Z" },
  ]);
  assert.deepEqual(texter, ["Customer notified by SMS", "The parcel has been delivered at the ParcelShop.", "Arrived in Sweden", "Departed from origin facility"]);
  // Meddelandet överst hoppas över, och den nyaste riktiga raden avgör (som i mejlet).
  assert.equal(ombudsLage(texter), "vantar");
  // /api/track och webhooken läser samma ordning.
  const track = readFileSync(new URL("../app/api/track/route.ts", import.meta.url), "utf8");
  assert.match(track, /ombudsLage\(texterNyastForst\(ti\.latest_event, allEventsOf\(ti\)\)\)/);
  const webhook = readFileSync(new URL("../app/api/track17-webhook/route.ts", import.meta.url), "utf8");
  assert.match(webhook, /const texter = texterNyastForst\(ti\?\.latest_event, /);
});

test("☠️ larmet vid misslyckad leverans går från kanalen som vann anspråket", () => {
  for (const fil of ["../app/api/track17-webhook/route.ts", "../app/api/cron/ae-delivery-poll/route.ts"]) {
    const kod = readFileSync(new URL(fil, import.meta.url), "utf8");
    assert.match(kod, /=== "delivery_failed" && \(utfall\.sent \|\| utfall\.reason !== "duplicate_suppressed"\)\) \{/, fil);
  }
});
