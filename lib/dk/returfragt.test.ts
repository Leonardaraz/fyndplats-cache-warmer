import { test } from "node:test";
import assert from "node:assert/strict";
import { returfragtFor, returfragtIKassen, returslags } from "./returfragt.ts";

test("en vare er stor, når ét af målene er over grænsen, og almindelig, når begge er kendt og under", () => {
  for (const p of [{ kg: 21 }, { cm: 121 }, { kg: 21, cm: 40 }, { kg: 5, cm: 121 }]) assert.equal(returslags(p), "stor", JSON.stringify(p));
  assert.equal(returslags({ kg: 20, cm: 120 }), "pakke");
  assert.equal(returfragtFor({ kg: 5, cm: 60 }), null);
  assert.match(returfragtFor({ kg: 40, cm: 180 })!, /^Returnering: Varen er for stor .* cirka .* kr\.$/);
});

test("☠️ mangler et mål, siger siden, hvad der gælder, og hvad det koster, men ikke at varen er for stor", () => {
  for (const p of [undefined, {}, { kg: 5 }, { cm: 40 }, { kg: 0, cm: 40 }]) {
    assert.equal(returslags(p), "ukendt", JSON.stringify(p));
    assert.match(returfragtFor(p)!, /^Returnering: Er varen med emballage længere end 120 cm eller tungere end 20 kg, .* cirka .* kr\.$/);
    assert.doesNotMatch(returfragtFor(p)!, /Varen er for stor/);
  }
});

test("kassen nævner de store varer ved navn og siger prisen én gang", () => {
  const a = { namn: "Drivhus", retur: "stor" as const }, b = { namn: "Skab", retur: "stor" as const }, c = { namn: "Tang", retur: "ukendt" as const }, d = { namn: "Pude" };
  assert.equal(returfragtIKassen([d]), null);
  assert.equal(returfragtIKassen([]), null);
  assert.match(returfragtIKassen([a])!, /^Fortryder du, betaler du selv returfragten\. Varen er for stor til almindelig pakke/);
  assert.match(returfragtIKassen([a, b])!, /Varerne er for store/);
  assert.match(returfragtIKassen([a, d])!, /Drivhus er for stor/);
  assert.match(returfragtIKassen([a, b, d])!, /Drivhus og Skab er for store/);
  assert.match(returfragtIKassen([c, d])!, /Er en vare med emballage længere end 120 cm eller tungere end 20 kg/);
  for (const r of [[a], [a, c], [c], [a, b, c, d]]) assert.equal(returfragtIKassen(r)!.match(/kr\./g)!.length, 1);
});
