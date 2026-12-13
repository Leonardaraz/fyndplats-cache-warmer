// lib/sparning-vantan.test.ts
//
// Kör med: `pnpm test` (node --test --experimental-strip-types).

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { VANTAN_DYGN, dagarUtanHandelser } from "./sparning-vantan.ts";

const NU = Date.UTC(2026, 0, 10, 12, 0);
const timmar = (h: number) => new Date(NU - h * 3_600_000).toISOString();

test("två hela dygn utan händelser: sidan slutar säga Registrerat", () => {
  assert.equal(VANTAN_DYGN, 2);
  assert.equal(dagarUtanHandelser(timmar(47), NU), null);
  assert.equal(dagarUtanHandelser(timmar(48), NU), 2);
  assert.equal(dagarUtanHandelser(timmar(4 * 24 + 5), NU), 4);
});

test("utan en läsbar tid står sidan kvar på Registrerat", () => {
  for (const tid of [null, undefined, "", "inte en tid"]) assert.equal(dagarUtanHandelser(tid, NU), null);
  // En tid i framtiden (fel klocka) är inte två dygn gammal.
  assert.equal(dagarUtanHandelser(new Date(NU + 86_400_000).toISOString(), NU), null);
});

test("/api/track säger det i väntesvaret och sidan visar det", () => {
  const route = readFileSync(join(process.cwd(), "app/api/track/route.ts"), "utf8");
  assert.match(route, /utanHandelser: true, dygnSedanSkick: dygn/);
  const sida = readFileSync(join(process.cwd(), "components/tracking.tsx"), "utf8");
  assert.match(sida, /vantar\.utanHandelser/);
  assert.match(sida, /Vi kan inte visa händelser/);
});
