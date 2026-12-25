import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { anmeld, INDEXNOW_NOEGLE } from "./indexnow.ts";

test("nøglen ligger på domænet, som tjenesten kræver", () => {
  assert.equal(readFileSync(`public/${INDEXNOW_NOEGLE}.txt`, "utf8").trim(), INDEXNOW_NOEGLE);
});

test("siderne bliver anmeldt med det danske domæne, højst 10.000 ad gangen", async () => {
  const kald: { host: string; keyLocation: string; urlList: string[] }[] = [];
  const hent = (async (_: string, o: RequestInit) => (kald.push(JSON.parse(String(o.body))), new Response(null, { status: 202 }))) as typeof fetch;
  assert.equal(await anmeld(Array.from({ length: 10_001 }, (_, i) => `/produkt/v-${i}`), hent), 10_001);
  assert.deepEqual(kald.map((k) => k.urlList.length), [10_000, 1]);
  assert.equal(kald[0].host, "www.fyndplats.dk");
  assert.equal(kald[0].urlList[0], "https://www.fyndplats.dk/produkt/v-0");
  assert.equal(kald[0].keyLocation, `https://www.fyndplats.dk/${INDEXNOW_NOEGLE}.txt`);
  assert.equal(await anmeld([], hent), 0);
  assert.equal(kald.length, 2);
});

test("et nej eller et nedbrud vælter ikke jobbet", async () => {
  assert.equal(await anmeld(["/"], (async () => new Response(null, { status: 429 })) as typeof fetch), 0);
  assert.equal(await anmeld(["/"], (async () => { throw new Error("nede"); }) as typeof fetch), 0);
});
