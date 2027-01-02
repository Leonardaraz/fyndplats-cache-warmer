// Det, ordrens side siger øverst (app/(dk)/ordre): hvor ordren er, og hvad der er sket med pengene.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ordrebesked } from "./ordrebesked.ts";

const o = (over: object) => ({ status: "trukket" as const, sumOre: 34900, trukketOre: 34900, ...over });

test("☠️ penge, der er betalt tilbage, står på ordrens side med beløb og dato", () => {
  const b = ordrebesked(o({ tilbagebetalt: [{ tid: "2027-04-05T09:00:00Z", ore: 10000 }] }), 1);
  assert.equal(b?.titel, "Din ordre er sendt");
  assert.deepEqual(b?.tilbage, ["Vi har betalt 100 kr. tilbage den 5. april 2027."]);
  assert.equal(b?.kanFortryde, true);
});

test("er det hele betalt tilbage, siger overskriften det, og der er ikke mere at fortryde", () => {
  const b = ordrebesked(o({ tilbagebetalt: [{ tid: "2027-04-05T09:00:00Z", ore: 10000 }, { tid: "2027-04-09T09:00:00Z", ore: 24900 }] }), 1);
  assert.equal(b?.titel, "Vi har betalt pengene tilbage");
  assert.equal(b?.tekst, "Der går normalt 5–10 hverdage, før du kan se dem på din konto.");
  assert.equal(b?.tilbage.length, 2);
  assert.equal(b?.kanFortryde, false);
});

test("hvert trin i ordren har sin besked", () => {
  assert.equal(ordrebesked(o({ status: "reserveret", trukketOre: undefined }), 0)?.titel, "Vi gør din ordre klar");
  assert.equal(ordrebesked(o({ status: "reserveret", trukketOre: undefined }), 1)?.titel, "En del af din ordre er sendt");
  assert.deepEqual(ordrebesked(o({}), 1)?.tilbage, []);
  for (const status of ["annulleret", "udloebet"] as const) {
    const b = ordrebesked(o({ status, trukketOre: undefined }), 0);
    assert.match(b!.tekst, /ikke trukket penge/);
    assert.equal(b!.kanFortryde, false, "en ordre, der er stoppet, har intet at fortryde");
    assert.equal(b!.stoppet, true);
  }
});

test("et påbegyndt eller afbrudt køb er ikke en ordre", () => {
  assert.equal(ordrebesked(o({ status: "paabegyndt" }), 0), null);
  assert.equal(ordrebesked(o({ status: "afbrudt" }), 0), null);
});
