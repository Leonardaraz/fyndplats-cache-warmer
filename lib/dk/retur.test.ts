import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RETURLAGER } from "./retur.ts";
import { returfragtFor } from "./returfragt.ts";

// Varerna kommer från fler lager än ett. Landet står därför på ett ställe, och aldrig som ett löfte.
test("returlageret ligger i EU, og kun én tekst nævner landet", () => {
  assert.match(RETURLAGER, /returlager i EU, for de fleste varer i Tyskland\./);
  for (const f of ["app/(dk)/returnering/page.dk.tsx", "components/dk/vilkaarstekst.tsx", "components/dk/kasse.tsx", "emails/dk/mejl.tsx", "lib/dk/returfragt.ts"]) {
    const kod = readFileSync(new URL("../../" + f, import.meta.url), "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    assert.doesNotMatch(kod, /Tyskland/, f);
  }
  assert.match(returfragtFor({ kg: 40, cm: 180 })!, /returlager i EU/);
});

test("adressen kommer på e-mail, som kvitteringen siger", () => {
  assert.match(RETURLAGER, /på e-mail inden for 1 hverdag/);
  assert.match(readFileSync(new URL("../../emails/dk/mejl.tsx", import.meta.url), "utf8"), /returadressen på e-mail inden for 1 hverdag/);
});
