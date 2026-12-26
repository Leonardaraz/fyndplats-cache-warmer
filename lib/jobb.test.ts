// Jobbspärren (lib/jobb.ts): alla projekt som byggs ur den här koden får samma
// scheman ur vercel.json. Ett jobb som inte hör till landet svarar och gör ingenting.
//
// Provet laddar varje jobb på riktigt som ett danskt bygge och räknar anropen ut.
// Run: node --test --experimental-strip-types lib/jobb.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import "./prov-tsx.mjs";

process.env.NEXT_PUBLIC_LAND = "DK";
Object.assign(process.env, {
  CRON_SECRET: "prov", WIX_API_KEY: "prov", WIX_SITE_ID: "prov", RESEND_API_KEY: "re_prov",
  STRIPE_SECRET_KEY: "sk_test_prov", REVIEW_INGEST_SECRET: "prov", TRACK17_API_KEY: "prov",
});
const ut: string[] = [];
globalThis.fetch = (async (u: string | URL | Request) => {
  ut.push(String(u instanceof Request ? u.url : u));
  return Response.json({});
}) as typeof fetch;

const { jobbstopp, korsJobbet, JOBB_PER_LAND } = await import("./jobb.ts");
const jobb = readdirSync("app/api/cron");
const scheman: { path: string }[] = JSON.parse(readFileSync("vercel.json", "utf8")).crons;

test("Sverige kör alla jobb, också ett nytt", () => {
  assert.equal(JOBB_PER_LAND.SE, "alla");
  for (const namn of [...jobb, "ett-nytt-jobb"]) assert.equal(korsJobbet(namn, "SE"), true);
});

test("ett annat land kör bara det som står i listan, och listan nämner bara jobb som finns", () => {
  for (const [land, lista] of Object.entries(JOBB_PER_LAND)) {
    if (lista === "alla") continue;
    assert.notEqual(land, "SE");
    for (const namn of lista) assert.ok(jobb.includes(namn), `${land}: ${namn}`);
  }
  assert.equal(korsJobbet("fraktmejl", "DK"), false);
  assert.equal(korsJobbet("ett-nytt-jobb", "DK"), false);
});

// Ett annat lands jobb finns bara i det landets bygge (.dk.ts, lib/dk/bygge.ts). I det
// svenska svarar adressen 404.
const andraLandsJobb = readdirSync("app/(dk)/api/cron");

test("varje schema i vercel.json går till ett jobb som finns", () => {
  for (const { path } of scheman) {
    const m = path.match(/^\/api\/cron\/([a-z0-9-]+)(\?.*)?$/);
    assert.ok(m && (jobb.includes(m[1]) || andraLandsJobb.includes(m[1])), path);
  }
});

test("☠️ ett annat lands jobb har ett eget namn och kan inte hamna i det svenska bygget", () => {
  for (const namn of andraLandsJobb) {
    assert.match(namn, /^dk-/);
    assert.equal(jobb.includes(namn), false, namn);
    assert.deepEqual(readdirSync(`app/(dk)/api/cron/${namn}`), ["route.dk.ts"]);
  }
});

test("svaret säger att jobbet hoppades över, med 200 så att Vercel inte larmar", async () => {
  const s = jobbstopp("fraktmejl");
  assert.equal(s!.status, 200);
  assert.deepEqual(await s!.json(), { ok: true, hoppad: "jobbet körs inte i den här butiken" });
});

for (const namn of jobb) {
  test(`☠️ ${namn} gör ingenting i ett annat land`, async () => {
    const fil = `app/api/cron/${namn}/route.ts`;
    assert.ok(existsSync(fil), fil);
    const rutt = (await import(`../${fil}`)) as Record<string, unknown>;
    const metoder = ["GET", "POST", "PUT", "PATCH", "DELETE"].filter((m) => typeof rutt[m] === "function");
    assert.ok(metoder.length > 0);
    for (const metod of metoder) {
      ut.length = 0;
      const { NextRequest } = await import("next/server.js");
      const begaran = new NextRequest(`https://www.fyndplats.dk/api/cron/${namn}`, { method: metod, headers: { authorization: "Bearer prov" } });
      const svar = await (rutt[metod] as (r: Request) => Promise<Response>)(begaran);
      assert.equal(svar.status, 200, metod);
      assert.deepEqual(await svar.json(), { ok: true, hoppad: "jobbet körs inte i den här butiken" }, metod);
      await new Promise((r) => setTimeout(r, 5));
      assert.deepEqual(ut, [], `${metod} ringde ut`);
    }
  });
}
