// Run: node --test --experimental-strip-types lib/morgonmejl.test.ts
//
// ☠️ MORGONMEJLET SKICKAS INTE LÄNGRE VARJE DAG (Leonard 2026-12-02: "vi behöver
// det inte"). Cronen är borttagen ur vercel.json. Rutten och knappen
// "Skicka morgonmail nu" i /admin/dashboard står kvar för att skicka mejlet på
// begäran. Motorns morgonkoll (/api/cron/order-guard) slutade mejla samma dag.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const las = (vag: string) => readFileSync(new URL(`../${vag}`, import.meta.url), "utf8");

test("☠️ vercel.json schemalägger inte morgonmejlet", () => {
  const crons = JSON.parse(las("vercel.json")).crons as { path: string }[];
  assert.equal(crons.some((c) => c.path.startsWith("/api/cron/morning-email")), false);
  // Veckomejlet om SEO är ett annat beslut och står kvar.
  assert.ok(crons.some((c) => c.path === "/api/cron/seo-weekly-email"));
});

test("mejlet går fortfarande att skicka på begäran", () => {
  assert.match(las("app/admin/dashboard/QuickActions.tsx"), /\{ label: "Skicka morgonmail nu", job: "morning-email"/);
  assert.match(las("app/api/admin/run-job/route.ts"), /job === "morning-email"/);
  assert.match(las("app/api/cron/morning-email/route.ts"), /searchParams\.get\("force"\) === "1"/);
});

test("ingen text lovar längre en daglig kopia", () => {
  assert.doesNotMatch(las("app/admin/dashboard/page.tsx"), /Daglig kopia kl 08:00/);
  assert.doesNotMatch(las("lib/dashboard-email.ts"), /Skickas ALLTID/);
  assert.doesNotMatch(las("app/api/cron/morning-email/route.ts"), /Skickas ALLTID/);
});
