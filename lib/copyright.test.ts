// Årtalet i sidfoten och i kassan räknas ut (2026-12-31). "2021–2026" stod inskrivet
// för hand på båda ställena och hade blivit fel vid tolvslaget.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { copyrightAr } from "./copyright.ts";

const ROT = join(import.meta.dirname, "..");
const filer = (kat: string): string[] =>
  readdirSync(join(ROT, kat), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? filer(join(kat, d.name)) : /\.tsx?$/.test(d.name) && !/\.test\./.test(d.name) ? [join(kat, d.name)] : []));

describe("copyrightraden", () => {
  it("byter år vid svensk midnatt", () => {
    assert.equal(copyrightAr(new Date("2026-12-31T22:59:59Z")), "2021–2026");
    assert.equal(copyrightAr(new Date("2026-12-31T23:00:00Z")), "2021–2027");
    assert.equal(copyrightAr(new Date("2027-07-01T12:00:00Z")), "2021–2027");
  });

  it("inget årtal är inskrivet för hand efter ett ©", () => {
    const fel = [...filer("app"), ...filer("components")].filter((f) => /©\s*(?:\d{4}\s*[–-]\s*)?\d{4}/.test(readFileSync(join(ROT, f), "utf8")));
    assert.deepEqual(fel, []);
  });

  it("sidfoten och kassan använder uträkningen", () => {
    for (const f of [["components", "site.tsx"], ["app", "kassa", "kassa-ram.tsx"]]) assert.match(readFileSync(join(ROT, ...f), "utf8"), /© \{copyrightAr\(\)\} Fyndplats/);
  });
});
