// Testar grinden NEGATIV i gatelib.py åt båda hållen (Leonard 2026-12-13: "vi skriver inte
// negativa saker"). Grinden ska fälla meningar om LUCKOR I UPPGIFTERNA, och den ska låta en
// EGENSKAP HOS VARAN stå. Rensaren som städade butiken (tools/seo-negativt/negativt.js)
// tog i sin första version bort just egenskaperna, på ca hundra sidor, innan det upptäcktes.
//
// ⚠️ Testet KÖR gatelib.py, det speglar den inte (samma beslut som gatelib.test.ts). Saknas
// python3 fäller testet i stället för att hoppa över. Det ligger i tools/ och inte i lib/
// för att en ändring under lib/ bygger en ny deploy och en ändring här gör det inte.

import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const GRINDAR_DIR = dirname(fileURLToPath(import.meta.url));

/** Kör gatelib mot en text och returnerar grindnamnen som fyrade. */
function grinda(text: string): string[] {
  const program = [
    "import sys, re, json",
    `sys.path.insert(0, ${JSON.stringify(join(GRINDAR_DIR))})`,
    "from gatelib import GRINDAR",
    "t = sys.stdin.read()",
    "print(json.dumps(sorted({n for n, m in GRINDAR if re.search(m, t)})))",
  ].join("\n");
  const ut = execFileSync("python3", ["-c", program], { input: text, encoding: "utf-8" });
  return JSON.parse(ut) as string[];
}

describe("NEGATIV fäller luckor i uppgifterna", () => {
  const FALLER: Array<[string, string]> = [
    ["det finns ingen uppgift om", "Det finns ingen uppgift om vikten."],
    ["källan innehåller ingen", "Källan innehåller ingen lista över fordon."],
    ["sidan lovar ingen", "Namnet anger 76 cm och sidan lovar ingen last."],
    ["sidan bekräftar inte", "Sidan bekräftar därför inte någon norm."],
    ["är inte angiven", "Batteritypen är inte angiven för den här modellen."],
    ["det finns inga angivna mått", "Det finns inga angivna hopfällda mått."],
    ["uppgiften saknas", "Uppgiften om vikten saknas."],
    ["specifikationen anger inte", "Specifikationen anger inte materialet."],
  ];
  it.each(FALLER)("%s", (_vad, text) => {
    expect(grinda(text)).toContain("NEGATIV");
  });
});

describe("NEGATIV fäller INTE en egenskap hos varan", () => {
  const RENA: Array<[string, string]> = [
    ["det finns ingen motor", "Det finns ingen motor att ladda och inga pedaler att nå."],
    ["innehåller inga ftalater", "Materialet innehåller inga ftalater."],
    ["innehåller inte batterier", "Paketet innehåller inte batterier."],
    ["saknar armstöd", "Stolen saknar armstöd och ingen montering krävs."],
    ["sidan som sidan av en hylla", "Ja, högra sidan har inga hyllplan, så långa redskap står upprätt."],
    ["batterier ingår inte", "Batterier: 3 × AA, ingår inte."],
    ["mått och vikt", "Måtten är 48 x 48 x 192 cm och vikten 17,3 kg."],
  ];
  it.each(RENA)("%s", (_vad, text) => {
    expect(grinda(text)).not.toContain("NEGATIV");
  });
});
