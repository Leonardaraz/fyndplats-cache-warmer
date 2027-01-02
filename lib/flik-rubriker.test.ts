// Varusidans flikar: en rad som bara är fet text är en liten rubrik.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { flikRubriker } from "./flik-rubriker.ts";

test("frågan i en flik får en egen klass, svaret ingen", () => {
  assert.equal(
    flikRubriker('<p><span style="font-weight: 700">Hur stor blir sängen?</span></p><p>68 × 187 cm.</p>'),
    '<p class="flik-rubrik"><span style="font-weight: 700">Hur stor blir sängen?</span></p><p>68 × 187 cm.</p>',
  );
  assert.equal(flikRubriker("<p><strong>Säkerhetsinformation</strong></p><ul><li>A</li></ul>"), '<p class="flik-rubrik"><strong>Säkerhetsinformation</strong></p><ul><li>A</li></ul>');
});

test("fet text med mer text efter är ingen rubrik", () => {
  for (const html of ["<p><strong>Färg:</strong> grå</p>", "<p><strong>Tillverkare:</strong><br />Bolaget</p>", '<p><span style="font-weight: 700">Fråga</span> och svar</p>', "<p><span>Vanlig</span></p>", "<p>Text</p>", ""]) assert.equal(flikRubriker(html), html);
});

test("frågan står närmare sitt svar än svaret före", () => {
  const css = readFileSync(join(import.meta.dirname, "..", "app/globals.css"), "utf8");
  assert.match(css, /\.pdp-flik-body \.flik-rubrik\{margin:16px 0 2px\}/);
  assert.match(css, /\.pdp-flik-body>\.flik-rubrik:first-child\{margin-top:0\}/);
});
