// Testar grinden KÄLLPRAT i gatelib.py åt båda hållen. Leonard 2026-12-23 om texterna som
// jämförde "specifikationen", "punkterna" och "säljbilden": "Fixa alla dom där texterna som
// inte var bra". 1 760 sidor skrevs om, och regeln stod redan i runbooken sedan 2026-12-13.
// Den räckte inte, för ingen grind fällde formerna.
//
// Facit är de sidorna själva: den gamla texten ska fällas och den nya ska gå igenom
// (tools/polish-assets/kallprat-883/). Testet KÖR gatelib.py, det speglar den inte.

import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HAR = dirname(fileURLToPath(import.meta.url));
const TEXTER = join(HAR, "..", "polish-assets", "kallprat-883");
const krav = createRequire(import.meta.url);

/** Kör grinden mot flera texter i ett anrop. Ger träffarna per text. */
function traffar(texter: string[]): string[][] {
  const program = [
    "import sys, re, json, html",
    `sys.path.insert(0, ${JSON.stringify(HAR)})`,
    "from gatelib import GRINDAR",
    "m = re.compile(dict(GRINDAR)['KÄLLPRAT'])",
    "def ren(h): return html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'</(?:p|li|h2|h3|td|tr)>', '\\n', h)))",
    "print(json.dumps([[x.group(0) for x in m.finditer(ren(t))] for t in json.load(sys.stdin)]))",
  ].join("\n");
  const ut = execFileSync("python3", ["-c", program], { input: JSON.stringify(texter), encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(ut) as string[][];
}

describe("KÄLLPRAT fäller en text som talar om sitt underlag", () => {
  const FALLER: Array<[string, string]> = [
    ["specifikationen som avsändare", "Specifikationen anger en last på 113,4 kg."],
    ["två källor mot varandra", "Punkterna och beskrivningen nämner 11 spår, specifikationen 10."],
    ["enligt punktlistan", "Skenan bär 227 kg enligt punktlistan."],
    ["enligt en punkt", "Last 113,4 kg, 227 kg enligt en punkt."],
    ["säljbilden", "En säljbild anger att ytan är anodiserad."],
    ["produktnamnet", "I produktnamnet står 2,7 mm."],
    ["på ett ställe och på ett annat", "Springan anges som 6 mm på ett ställe och 0,5 cm på ett annat."],
    ["uppgifterna skiljer sig", "Lasten är 68 kg, så uppgifterna skiljer sig något åt."],
    ["sidan anger det lägre", "Sidan anger den lägre siffran, 68 kg per hjul."],
    ["hjulen anges vara", "Hjulen anges vara tysta och icke märkande."],
    ["uppges", "Motorn uppges ge 1500 W."],
    ["beskrivs som", "Tyget beskrivs som vattenavvisande."],
    ["frågan om bilderna", "Vad visas på bilderna?"],
    ["bilderna visar", "Bilderna visar skåpet stängt och öppet."],
    ["en bild visar", "En bild visar skruvar, brickor och en handske."],
    ["innehållsbilden", "Enligt innehållsbilden ingår domkraften, en strömkabel och en nödhammare."],
    ["innehållsbilden anger", "Innehållsbilden anger en monteringssats med sex O-ringar."],
    ["bilden noterar", "Bilden noterar att ångflödet följer inloppstrycket."],
    ["ett foto visar", "Ett foto visar två pojkar vid kupolen."],
    ["två foton visar", "Två foton visar kupolen utan gunga."],
    ["på ett foto står", "På ett foto står två pojkar vid kupolen på en gräsmatta."],
    ["på bilderna sitter", "På bilderna sitter fästet på bilens baksida."],
    ["på tre av fotona sitter", "På tre av fotona sitter panelen högst upp i kupolen."],
    ["tillverkarens tabell", "Enligt tillverkarens tabell går det att svetsa ren nickel."],
    ["anges också som", "Bredden anges också som 61 till 180 cm."],
    ["anges passa", "Överdragen anges passa stolar utan armstöd."],
    ["anges ta", "Monteringen anges ta cirka 10 till 15 minuter."],
    ["anges fungera", "Slangen anges fungera från minus 20 till 45 grader."],
    ["anges förhindra", "Sömmarna är förstärkta, vilket anges förhindra att påsarna rivs sönder."],
    ["i måttraden anges", "I måttraden anges spåret som 19 x 10 mm."],
    ["vilka normer anges", "Vilka normer anges?"],
    ["uppgifterna stämmer inte exakt", "Uppgifterna stämmer inte exakt, så mät höjden innan du köper."],
    ["uppgifterna stämmer inte helt överens", "Uppgifterna i meter och fot stämmer inte helt överens."],
  ];
  it.each(FALLER)("%s", (_vad, text) => {
    expect(traffar([text])[0]).not.toEqual([]);
  });
});

describe("KÄLLPRAT låter en vanlig säljtext stå", () => {
  const RENA: Array<[string, string]> = [
    ["rubriken", "Tekniska specifikationer"],
    ["strömkällan", "Koppla värmaren till strömkällan och håll borta från en värmekälla."],
    ["montering enligt anvisningen", "Montera hyllan enligt den medföljande anvisningen."],
    ["på sidan av", "Du skruvar fast dem på sidan av en trästolpe."],
    ["på ett ställe", "Samla laddarna och verktygen på ett ställe."],
    ["märkningen på sidan", "Märkningen på sidan anger märkström 3 A och startström 10–12 A."],
    ["måtten mellan två färger", "Måtten skiljer sig bara med någon centimeter mellan färgerna."],
    ["direkt vid källan", "Två fack på 20 liter gör det lätt att sortera direkt vid källan."],
    ["båda källorna", "Regulatorn tar hand om båda källorna, solpanelen och vindsnurran."],
    ["måttbilden i galleriet", "Jämför med din egen paviljong och med måttbilden här i galleriet."],
    ["gräsklipparens utkast", "Gräset samlas i utkastet när det är fuktigt."],
    ["säcken på bilderna", "Nej, säcken på bilderna köper du separat."],
    ["bilden är gjord med AI", "Bilden är AI-genererad."],
    ["namnet på tavlan", "Skriv namnet på tavlan med en whiteboardpenna."],
    ["punkterna du smörjer", "Smörj de fyra punkterna en gång om året."],
    ["den lägre siffran", "Räkna alltid med den lägre siffran när du surrar en last."],
    ["skärmen visar", "Skärmen visar vikten, och texten FULL tänds när lasten är för tung."],
    ["viktskivorna på bilderna", "Viktskivorna på bilderna ingår inte."],
    ["bilderna byter", "Bilderna byter när du väljer färg."],
    ["måtten anges i en enhet", "Måtten på displayen anges i millimeter eller tum."],
    ["vikten anges per par", "Vikten anges per par på displayen."],
    ["foton i hyllan", "Ställ böcker, foton och växter på hyllan."],
    ["enligt bruksanvisningen", "Montera kupolen enligt bruksanvisningen med de medföljande skiftnycklarna."],
    ["om något inte stämmer", "Hör av dig om måtten inte stämmer med ditt fönster."],
  ];
  it.each(RENA)("%s", (_vad, text) => {
    expect(traffar([text])[0]).toEqual([]);
  });
});

describe("KÄLLPRAT mot de 1 760 omskrivna sidorna", () => {
  const rader = readFileSync(join(TEXTER, "gamla-texter.jsonl"), "utf8").split("\n").filter(Boolean).map((r) => JSON.parse(r) as [string, string]);
  it("de gamla texterna fälls, minst 99 av 100", () => {
    const fallda = traffar(rader.map((r) => r[1])).filter((t) => t.length > 0).length;
    expect(rader.length).toBeGreaterThan(1500);
    expect(fallda / rader.length).toBeGreaterThan(0.99);
  }, 60_000);
  it("ingen av de nya fälls", () => {
    const { byggAlla } = krav(join(TEXTER, "bygg-alla.cjs")) as { byggAlla: () => Record<string, { html: string }> };
    const nya = Object.entries(byggAlla()).map(([adress, r]) => [adress, r.html] as const);
    expect(nya.length).toBe(rader.length);
    const svar = traffar(nya.map((r) => r[1]));
    expect(nya.map((r, i) => [r[0], svar[i]] as const).filter((r) => r[1].length > 0)).toEqual([]);
  }, 60_000);
});
