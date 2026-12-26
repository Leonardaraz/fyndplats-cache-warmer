// Byggregeln i vercel.json (`ignoreCommand`), körd på riktigt i ett eget repo.
//
// Flera Vercel-projekt lyssnar på samma repo, och varje push startar ett bygge i
// alla. Motorns kod ska bara byggas i motorns projekt: ett nytt butiksprojekt ska
// hoppa över den utan att någon behöver minnas att lägga till dess id här.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REGEL: string = JSON.parse(readFileSync(join(__dirname, "..", "vercel.json"), "utf8")).ignoreCommand;
const MOTORN = "prj_cFHNB471xiC8yH1XTJBNMBRpkZfe";
const BUTIKEN = "prj_CEca1mZt6bjVcL4FqUWxCshYUvNL";

let repo = "";
const git = (...args: string[]) => {
  const r = spawnSync("git", ["-c", "user.name=prov", "-c", "user.email=prov@example.com", ...args], { cwd: repo, encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
};
const spara = (fil: string, text: string) => {
  mkdirSync(join(repo, fil, ".."), { recursive: true });
  writeFileSync(join(repo, fil), text);
  git("add", "-A");
  git("commit", "-qm", fil);
  return git("rev-parse", "HEAD");
};

/** Vercel: 0 = hoppa över bygget, allt annat = bygg. */
const bygger = (projekt: string | undefined, forra: string): boolean => {
  const env: Record<string, string> = { PATH: process.env.PATH ?? "", VERCEL_GIT_PREVIOUS_SHA: forra };
  if (projekt !== undefined) env.VERCEL_PROJECT_ID = projekt;
  return spawnSync("sh", ["-c", REGEL], { cwd: repo, env: env as unknown as NodeJS.ProcessEnv }).status !== 0;
};

let start = "";
beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), "byggregel-"));
  git("init", "-q");
  start = spara("lib/a.ts", "1");
});
afterAll(() => rmSync(repo, { recursive: true, force: true }));

describe("byggregeln", () => {
  it("ryms i Vercels gräns på 256 tecken", () => {
    expect(REGEL.length).toBeLessThanOrEqual(256);
  });

  it("motorns projekt bygger en kodändring och hoppar över dokumentation", () => {
    const kod = spara("lib/a.ts", "2");
    expect(bygger(MOTORN, start)).toBe(true);
    spara("docs/b.md", "x");
    spara("tools/c.ts", "x");
    expect(bygger(MOTORN, kod)).toBe(false);
  });

  it("☠️ alla andra projekt hoppar över motorns kod, också ett som inte finns än", () => {
    spara("lib/a.ts", "3");
    expect(bygger(MOTORN, start)).toBe(true);
    expect(bygger(BUTIKEN, start)).toBe(false);
    expect(bygger("prj_ettNyttProjekt", start)).toBe(false);
  });

  it("☠️ saknas projektets id byggs motorn: ett tyst stopp är värre än ett bygge för mycket", () => {
    spara("lib/a.ts", "4");
    expect(bygger(undefined, start)).toBe(true);
    expect(bygger("", start)).toBe(true);
  });

  it("en förra version som inte finns i klonen ger ett bygge", () => {
    expect(bygger(MOTORN, "0123456789012345678901234567890123456789")).toBe(true);
    expect(bygger(MOTORN, "")).toBe(true);
  });
});
