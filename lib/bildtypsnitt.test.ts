// Typsnitten till bilderna som ritas med next/og har bara de bokstäver som bilderna använder.
// En bokstav som saknas ritas i ett annat typsnitt utan att något fälls, så det kontrolleras här.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GEIST_500, GEIST_800, NEWSREADER_600, NEWSREADER_KURSIV_500 } from "./bildtypsnitt.ts";

/** Tecknen i typsnittets cmap-tabell, format 4 (och 12 om det finns). */
function tecken(data: ArrayBuffer): Set<number> {
  const v = new DataView(data);
  const ut = new Set<number>();
  for (let i = 0; i < v.getUint16(4); i++) {
    const rad = 12 + i * 16;
    if (v.getUint32(rad) !== 0x636d6170) continue;
    const cmap = v.getUint32(rad + 8);
    for (let j = 0; j < v.getUint16(cmap + 2); j++) {
      const t = cmap + v.getUint32(cmap + 4 + j * 8 + 4);
      if (v.getUint16(t) !== 4) continue;
      const n = v.getUint16(t + 6) / 2;
      for (let k = 0; k < n; k++) {
        const slut = v.getUint16(t + 14 + k * 2);
        const start = v.getUint16(t + 16 + n * 2 + k * 2);
        for (let c = start; c <= slut && c !== 0xffff; c++) ut.add(c);
      }
    }
  }
  return ut;
}

test("varje bokstav i bilderna finns i sitt typsnitt", () => {
  for (const [namn, t] of Object.entries({ GEIST_500, GEIST_800, NEWSREADER_600, NEWSREADER_KURSIV_500 })) {
    const har = tecken(t.data());
    const saknas = [...new Set(t.bokstaver)].filter((c) => !har.has(c.codePointAt(0)!));
    assert.deepEqual(saknas, [], namn);
  }
});

test("bildernas texter är de bokstäver typsnitten är gjorda för", () => {
  const delad = readFileSync(new URL("../app/opengraph-image.tsx", import.meta.url), "utf8").replaceAll("&nbsp;", "\u00a0");
  const texter = [...delad.matchAll(/>\s*([^<>{}]*\p{L}[^<>{}]*?)\s*</gu)].map((m) => m[1]);
  assert.deepEqual(texter, ["Fyndplats", "Noga utvalda fynd,", "tryggt köp.", "Svensk e-handel", "Klarna, kort & Apple Pay", "Fri frakt över 499\u00a0kr"]);
  const alla = GEIST_500.bokstaver + GEIST_800.bokstaver + NEWSREADER_600.bokstaver;
  for (const c of texter.join("")) assert.ok(alla.includes(c), `"${c}" saknas`);
  assert.match(readFileSync(new URL("../app/email-logo/route.tsx", import.meta.url), "utf8"), />\s*Fyndplats\s*</);
});
