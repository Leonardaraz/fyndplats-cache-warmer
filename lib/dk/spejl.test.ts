import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { spejl, type Rad } from "./spejl.ts";

const MIN = 60_000;
/** En låtsad samling: rækkerne med den tid, de sidst blev ændret. */
function samling(start: [Rad, number][]) {
  const s = { rader: new Map(start.map(([r, t]) => [r._id as string, { r, t }] as const)), nu: 1_000 * MIN, laest: [] as string[], fejl: false };
  const svar = (rader: Rad[]) => (s.fejl ? Promise.reject(new Error("Wix svarar inte")) : Promise.resolve(rader));
  return {
    s,
    saet: (r: Rad) => s.rader.set(r._id as string, { r, t: s.nu }),
    hent: spejl(
      {
        alle: () => (s.laest.push("alt"), svar([...s.rader.values()].map((x) => x.r))),
        siden: (ms) => (s.laest.push(`siden ${(s.nu - ms) / MIN}`), svar([...s.rader.values()].filter((x) => x.t >= ms).map((x) => x.r))),
      },
      { friskMs: 5 * MIN, nu: () => s.nu },
    ),
  };
}

test("läser allt en gång och sedan bara det som ändrats", async () => {
  const x = samling([[{ _id: "a", pris: 1 }, 0], [{ _id: "b", pris: 2 }, 0]]);
  const f = await x.hent();
  assert.deepEqual([...f.rader.keys()], ["a", "b"]);
  x.s.nu += 4 * MIN;
  assert.equal((await x.hent()).version, f.version);
  assert.deepEqual(x.s.laest, ["alt"]);
  x.saet({ _id: "a", pris: 9 });
  x.saet({ _id: "c", pris: 3 });
  x.s.nu += 2 * MIN;
  const n = await x.hent();
  assert.deepEqual([...n.rader.values()].map((r) => r.pris), [9, 2, 3]);
  assert.notEqual(n.version, f.version);
  // Två minuter extra bakåt: klockorna går olika, och Wix är inte alltid ikapp.
  assert.deepEqual(x.s.laest, ["alt", "siden 8"]);
});

test("samma rad en gång till är ingen ändring", async () => {
  const x = samling([[{ _id: "a", pris: 1 }, 0]]);
  await x.hent();
  x.s.nu += 6 * MIN;
  x.saet({ _id: "a", pris: 2 });
  const v = (await x.hent()).version;
  x.s.nu += 5 * MIN;
  x.saet({ _id: "a", pris: 2 });
  assert.equal((await x.hent()).version, v);
});

test("den, der allerede har billedet, får ikke nye rækker ind i det", async () => {
  const x = samling([[{ _id: "a", pris: 1 }, 0]]);
  const f = await x.hent();
  x.saet({ _id: "b", pris: 2 });
  x.s.nu += 6 * MIN;
  await x.hent();
  assert.equal(f.rader.size, 1);
});

test("frisk läser om direkt", async () => {
  const x = samling([[{ _id: "a", solgt: false }, 0]]);
  await x.hent();
  x.saet({ _id: "a", solgt: true });
  assert.equal((await x.hent()).rader.get("a")!.solgt, false);
  assert.equal((await x.hent(true)).rader.get("a")!.solgt, true);
});

test("tio frågor samtidigt blir en läsning", async () => {
  const x = samling([[{ _id: "a" }, 0]]);
  await Promise.all(Array.from({ length: 10 }, () => x.hent()));
  assert.deepEqual(x.s.laest, ["alt"]);
});

test("var sjätte timme läses allt om, så att borttagna rader försvinner", async () => {
  const x = samling([[{ _id: "a" }, 0], [{ _id: "b" }, 0]]);
  await x.hent();
  x.s.rader.delete("b");
  x.s.nu += 6 * MIN;
  assert.equal((await x.hent()).rader.size, 2);
  x.s.nu += 360 * MIN;
  assert.equal((await x.hent()).rader.size, 1);
});

test("Wix svarar inte: de gamla raderna gäller och märks, och nästa försök dröjer", async () => {
  const x = samling([[{ _id: "a", pris: 1 }, 0]]);
  assert.equal((await x.hent()).gammel, false);
  x.s.fejl = true;
  x.s.nu += 6 * MIN;
  const g = await x.hent();
  assert.deepEqual([g.gammel, g.rader.get("a")!.pris], [true, 1]);
  await x.hent();
  assert.equal(x.s.laest.length, 2);
  // Det som ändrades under avbrottet kommer med: läsningen börjar vid den senaste som lyckades.
  x.saet({ _id: "a", pris: 5 });
  x.s.fejl = false;
  x.s.nu += MIN;
  const n = await x.hent();
  assert.deepEqual([n.gammel, n.rader.get("a")!.pris], [false, 5]);
  assert.equal(x.s.laest.at(-1), "siden 9");
});

test("Wix svarar inte första gången: felet går vidare, och nästa läsning väntar en liten stund", async () => {
  const x = samling([[{ _id: "a", pris: 1 }, 0]]);
  x.s.fejl = true;
  await assert.rejects(x.hent(), /svarar inte/);
  // Läsningen har redan försökt fyra gånger i tolv sekunder. Sidans huvud och sidan själv frågar
  // var för sig, och utan pausen väntade kunden 24 sekunder på felsidan.
  await assert.rejects(x.hent(), /svarar inte/);
  assert.deepEqual(x.s.laest, ["alt"], "samma fel, ingen ny läsning");
  x.s.fejl = false;
  x.s.nu += 6_000;
  assert.equal((await x.hent()).rader.size, 1);
  assert.deepEqual(x.s.laest, ["alt", "alt"]);
});

test("frisk väntar aldrig på pausen", async () => {
  const x = samling([[{ _id: "a", pris: 1 }, 0]]);
  x.s.fejl = true;
  await assert.rejects(x.hent());
  x.s.fejl = false;
  assert.equal((await x.hent(true)).rader.size, 1);
});

test("☠️ ingen läsning i den danska butiken har ett märke eller kortare tid än ett dygn", () => {
  // Varje sida läser katalogen. Ett märke där hade byggt om alla sidor när ett pris ändrades,
  // och en kort tid hade gällt för dem alla. Båda hade kostat hos Vercel.
  const rot = new URL("../../", import.meta.url).pathname;
  const filer = ["lib/dk", "app/(dk)", "components/dk"].flatMap((m) => readdirSync(rot + m, { recursive: true }).map((f) => `${m}/${f}`)).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test."));
  assert.ok(filer.length > 80);
  for (const f of [...filer, "app/layout.dk.tsx"]) {
    const kod = readFileSync(rot + f, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    assert.doesNotMatch(kod, /revalidateTag|updateTag|\btags:/, f);
    for (const [, tid] of kod.matchAll(/\brevalidate(?::| =) ([\d_]+)/g)) assert.ok(Number(tid.replaceAll("_", "")) >= 86_400 || f.includes("/dagens-fund/"), `${f}: ${tid}`);
  }
});
