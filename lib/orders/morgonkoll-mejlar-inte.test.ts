// ☠️ MORGONKOLLEN MEJLAR INTE AV SIG SJÄLV (Leonard 2026-12-02: "vi behöver det
// inte"). Vakten kör varje morgon och skriver sin audit-rad som förut, men
// mejlet går bara att få på begäran: `?mejla=1`, via workflowen
// "Order guard (manuell trigger)" med `mejla` ikryssat. Rutten importerar Wix,
// lagret och Resend, så proven läser källtexten.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const rot = join(__dirname, "..", "..");
const las = (vag: string) => readFileSync(join(rot, vag), "utf-8");
/** Källtexten utan radkommentarer, så att ett namn i en kommentar inte räknas. */
const kod = las("app/api/cron/order-guard/route.ts")
  .split("\n")
  .filter((rad) => !/^\s*(\/\/|\*|\/\*)/.test(rad))
  .join("\n");
const crons = JSON.parse(las("vercel.json")).crons as { path: string; schedule: string }[];

describe("morgonkollen mejlar bara på begäran", () => {
  it("mejlet skickas bara när anropet bär ?mejla=1", () => {
    expect(kod).toMatch(/const mejla = req\.nextUrl\.searchParams\.get\("mejla"\) === "1";/);
    expect(kod).toMatch(/if \(!mejla\) \{\s*emailResult = \{ skipped: "avstängt" \};\s*\} else \{/);
    expect(kod.match(/await sendEmail\(/g)?.length).toBe(1);
    expect(kod.indexOf("await sendEmail(")).toBeGreaterThan(kod.indexOf("if (!mejla) {"));
  });

  it("vakten kör fortfarande varje morgon och skriver sin audit-rad", () => {
    expect(crons.find((c) => c.path === "/api/cron/order-guard")?.schedule).toBe("45 4 * * *");
    expect(kod).toMatch(/await audit\("order-guard", "cron", JSON\.stringify\(counts\)\);/);
  });

  it("cronen ber aldrig om mejlet", () => {
    expect(crons.filter((c) => c.path.startsWith("/api/cron/order-guard")).map((c) => c.path)).toEqual([
      "/api/cron/order-guard",
    ]);
  });

  it("workflowen mejlar bara när mejla är ikryssat, och har inget schema", () => {
    const wf = las(".github/workflows/order-guard.yml");
    expect(wf).toMatch(/mejla:\n\s+description: .+\n\s+type: boolean\n\s+default: false/);
    expect(wf).toContain('if [ "${{ inputs.mejla }}" = "true" ]; then url="$url?mejla=1"; fi');
    expect(wf).not.toMatch(/^\s*schedule:/m);
  });
});
