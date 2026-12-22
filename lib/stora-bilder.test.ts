// Run: node --test --experimental-strip-types lib/stora-bilder.test.ts
//
// Google visar bara en liten bild intill träffen om sidan inte tillåter en stor
// (max-image-preview:large). Taggen ligger i rotlayouten och ärvs av varje sida.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolveRobots } from "next/dist/lib/metadata/resolvers/resolve-basics.js";
import { STORA_BILDER } from "./stora-bilder.ts";

const APP = new URL("../app/", import.meta.url);

test("taggen tillåter stora bilder och säger ingenting om index eller follow", () => {
  // Rotens tagg ärvs av 404-sidan, som får noindex av Next. Ett "index" här
  // skulle säga emot det (så var det förut).
  assert.deepEqual(resolveRobots(STORA_BILDER), { basic: "max-image-preview:large", googleBot: null });
});

test("rotlayouten sätter taggen", () => {
  assert.match(readFileSync(new URL("layout.tsx", APP), "utf8"), /^ {2}robots: STORA_BILDER,$/m);
});

test("bara sidor som ska hållas ur Google sätter en egen robots", () => {
  // En egen robots ersätter rotens hela, så en indexerbar sida med en egen
  // robots tappar de stora bilderna utan att något syns.
  const sidor = readdirSync(APP, { recursive: true, encoding: "utf8" }).filter((f) => /(^|\/)(page|layout)\.tsx$/.test(f));
  assert.ok(sidor.length > 40, `bara ${sidor.length} sidor hittades`);
  let egna = 0;
  for (const f of sidor) {
    for (const m of readFileSync(new URL(encodeURI(f), APP), "utf8").matchAll(/robots(?::| =)[^{\n]*(\{[^}]*\})/g)) {
      egna++;
      assert.match(m[1], /index: false/, `app/${f}: ${m[0]}`);
    }
  }
  assert.ok(egna >= 15, `bara ${egna} egna robots hittades`);
});
