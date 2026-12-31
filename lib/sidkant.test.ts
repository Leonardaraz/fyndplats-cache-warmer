// Ingen sida tappar sin sidmarginal (2026-12-31).
//
// .container ger sidans marginal i sidled. En klass på samma element med
// `padding: 48px 0 30px` tar bort den, för den står senare i stilen och väger lika
// mycket. Sidfoten gick därför kant i kant på surfplattor och stod 26 px utanför resten
// av sidan på datorn, och felsidans text gick ut i telefonens kant.

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";

const ROT = join(import.meta.dirname, "..");

function filer(kat: string, slut: string): string[] {
  return readdirSync(join(ROT, kat), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? filer(join(kat, d.name), slut) : d.name.endsWith(slut) ? [join(kat, d.name)] : [],
  );
}

/** Klass → varför dess egen marginal i sidled är noll med flit. */
const UNDANTAG: Record<string, string> = {
  hrow: "sidhuvudets rad: .sidhuvud .hrow sätter marginalen",
  usprow: "startsidans löften: en rad man sveper på telefonen, centrerad på datorn",
};

describe("sidmarginalen", () => {
  it("ingen klass bredvid .container nollar marginalen i sidled", () => {
    const klasser = new Set<string>();
    for (const fil of [...filer("app", ".tsx"), ...filer("components", ".tsx")]) {
      for (const [, text] of readFileSync(join(ROT, fil), "utf8").matchAll(/className="([^"]*)"/g)) {
        const k = text.split(/\s+/);
        if (k.includes("container")) for (const x of k) if (x !== "container") klasser.add(x);
      }
    }
    assert.ok(klasser.size >= 8, "hittar inte klasserna");
    const css = filer("app", ".css").map((f) => readFileSync(join(ROT, f), "utf8")).join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
    const fel: string[] = [];
    for (const klass of klasser) {
      if (UNDANTAG[klass]) continue;
      for (const [, regel] of css.matchAll(new RegExp(`(?:^|[},])\\s*\\.${klass}\\{([^}]*)\\}`, "g"))) {
        const m = /(?:^|;)\s*padding:\s*(\S+)\s+0(?:\s|;|$)|(?:^|;)\s*padding:\s*0\s*(?:;|$)/.exec(regel);
        if (m) fel.push(`.${klass}{${m[0].replace(/^;/, "").trim()}}`);
      }
    }
    assert.deepEqual(fel, []);
  });
});
