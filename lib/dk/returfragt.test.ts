import { test } from "node:test";
import assert from "node:assert/strict";
import { erStor, returfragtFor } from "./returfragt.ts";

test("☠️ saknas ett mått räknas varan som stor, så att kostnaden alltid står före köpet", () => {
  for (const p of [undefined, {}, { kg: 5 }, { cm: 40 }, { kg: 0, cm: 40 }, { kg: 21, cm: 40 }, { kg: 5, cm: 121 }]) assert.equal(erStor(p), true, JSON.stringify(p));
  assert.equal(erStor({ kg: 20, cm: 120 }), false);
  assert.equal(returfragtFor({ kg: 5, cm: 60 }), null);
  assert.match(returfragtFor({ kg: 40, cm: 180 })!, /cirka .* kr\.$/);
});
